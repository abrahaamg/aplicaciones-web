const bcrypt = require('bcryptjs');
const usuarios = require('../datos/usuarios');
const { comprobarPassword, COSTE_BCRYPT } = require('./auth');
const { errorHttp } = require('../middlewares/errores');

// Perfil del usuario con la sesión iniciada: ver los datos, cambiar el nombre y la contraseña.
// El id siempre llega de la sesión (lo pasa routes/perfil.js), nunca de lo que mande el navegador.
// Se valida otra vez aunque el formulario ya lo haga, porque la petición se puede mandar a mano.

const MAXIMO_NOMBRE = 100; // usuarios.nombre es VARCHAR(100)

function comprobarObjeto(datos) {
    if (datos === null || typeof datos !== 'object' || Array.isArray(datos)) {
        throw errorHttp(400, 'Revisa los datos introducidos.');
    }
}

// Lo que se enseña del usuario. Sin contraseña ni id.
function datosPublicos(usuario) {
    return {
        nombre: usuario.nombre,
        email: usuario.email,
        rol: usuario.rol,
        fecha_registro: usuario.fecha_registro
    };
}

// Si el usuario de la sesión se ha borrado o desactivado después de entrar, la sesión ya no vale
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

// Solo se lee "nombre": si llegan rol, email o id_usuario se ignoran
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
    // Mismas reglas que en el registro: mínimo 8 caracteres sin contar los espacios de los extremos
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

    // 400 y no 401: la sesión es buena, lo que está mal es el dato del formulario
    if (!(await comprobarPassword(usuario, actual))) {
        throw errorHttp(400, 'La contraseña actual no es correcta.');
    }

    const passwordHash = await bcrypt.hash(nueva, COSTE_BCRYPT);
    await usuarios.actualizarPassword(idUsuario, passwordHash);
}

module.exports = { obtener, cambiarNombre, cambiarPassword };
