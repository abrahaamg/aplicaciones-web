// Quién es el usuario y qué rol tiene sale siempre de la sesión del servidor, no de lo que mande el navegador

const path = require('path');
const usuarios = require('../datos/usuarios');
const { errorHttp } = require('./errores');

function exigirSesion(req, res, next) {
    if (!req.session.usuario) {
        return next(errorHttp(401, 'Tienes que iniciar sesión.'));
    }
    next();
}

// El rol se mira en la base y no en la sesión, para que un admin degradado o desactivado pierda el acceso al momento
async function exigirAdmin(req, res, next) {
    try {
        if (!req.session.usuario) {
            return next(errorHttp(401, 'Tienes que iniciar sesión.'));
        }
        const usuario = await usuarios.buscarPorId(req.session.usuario.id_usuario);
        if (!usuario || !usuario.activo) {
            return next(errorHttp(401, 'Tu sesión ya no es válida. Vuelve a iniciar sesión.'));
        }
        if (usuario.rol !== 'admin') {
            return next(errorHttp(403, 'No tienes permiso para hacer esto.'));
        }
        next();
    } catch (error) {
        next(error);
    }
}

// Páginas privadas (rol null = cualquiera con sesión)
const PAGINAS_PRIVADAS = [
    { patron: /^admin(-[\w-]+)?\.html$/, rol: 'admin' },
    { patron: /^mis-matriculas\.html$/, rol: 'alumno' },
    { patron: /^perfil\.html$/, rol: null }
];

// Va antes de express.static. Sin sesión manda al login y con otro rol a la portada
function protegerPaginas(req, res, next) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
        return next();
    }

    // Se mira el fichero que serviría express.static (sin %XX ni ../ y en minúsculas, porque en Windows ADMIN.html es admin.html)
    let ruta;
    try {
        ruta = path.posix.normalize(decodeURIComponent(req.path));
    } catch {
        return next();
    }
    const pagina = path.posix.basename(ruta).toLowerCase();

    const privada = PAGINAS_PRIVADAS.find((p) => p.patron.test(pagina));
    if (!privada) {
        return next();
    }

    const usuario = req.session.usuario;
    if (!usuario) {
        return res.redirect('/login.html?volver=' + encodeURIComponent(pagina));
    }
    if (privada.rol && usuario.rol !== privada.rol) {
        return res.redirect('/index.html');
    }
    next();
}

module.exports = { exigirSesion, exigirAdmin, protegerPaginas };
