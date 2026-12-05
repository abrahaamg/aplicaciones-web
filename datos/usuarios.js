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

// Listado de todos los usuarios
async function listar() {
    return pool.query(
        `SELECT id_usuario, nombre, email, rol, fecha_registro, activo
        FROM usuarios
        ORDER BY fecha_registro DESC, id_usuario DESC`
    );
}

module.exports = {
    listar,
    buscarPorEmail,
    buscarPorId,
    buscarPasswordPorId,
    crearAlumno,
    actualizarNombre,
    actualizarPassword
};