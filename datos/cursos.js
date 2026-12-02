// Consultas SQL tabla cursos

const { pool } = require('../config/database');

// Cada curso sale con el nombre de su docente y de su aula, y cuántas matrículas tiene:
// las activas (ocupan plaza) y todas (aunque estén canceladas, impiden borrarlo).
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

// Otro curso con el mismo nombre (MariaDB ya compara sin mayúsculas ni tildes por el utf8mb4_unicode_ci).
// Al editar se pasa el id del propio curso para que no cuente.
// conexion: la de la transacción si se llama desde una.
async function existeNombre(nombre, idCursoExcluido = 0, conexion = pool) {
    const filas = await conexion.query(
        'SELECT 1 FROM cursos WHERE nombre = ? AND id_curso <> ? LIMIT 1',
        [nombre, idCursoExcluido]
    );
    return filas.length > 0;
}

// Crea un curso en una transacción, como actualizar: comprobar(conexion) mira las reglas con el
// aula bloqueada, así nadie le baja la capacidad ni la borra entre comprobar y guardar.
// curso.id_curso solo llega al importar un JSON; si es null, MariaDB pone el siguiente número.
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

// Edita un curso sin dejar las plazas por debajo de las matrículas activas.
// Se hace en una transacción con el curso bloqueado (FOR UPDATE): mientras dura, nadie puede
// matricularse en él, así que la cuenta de matrículas no cambia entre comprobar y guardar.
// comprobar(conexion, actual, activas) recibe el curso como está ahora y lanza un error si no se puede.
// Sus consultas usan la misma conexión: si pidiera otras al pool mientras esta sigue ocupada,
// varias ediciones a la vez podrían quedarse sin conexiones esperándose unas a otras.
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

// Devuelve cuántas filas ha borrado (0 si el curso no existía)
async function borrar(idCurso) {
    const resultado = await pool.query('DELETE FROM cursos WHERE id_curso = ?', [idCurso]);
    return resultado.affectedRows;
}

module.exports = { listar, buscarPorId, existeNombre, crear, actualizar, borrar };
