const bcrypt = require('bcryptjs');
const usuarios = require('../datos/usuarios');
const { comprobarPassword, COSTE_BCRYPT } = require('./auth');
const { errorHttp } = require('../middlewares/errores');

// Perfil del usuario de la sesión. El id viene siempre de la sesión y se valida otra vez en el servidor

const MAXIMO_NOMBRE = 100; // usuarios.nombre es VARCHAR(100)

function comprobarObjeto(datos) {
    if (datos === null || typeof datos !== 'object' || Array.isArray(datos)) {
        throw errorHttp(400, 'Revisa los datos introducidos.');
    }
}

function datosPublicos(usuario) {
    return {
        nombre: usuario.nombre,
        email: usuario.email,
        rol: usuario.rol,
        fecha_registro: usuario.fecha_registro
    };
}

// si lo han borrado o desactivado después de entrar, la sesión ya no vale
async function buscarUsuarioActivo(idUsuario) {
    const usuario = await usuarios.buscarPorId(idUsuario);
    if (!usuario || !usuario.activo) {
        throw errorHttp(401, 'Tu sesión ya no es válida. Vuelve a iniciar sesión.');
    }
    return usuario;
}

async function obtener(idUsuario) {
    return datosPublicos(await buscarUsuarioActivo(idUsuario));
}

async function cambiarNombre(idUsuario, datos) {
    comprobarObjeto(datos);

    const nombre = typeof datos.nombre === 'string' ? datos.nombre.trim() : '';
    if (!/\p{L}/u.test(nombre) || nombre.length > MAXIMO_NOMBRE) {
        throw errorHttp(400, 'El nombre tiene que llevar letras y tener como mucho ' + MAXIMO_NOMBRE + ' caracteres.');
    }

    await buscarUsuarioActivo(idUsuario);
    await usuarios.actualizarNombre(idUsuario, nombre);
    return obtener(idUsuario);
}

async function cambiarPassword(idUsuario, datos) {
    comprobarObjeto(datos);

    const { actual, nueva, repetir } = datos;
    if (typeof actual !== 'string' || actual === '') {
        throw errorHttp(400, 'Introduce tu contraseña actual.');
    }
    // mismas reglas que el registro
    if (typeof nueva !== 'string' || nueva.trim().length < 8) {
        throw errorHttp(400, 'La nueva contraseña tiene que tener al menos 8 caracteres, sin contar espacios.');
    }
    if (nueva !== repetir) {
        throw errorHttp(400, 'Las dos contraseñas nuevas no coinciden.');
    }
    if (nueva === actual) {
        throw errorHttp(400, 'La nueva contraseña tiene que ser distinta de la actual.');
    }

    const usuario = await usuarios.buscarPasswordPorId(idUsuario);
    if (!usuario || !usuario.activo) {
        throw errorHttp(401, 'Tu sesión ya no es válida. Vuelve a iniciar sesión.');
    }

    // 400 y no 401: la sesión es buena, lo que falla es el dato del formulario
    if (!(await comprobarPassword(usuario, actual))) {
        throw errorHttp(400, 'La contraseña actual no es correcta.');
    }

    const passwordHash = await bcrypt.hash(nueva, COSTE_BCRYPT);
    await usuarios.actualizarPassword(idUsuario, passwordHash);
}

module.exports = { obtener, cambiarNombre, cambiarPassword };
