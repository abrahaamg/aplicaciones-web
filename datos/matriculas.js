// Consultas SQL tabla matriculas

const { pool } = require('../config/database');

// Las matrículas de un alumno con los datos del curso, las activas primero y después las más recientes
async function listarDeUsuario(idUsuario) {
    return pool.query(
        `SELECT m.id_matricula, m.id_curso, m.fecha_matricula, m.estado,
            c.nombre AS curso, c.fecha_inicio, c.fecha_fin, c.horario, c.estado AS estado_curso
        FROM matriculas m
        JOIN cursos c ON c.id_curso = m.id_curso
        WHERE m.id_usuario = ?
        ORDER BY m.estado = 'activa' DESC, m.fecha_matricula DESC`,
        [idUsuario]
    );
}

// Matricula a un alumno en un curso o reactiva su matricula cancelada
// Editar el curso lo bloquea para que no se puedan bajar las plazas mientras haces la matricula
async function matricular(idUsuario, idCurso, comprobar) {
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
        const matricula = matriculas[0] || null;
        comprobar(cursos[0] || null, matricula, Number(activas));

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

// Todas las matrículas con alumno y curso, filtradas por curso y/o por nombre o email del alumno
async function listarTodas({ idCurso, alumno }) {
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

// Con idUsuario solo cancela si la matrícula es de ese alumno; sin él, la que sea (administración)
async function cancelar(idMatricula, idUsuario = null) {
    const resultado = await pool.query(
        `UPDATE matriculas SET estado = 'cancelada'
        WHERE id_matricula = ? AND (? IS NULL OR id_usuario = ?) AND estado = 'activa'`,
        [idMatricula, idUsuario, idUsuario]
    );
    return resultado.affectedRows;
}

async function buscar(idMatricula, idUsuario = null) {
    const filas = await pool.query(
        'SELECT id_matricula, estado FROM matriculas WHERE id_matricula = ? AND (? IS NULL OR id_usuario = ?)',
        [idMatricula, idUsuario, idUsuario]
    );
    return filas[0] || null;
}

module.exports = { listarDeUsuario, listarTodas, matricular, cancelar, buscar };
