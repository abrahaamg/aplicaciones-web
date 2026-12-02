// Consultas SQL tabla aulas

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

// Cursos de un aula, el de más plazas primero (es el que limita cuánto puede bajar la capacidad).
// bloquear: dentro de una transacción, que nadie cambie las plazas de esos cursos hasta que acabe.
async function listarCursosDeAula(idAula, conexion = pool, bloquear = false) {
    return conexion.query(
        `SELECT id_curso, nombre, plazas, estado
        FROM cursos
        WHERE id_aula = ?
        ORDER BY plazas DESC, nombre` + (bloquear ? ' LOCK IN SHARE MODE' : ''),
        [idAula]
    );
}

// conexion: la de la transacción si se llama desde una (ver datos/cursos.js)
// bloquear: dentro de una transacción, que nadie cambie ni borre el aula hasta que acabe
async function buscarPorId(idAula, conexion = pool, bloquear = false) {
    const aulas = await conexion.query(
        'SELECT ' + COLUMNAS_AULA + ' FROM aulas WHERE id_aula = ?' + (bloquear ? ' LOCK IN SHARE MODE' : ''),
        [idAula]
    );
    return aulas[0] || null;
}

// Otra aula con el mismo nombre (MariaDB ya compara sin mayúsculas ni tildes por el utf8mb4_unicode_ci).
// Al editar se pasa el id de la propia aula para que no cuente.
async function existeNombre(nombre, idAulaExcluida = 0, conexion = pool) {
    const filas = await conexion.query(
        'SELECT 1 FROM aulas WHERE nombre = ? AND id_aula <> ? LIMIT 1',
        [nombre, idAulaExcluida]
    );
    return filas.length > 0;
}

// La tabla no tiene UNIQUE en el nombre (y no se puede cambiar), así que dos altas o ediciones
// a la vez podrían colar el mismo nombre: las dos miran, no lo ven y las dos guardan.
// Para que no pase, crear y editar van de una en una: en una transacción que empieza bloqueando
// todas las aulas (FOR UPDATE). La siguiente espera a que esta termine y ya ve lo que ha guardado.
// La tabla es pequeña y cada cambio dura milisegundos, así que la espera no se nota.
// trabajo(conexion) se hace dentro de la transacción y con la misma conexión.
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

// comprobar(conexion) mira las reglas dentro de la transacción y lanza un error si no se puede.
// aula.id_aula solo llega al importar un JSON; si es null, MariaDB pone el siguiente número.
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

// Edita un aula sin dejar su capacidad por debajo de las plazas de sus cursos.
// Va con enExclusiva: mientras dura, el aula y sus cursos están bloqueados y nadie puede ponerle
// un curso, subir las plazas de uno ni cambiarla entre comprobar y guardar.
// comprobar(conexion, actual, cursosDelAula) recibe el aula como está ahora y lanza un error si no se puede.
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

// Devuelve cuántas filas ha borrado (0 si el aula no existía)
async function borrar(idAula) {
    const resultado = await pool.query('DELETE FROM aulas WHERE id_aula = ?', [idAula]);
    return resultado.affectedRows;
}

module.exports = {
    listar, listarCursosDeAulas, listarCursosDeAula, buscarPorId, existeNombre, crear, actualizar, borrar
};
