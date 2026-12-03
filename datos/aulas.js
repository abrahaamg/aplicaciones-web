// Consultas SQL tabla aulas

const { pool } = require('../config/database');

async function listar() {
    return pool.query(
        `SELECT id_aula, nombre, edificio, planta, capacidad, equipamiento, estado
        FROM aulas
        ORDER BY nombre`
    );
}

async function listarCursosDeAulas() {
    return pool.query(
        `SELECT id_curso, id_aula, nombre, estado
        FROM cursos
        ORDER BY nombre`
    );
}

// conexion: la de la transacción si se llama desde una (ver datos/cursos.js)
async function buscarPorId(idAula, conexion = pool) {
    const aulas = await conexion.query(
        'SELECT id_aula, nombre, capacidad, estado FROM aulas WHERE id_aula = ?',
        [idAula]
    );
    return aulas[0] || null;
}

module.exports = { listar, listarCursosDeAulas, buscarPorId };
