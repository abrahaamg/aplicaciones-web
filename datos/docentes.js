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
        'SELECT id_docente, nombre, activo FROM docentes WHERE id_docente = ?',
        [idDocente]
    );
    return docentes[0] || null;
}

module.exports = { listar, listarCursosDeDocentes, buscarPorId };
