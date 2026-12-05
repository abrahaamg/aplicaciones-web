
const { pool } = require('../config/database');

const COLUMNAS_AULA = 'id_aula, nombre, edificio, planta, capacidad, equipamiento, estado';

async function listar() {
    return pool.query('SELECT ' + COLUMNAS_AULA + ' FROM aulas ORDER BY nombre');
}

async function listarCursosDeAulas() {
    return pool.query(
        `SELECT id_curso, id_aula, nombre, plazas, estado
        FROM cursos
        ORDER BY nombre`
    );
}

// El curso con más plazas primero: es el que limita cuánto se puede bajar la capacidad
async function listarCursosDeAula(idAula, conexion = pool, bloquear = false) {
    return conexion.query(
        `SELECT id_curso, nombre, plazas, estado
        FROM cursos
        WHERE id_aula = ?
        ORDER BY plazas DESC, nombre` + (bloquear ? ' LOCK IN SHARE MODE' : ''),
        [idAula]
    );
}

// bloquear = LOCK IN SHARE MODE, para usarlo dentro de una transacción
async function buscarPorId(idAula, conexion = pool, bloquear = false) {
    const aulas = await conexion.query(
        'SELECT ' + COLUMNAS_AULA + ' FROM aulas WHERE id_aula = ?' + (bloquear ? ' LOCK IN SHARE MODE' : ''),
        [idAula]
    );
    return aulas[0] || null;
}

// el nombre se compara sin mayúsculas ni tildes por el collation
async function existeNombre(nombre, idAulaExcluida = 0, conexion = pool) {
    const filas = await conexion.query(
        'SELECT 1 FROM aulas WHERE nombre = ? AND id_aula <> ? LIMIT 1',
        [nombre, idAulaExcluida]
    );
    return filas.length > 0;
}

// La tabla no tiene UNIQUE en el nombre y no se puede tocar, así que crear y editar van de una en una:
// la transacción bloquea todas las aulas (FOR UPDATE) y la siguiente espera. La tabla es pequeña y no se nota
async function enExclusiva(trabajo) {
    const conexion = await pool.getConnection();
    try {
        await conexion.beginTransaction();
        await conexion.query('SELECT id_aula FROM aulas FOR UPDATE');
        const resultado = await trabajo(conexion);
        await conexion.commit();
        return resultado;
    } catch (error) {
        await conexion.rollback();
        throw error;
    } finally {
        conexion.release();
    }
}

async function crear(aula, comprobar) {
    return enExclusiva(async (conexion) => {
        await comprobar(conexion);
        const resultado = await conexion.query(
            `INSERT INTO aulas (id_aula, nombre, edificio, planta, capacidad, equipamiento, estado)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [aula.id_aula ?? null, aula.nombre, aula.edificio, aula.planta, aula.capacidad, aula.equipamiento, aula.estado]
        );
        return resultado.insertId;
    });
}

// Con enExclusiva el aula y sus cursos quedan bloqueados mientras se comprueba y se guarda, para que no le pongan un curso ni suban plazas por medio
async function actualizar(idAula, aula, comprobar) {
    await enExclusiva(async (conexion) => {
        const actual = await buscarPorId(idAula, conexion);
        const cursosDelAula = await listarCursosDeAula(idAula, conexion, true);
        await comprobar(conexion, actual, cursosDelAula);

        await conexion.query(
            `UPDATE aulas SET nombre = ?, edificio = ?, planta = ?, capacidad = ?, equipamiento = ?, estado = ?
            WHERE id_aula = ?`,
            [aula.nombre, aula.edificio, aula.planta, aula.capacidad, aula.equipamiento, aula.estado, idAula]
        );
    });
}

async function borrar(idAula) {
    const resultado = await pool.query('DELETE FROM aulas WHERE id_aula = ?', [idAula]);
    return resultado.affectedRows;
}

module.exports = {
    listar, listarCursosDeAulas, listarCursosDeAula, buscarPorId, existeNombre, crear, actualizar, borrar
};
