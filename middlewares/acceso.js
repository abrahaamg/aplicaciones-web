// Control de acceso. Quién es el usuario y qué rol tiene sale siempre de la sesión del servidor
// (req.session.usuario, la guarda routes/auth.js al entrar), nunca de lo que mande el navegador.

const path = require('path');
const usuarios = require('../datos/usuarios');
const { errorHttp } = require('./errores');

// Para las rutas de la API que necesitan sesión. Sin sesión contesta 401.
//     router.get('/mias', exigirSesion, async (req, res, next) => { ... });
function exigirSesion(req, res, next) {
    if (!req.session.usuario) {
        return next(errorHttp(401, 'Tienes que iniciar sesión.'));
    }
    next();
}

// Para las rutas de la API de administración. Sin sesión contesta 401 y si no es admin, 403.
// El rol y si sigue activo se miran en la base y no en la sesión: así, si otro administrador le
// quita el rol o lo desactiva, deja de poder administrar sin esperar a que cierre sesión.
//     router.post('/', exigirAdmin, async (req, res, next) => { ... });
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

// Páginas que no se sirven a cualquiera. rol: null es cualquiera con sesión.
// Las de administración son admin.html y las que empiecen por admin- (admin-cursos.html...).
const PAGINAS_PRIVADAS = [
    { patron: /^admin(-[\w-]+)?\.html$/, rol: 'admin' },
    { patron: /^mis-matriculas\.html$/, rol: 'alumno' },
    { patron: /^perfil\.html$/, rol: null }
];

// Va antes de express.static. Las páginas no llevan datos (llegan de la API, que se protege con
// los dos de arriba), pero así nadie ve una página que no le toca: sin sesión se le manda al
// login y con otro rol, a la portada.
function protegerPaginas(req, res, next) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
        return next();
    }

    // Se mira el fichero que acabaría sirviendo express.static: sin %XX, sin /./ ni /../ y en
    // minúsculas, porque en Windows y macOS ADMIN.html es el mismo fichero que admin.html.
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
