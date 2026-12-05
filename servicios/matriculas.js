// El alumno sale siempre de la sesión, nunca del navegador: así nadie ve ni cancela la matrícula de otro

const matriculas = require('../datos/matriculas');
const usuarios = require('../datos/usuarios');
const { errorHttp } = require('../middlewares/errores');

function leerId(valor) {
    if (typeof valor !== 'number' && typeof valor !== 'string') return null;
    const texto = String(valor);
    if (!/^\d{1,10}$/.test(texto) || Number(texto) === 0) return null;
    return Number(texto);
}

// Solo los alumnos tienen matrículas (regla 1 del SQL del profe) y tienen que seguir activos
async function comprobarAlumno(usuarioSesion) {
    const usuario = await usuarios.buscarPorId(usuarioSesion.id_usuario);
    if (!usuario || !usuario.activo) {
        throw errorHttp(401, 'Tu sesión ya no es válida. Vuelve a iniciar sesión.');
    }
    if (usuario.rol !== 'alumno') {
        throw errorHttp(403, 'Solo los alumnos pueden matricularse en los cursos.');
    }
}

async function listarMias(usuarioSesion) {
    await comprobarAlumno(usuarioSesion);
    return matriculas.listarDeUsuario(usuarioSesion.id_usuario);
}

async function matricular(usuarioSesion, datos) {
    const idCurso = datos !== null && typeof datos === 'object' ? leerId(datos.id_curso) : null;
    if (idCurso === null) {
        throw errorHttp(400, 'Elige un curso.');
    }
    await comprobarAlumno(usuarioSesion);

    // se mira dentro de la transacción, con el curso bloqueado
    return matriculas.matricular(usuarioSesion.id_usuario, idCurso, (curso, matricula, activas) => {
        if (!curso) {
            throw errorHttp(404, 'No existe ese curso.');
        }
        if (matricula && matricula.estado === 'activa') {
            throw errorHttp(409, 'Ya estás matriculado en este curso.');
        }
        if (curso.estado !== 'activo') {
            throw errorHttp(409, 'El curso ' + curso.nombre + ' no está activo: no admite matrículas.');
        }
        if (activas >= curso.plazas) {
            throw errorHttp(409, 'No quedan plazas en el curso ' + curso.nombre + '.');
        }
    });
}

async function cancelarMatricula(idTexto, idUsuario, mensajeNoExiste) {
    const idMatricula = leerId(idTexto);
    if (idMatricula === null) {
        throw errorHttp(404, mensajeNoExiste);
    }

    if (await matriculas.cancelar(idMatricula, idUsuario) === 0) {
        if (await matriculas.buscar(idMatricula, idUsuario)) {
            throw errorHttp(409, 'Esta matrícula ya estaba cancelada.');
        }
        throw errorHttp(404, mensajeNoExiste);
    }
}

async function cancelar(usuarioSesion, idTexto) {
    await comprobarAlumno(usuarioSesion);

    // la de otro alumno responde como si no existiera
    await cancelarMatricula(idTexto, usuarioSesion.id_usuario, 'No tienes esa matrícula.');
}

async function listarTodas(filtros) {
    const idCurso = filtros.curso === undefined || filtros.curso === '' ? null : leerId(filtros.curso);
    if (idCurso === null && filtros.curso !== undefined && filtros.curso !== '') {
        throw errorHttp(400, 'El curso no es válido.');
    }
    const alumno = typeof filtros.alumno === 'string' ? filtros.alumno.trim().slice(0, 150) : '';
    return matriculas.listarTodas({ idCurso, alumno });
}

async function cancelarComoAdmin(idTexto) {
    await cancelarMatricula(idTexto, null, 'No existe esa matrícula.');
}

module.exports = { listarMias, listarTodas, matricular, cancelar, cancelarComoAdmin };
