// Usuarios para el panel de administración: listar, buscar, editar y activar o desactivar.
// Nunca se borran (se desactivan) y ninguna respuesta lleva la contraseña.

const usuarios = require('../datos/usuarios');
const { errorHttp } = require('../middlewares/errores');

const LIMITE_NOMBRE = 100;
const LIMITE_EMAIL = 150;
const LIMITE_BUSQUEDA = 150;
const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLES = ['alumno', 'admin'];

function formatear(usuario) {
    return {
        id_usuario: usuario.id_usuario,
        nombre: usuario.nombre,
        email: usuario.email,
        rol: usuario.rol,
        fecha_registro: usuario.fecha_registro,
        activo: Boolean(usuario.activo)
    };
}

async function listar(buscar) {
    const texto = typeof buscar === 'string' ? buscar.trim().slice(0, LIMITE_BUSQUEDA) : '';
    const lista = await usuarios.listar(texto);
    return lista.map(formatear);
}

function leerId(texto) {
    if (!/^\d{1,10}$/.test(texto) || Number(texto) === 0) {
        throw errorHttp(404, 'No existe ese usuario.');
    }
    return Number(texto);
}

function validarEdicion(datos) {
    if (datos === null || typeof datos !== 'object' || Array.isArray(datos)) {
        throw errorHttp(400, 'Revisa los datos del usuario.');
    }

    const nombre = typeof datos.nombre === 'string' ? datos.nombre.trim() : '';
    const email = typeof datos.email === 'string' ? datos.email.trim().toLowerCase() : '';

    if (!/\p{L}/u.test(nombre) || nombre.length > LIMITE_NOMBRE) {
        throw errorHttp(400, 'El nombre tiene que llevar letras y no pasar de ' + LIMITE_NOMBRE + ' caracteres.');
    }
    if (!FORMATO_EMAIL.test(email) || email.length > LIMITE_EMAIL) {
        throw errorHttp(400, 'El correo no es válido.');
    }
    if (!ROLES.includes(datos.rol)) {
        throw errorHttp(400, 'El rol tiene que ser alumno o admin.');
    }
    return { nombre, email, rol: datos.rol };
}

// Un administrador activo que deja de serlo (por rol o por estado) no puede ser ni uno mismo
// ni el último que queda
function comprobarAdministracion(actual, administradoresActivos, idSesion, nuevoRol, nuevoActivo) {
    const deja = actual.rol === 'admin' && actual.activo && (nuevoRol !== 'admin' || !nuevoActivo);
    if (!deja) return;

    if (actual.id_usuario === idSesion) {
        throw errorHttp(409, 'No puedes quitarte a ti mismo el acceso de administración.');
    }
    if (administradoresActivos <= 1) {
        throw errorHttp(409, 'Tiene que quedar al menos un administrador activo.');
    }
}

// Si dos cambios a la vez se bloquean el uno al otro, MariaDB deshace uno (error 1213)
async function aplicar(idTexto, cambios, comprobar) {
    const idUsuario = leerId(idTexto);
    let existe;
    try {
        existe = await usuarios.modificar(idUsuario, cambios, comprobar);
    } catch (error) {
        if (error.errno === 1062) {
            throw errorHttp(409, 'Ya hay otro usuario con el correo ' + cambios.email + '.');
        }
        if (error.errno === 1213) {
            throw errorHttp(409, 'Otro administrador estaba cambiando lo mismo a la vez. Inténtalo de nuevo.');
        }
        throw error;
    }
    if (!existe) {
        throw errorHttp(404, 'No existe ese usuario.');
    }
    return formatear(await usuarios.buscarPorId(idUsuario));
}

async function editar(usuarioSesion, idTexto, datos) {
    const cambios = validarEdicion(datos);
    return aplicar(idTexto, cambios, (actual, administradoresActivos) => {
        comprobarAdministracion(actual, administradoresActivos, usuarioSesion.id_usuario, cambios.rol, true);
    });
}

async function cambiarEstado(usuarioSesion, idTexto, datos) {
    if (datos === null || typeof datos !== 'object' || typeof datos.activo !== 'boolean') {
        throw errorHttp(400, 'El campo activo tiene que ser true o false.');
    }
    return aplicar(idTexto, { activo: datos.activo }, (actual, administradoresActivos) => {
        comprobarAdministracion(actual, administradoresActivos, usuarioSesion.id_usuario, actual.rol, datos.activo);
    });
}

module.exports = { listar, editar, cambiarEstado };
