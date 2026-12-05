
const { pool } = require('../config/database');

// activas = ocupan plaza; total (también canceladas) = impide borrar el curso
const SELECT_CURSOS =
    `SELECT c.id_curso, c.id_docente, c.id_aula, c.nombre, c.descripcion, c.fecha_inicio,
        c.fecha_fin, c.horario, c.plazas, c.imagen, c.estado,
        d.nombre AS docente, a.nombre AS aula,
        (SELECT COUNT(*) FROM matriculas m
            WHERE m.id_curso = c.id_curso AND m.estado = 'activa') AS matriculas_activas,
        (SELECT COUNT(*) FROM matriculas m WHERE m.id_curso = c.id_curso) AS matriculas_total
    FROM cursos c
    JOIN docentes d ON d.id_docente = c.id_docente
    JOIN aulas a ON a.id_aula = c.id_aula`;

async function listar() {
    return pool.query(SELECT_CURSOS + ' ORDER BY c.fecha_inicio, c.nombre');
}

async function buscarPorId(idCurso) {
    const cursos = await pool.query(SELECT_CURSOS + ' WHERE c.id_curso = ?', [idCurso]);
    return cursos[0] || null;
}

// el nombre se compara sin mayúsculas ni tildes por el collation
async function existeNombre(nombre, idCursoExcluido = 0, conexion = pool) {
    const filas = await conexion.query(
        'SELECT 1 FROM cursos WHERE nombre = ? AND id_curso <> ? LIMIT 1',
        [nombre, idCursoExcluido]
    );
    return filas.length > 0;
}

// Transacción con el aula bloqueada para que nadie le cambie la capacidad entre comprobar y guardar
async function crear(curso, comprobar) {
    const conexion = await pool.getConnection();
    try {
        await conexion.beginTransaction();
        await comprobar(conexion);

        const resultado = await conexion.query(
            `INSERT INTO cursos (id_curso, id_docente, id_aula, nombre, descripcion, fecha_inicio, fecha_fin,
                horario, plazas, imagen, estado)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [curso.id_curso ?? null, curso.id_docente, curso.id_aula, curso.nombre, curso.descripcion, curso.fecha_inicio,
                curso.fecha_fin, curso.horario, curso.plazas, curso.imagen, curso.estado]
        );

        await conexion.commit();
        return resultado.insertId;
    } catch (error) {
        await conexion.rollback();
        throw error;
    } finally {
        conexion.release();
    }
}

// Transacción con el curso bloqueado (FOR UPDATE): nadie se matricula mientras tanto, así la cuenta de activas no cambia.
// Todo va con la misma conexión: pedir otra al pool podía bloquear varias ediciones a la vez
async function actualizar(idCurso, curso, comprobar) {
    const conexion = await pool.getConnection();
    try {
        await conexion.beginTransaction();

        const filas = await conexion.query(
            `SELECT id_curso, id_docente, id_aula, descripcion, fecha_inicio, horario, plazas
            FROM cursos WHERE id_curso = ? FOR UPDATE`,
            [idCurso]
        );
        const [{ activas }] = await conexion.query(
            `SELECT COUNT(*) AS activas FROM matriculas WHERE id_curso = ? AND estado = 'activa'`,
            [idCurso]
        );
        await comprobar(conexion, filas[0] || null, Number(activas));

        await conexion.query(
            `UPDATE cursos SET id_docente = ?, id_aula = ?, nombre = ?, descripcion = ?,
                fecha_inicio = ?, fecha_fin = ?, horario = ?, plazas = ?, imagen = ?, estado = ?
            WHERE id_curso = ?`,
            [curso.id_docente, curso.id_aula, curso.nombre, curso.descripcion, curso.fecha_inicio,
                curso.fecha_fin, curso.horario, curso.plazas, curso.imagen, curso.estado, idCurso]
        );

        await conexion.commit();
    } catch (error) {
        await conexion.rollback();
        throw error;
    } finally {
        conexion.release();
    }
}

async function borrar(idCurso) {
    const resultado = await pool.query('DELETE FROM cursos WHERE id_curso = ?', [idCurso]);
    return resultado.affectedRows;
}

module.exports = { listar, buscarPorId, existeNombre, crear, actualizar, borrar };
