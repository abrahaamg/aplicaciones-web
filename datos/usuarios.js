// Consultas SQL tabla usuarios

const { pool } = require('../config/database');

async function buscarPorEmail(email) {
    const usuarios = await pool.query(
        `SELECT id_usuario, nombre, email, password, rol, activo
        FROM usuarios
        WHERE email = ?
        LIMIT 1`,
        [email]
    );

    return usuarios[0] || null;
}

async function crearAlumno({ nombre, email, passwordHash }) {
    const resultado = await pool.query(
        `INSERT INTO usuarios (nombre, email, password, rol)
        VALUES (?, ?, ?, 'alumno')`,
        [nombre, email, passwordHash]
    );

    return resultado.insertId;
}

async function actualizarPassword(idUsuario, passwordHash) {
    await pool.query(
        'UPDATE usuarios SET password = ? WHERE id_usuario = ?',
        [passwordHash, idUsuario]
    );
}

// Datos públicos de un usuario, sin la contraseña. Para enseñarlos en el perfil.
async function buscarPorId(idUsuario) {
    const usuarios = await pool.query(
        `SELECT id_usuario, nombre, email, rol, fecha_registro, activo
        FROM usuarios
        WHERE id_usuario = ?
        LIMIT 1`,
        [idUsuario]
    );

    return usuarios[0] || null;
}

// Solo para comprobar la contraseña actual antes de cambiarla. Nunca se manda al navegador.
async function buscarPasswordPorId(idUsuario) {
    const usuarios = await pool.query(
        `SELECT id_usuario, password, activo
        FROM usuarios
        WHERE id_usuario = ?
        LIMIT 1`,
        [idUsuario]
    );

    return usuarios[0] || null;
}

// Solo cambia el nombre: el rol, el correo y lo demás no se tocan desde aquí
async function actualizarNombre(idUsuario, nombre) {
    await pool.query(
        'UPDATE usuarios SET nombre = ? WHERE id_usuario = ?',
        [nombre, idUsuario]
    );
}

// Listado de usuarios. Con buscar, solo los que lo llevan en el nombre o en el correo
async function listar(buscar = '') {
    const valores = [];
    let filtro = '';
    if (buscar) {
        const patron = '%' + buscar.replace(/[|%_]/g, '|$&') + '%';
        filtro = `WHERE nombre LIKE ? ESCAPE '|' OR email LIKE ? ESCAPE '|'`;
        valores.push(patron, patron);
    }
    return pool.query(
        `SELECT id_usuario, nombre, email, rol, fecha_registro, activo
        FROM usuarios
        ${filtro}
        ORDER BY fecha_registro DESC, id_usuario DESC`,
        valores
    );
}

// Cambia columnas de un usuario (cambios: { columna: valor }, siempre columnas que pone el servicio).
// Va en una transacción que bloquea a los administradores activos y al usuario: así dos cambios a la
// vez no pueden dejar el centro sin administrador. comprobar(actual, administradoresActivos) lanza un
// error si el cambio no se puede hacer. Devuelve false si el usuario no existe.
async function modificar(idUsuario, cambios, comprobar) {
    const conexion = await pool.getConnection();
    try {
        await conexion.beginTransaction();

        const administradores = await conexion.query(
            `SELECT id_usuario FROM usuarios WHERE rol = 'admin' AND activo = TRUE ORDER BY id_usuario FOR UPDATE`
        );
        const filas = await conexion.query(
            `SELECT id_usuario, nombre, email, rol, activo FROM usuarios WHERE id_usuario = ? FOR UPDATE`,
            [idUsuario]
        );
        if (filas.length === 0) {
            await conexion.rollback();
            return false;
        }

        comprobar(filas[0], administradores.length);

        const columnas = Object.keys(cambios);
        await conexion.query(
            'UPDATE usuarios SET ' + columnas.map(columna => columna + ' = ?').join(', ') + ' WHERE id_usuario = ?',
            [...columnas.map(columna => cambios[columna]), idUsuario]
        );
        await conexion.commit();
        return true;
    } catch (error) {
        await conexion.rollback();
        throw error;
    } finally {
        conexion.release();
    }
}

module.exports = {
    listar,
    buscarPorEmail,
    buscarPorId,
    buscarPasswordPorId,
    crearAlumno,
    actualizarNombre,
    actualizarPassword,
    modificar
};
