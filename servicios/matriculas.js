const { pool } = require('../config/database');
const usuarios = require('./usuarios');
const { errorHttp } = require('./errores');

function leerId(valor) {
    if (typeof valor !== 'number' && typeof valor !== 'string') return null;
    const texto = String(valor);
    if (!/^\d{1,10}$/.test(texto) || Number(texto) === 0) return null;
    return Number(texto);
}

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
    return pool.query(
        `SELECT m.id_matricula, m.id_curso, m.fecha_matricula, m.estado,
            c.nombre AS curso, c.fecha_inicio, c.fecha_fin, c.horario, c.estado AS estado_curso
        FROM matriculas m
        JOIN cursos c ON c.id_curso = m.id_curso
        WHERE m.id_usuario = ?
        ORDER BY m.estado = 'activa' DESC, m.fecha_matricula DESC`,
        [usuarioSesion.id_usuario]
    );
}

async function matricular(usuarioSesion, datos) {
    const idCurso = datos !== null && typeof datos === 'object' ? leerId(datos.id_curso) : null;
    if (idCurso === null) {
        throw errorHttp(400, 'Elige un curso.');
    }
    await comprobarAlumno(usuarioSesion);
    const idUsuario = usuarioSesion.id_usuario;

    const conexion = await pool.getConnection();
    try {
        await conexion.beginTransaction();

        const cursos = await conexion.query(
            'SELECT id_curso, nombre, plazas, estado FROM cursos WHERE id_curso = ? FOR UPDATE',
            [idCurso]
        );
        const matriculas = await conexion.query(
            'SELECT id_matricula, estado FROM matriculas WHERE id_usuario = ? AND id_curso = ? FOR UPDATE',
            [idUsuario, idCurso]
        );
        const [{ activas }] = await conexion.query(
            `SELECT COUNT(*) AS activas FROM matriculas WHERE id_curso = ? AND estado = 'activa'`,
            [idCurso]
        );
        const curso = cursos[0] || null;
        const matricula = matriculas[0] || null;

        if (!curso) {
            throw errorHttp(404, 'No existe ese curso.');
        }
        if (matricula && matricula.estado === 'activa') {
            throw errorHttp(409, 'Ya estás matriculado en este curso.');
        }
        if (curso.estado !== 'activo') {
            throw errorHttp(409, 'El curso ' + curso.nombre + ' no está activo: no admite matrículas.');
        }
        if (Number(activas) >= curso.plazas) {
            throw errorHttp(409, 'No quedan plazas en el curso ' + curso.nombre + '.');
        }

        let resultado;
        if (matricula) {
            await conexion.query(
                `UPDATE matriculas SET estado = 'activa', fecha_matricula = NOW() WHERE id_matricula = ?`,
                [matricula.id_matricula]
            );
            resultado = { id_matricula: matricula.id_matricula, reactivada: true };
        } else {
            const insercion = await conexion.query(
                'INSERT INTO matriculas (id_usuario, id_curso) VALUES (?, ?)',
                [idUsuario, idCurso]
            );
            resultado = { id_matricula: insercion.insertId, reactivada: false };
        }

        await conexion.commit();
        return resultado;
    } catch (error) {
        await conexion.rollback();
        throw error;
    } finally {
        conexion.release();
    }
}

async function cancelarMatricula(idTexto, idUsuario, mensajeNoExiste) {
    const idMatricula = leerId(idTexto);
    if (idMatricula === null) {
        throw errorHttp(404, mensajeNoExiste);
    }

    const resultado = await pool.query(
        `UPDATE matriculas SET estado = 'cancelada'
        WHERE id_matricula = ? AND (? IS NULL OR id_usuario = ?) AND estado = 'activa'`,
        [idMatricula, idUsuario, idUsuario]
    );
    if (resultado.affectedRows === 0) {
        const filas = await pool.query(
            'SELECT 1 FROM matriculas WHERE id_matricula = ? AND (? IS NULL OR id_usuario = ?)',
            [idMatricula, idUsuario, idUsuario]
        );
        if (filas.length > 0) {
            throw errorHttp(409, 'Esta matrícula ya estaba cancelada.');
        }
        throw errorHttp(404, mensajeNoExiste);
    }
}

async function cancelar(usuarioSesion, idTexto) {
    await comprobarAlumno(usuarioSesion);
    await cancelarMatricula(idTexto, usuarioSesion.id_usuario, 'No tienes esa matrícula.');
}

async function listarTodas(filtros) {
    const idCurso = filtros.curso === undefined || filtros.curso === '' ? null : leerId(filtros.curso);
    if (idCurso === null && filtros.curso !== undefined && filtros.curso !== '') {
        throw errorHttp(400, 'El curso no es válido.');
    }
    const alumno = typeof filtros.alumno === 'string' ? filtros.alumno.trim().slice(0, 150) : '';

    const condiciones = [];
    const valores = [];
    if (idCurso) {
        condiciones.push('m.id_curso = ?');
        valores.push(idCurso);
    }
    if (alumno) {
        condiciones.push(`(u.nombre LIKE ? ESCAPE '|' OR u.email LIKE ? ESCAPE '|')`);
        const patron = '%' + alumno.replace(/[|%_]/g, '|$&') + '%';
        valores.push(patron, patron);
    }
    return pool.query(
        `SELECT m.id_matricula, m.id_usuario, m.id_curso, m.fecha_matricula, m.estado,
            u.nombre AS alumno, u.email, c.nombre AS curso
        FROM matriculas m
        JOIN usuarios u ON u.id_usuario = m.id_usuario
        JOIN cursos c ON c.id_curso = m.id_curso
        ${condiciones.length ? 'WHERE ' + condiciones.join(' AND ') : ''}
        ORDER BY m.estado = 'activa' DESC, m.fecha_matricula DESC`,
        valores
    );
}

async function cancelarComoAdmin(idTexto) {
    await cancelarMatricula(idTexto, null, 'No existe esa matrícula.');
}

module.exports = { listarMias, listarTodas, matricular, cancelar, cancelarComoAdmin };
