// Consultas SQL tabla docentes

const { pool } = require('../config/database');

async function listar() {
    return pool.query(
        `SELECT id_docente, nombre, email, especialidad, telefono, foto, activo
        FROM docentes
        ORDER BY nombre`
    );
}

async function listarCursosDeDocentes() {
    return pool.query(
        `SELECT id_curso, id_docente, nombre, estado
        FROM cursos
        ORDER BY nombre`
    );
}

// conexion: la de la transacción si se llama desde una (ver datos/cursos.js)
async function buscarPorId(idDocente, conexion = pool) {
    const docentes = await conexion.query(
        `SELECT id_docente, nombre, email, especialidad, telefono, foto, activo
        FROM docentes WHERE id_docente = ?`,
        [idDocente]
    );
    return docentes[0] || null;
}

// Otro docente con ese correo (el correo es UNIQUE en la tabla). Al editar no cuenta el propio.
async function existeEmail(email, idDocenteExcluido = 0) {
    const filas = await pool.query(
        'SELECT 1 FROM docentes WHERE email = ? AND id_docente <> ? LIMIT 1',
        [email, idDocenteExcluido]
    );
    return filas.length > 0;
}

// docente.id_docente solo llega al importar un JSON; si es null, MariaDB pone el siguiente número
async function crear(docente) {
    const resultado = await pool.query(
        `INSERT INTO docentes (id_docente, nombre, email, especialidad, telefono, foto, activo)
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [docente.id_docente ?? null, docente.nombre, docente.email, docente.especialidad,
            docente.telefono, docente.foto, docente.activo]
    );
    return resultado.insertId;
}

async function actualizar(idDocente, docente) {
    await pool.query(
        `UPDATE docentes SET nombre = ?, email = ?, especialidad = ?, telefono = ?, foto = ?, activo = ?
        WHERE id_docente = ?`,
        [docente.nombre, docente.email, docente.especialidad, docente.telefono, docente.foto,
            docente.activo, idDocente]
    );
}

async function listarCursosDeDocente(idDocente) {
    return pool.query(
        `SELECT id_curso, nombre, estado
        FROM cursos
        WHERE id_docente = ?
        ORDER BY nombre`,
        [idDocente]
    );
}

// Devuelve cuántas filas ha borrado (0 si el docente no existía)
async function borrar(idDocente) {
    const resultado = await pool.query('DELETE FROM docentes WHERE id_docente = ?', [idDocente]);
    return resultado.affectedRows;
}

module.exports = {
    listar, listarCursosDeDocentes, listarCursosDeDocente, buscarPorId, existeEmail, crear, actualizar, borrar
};
