// Usuarios para el panel de administracion

const usuarios = require('../datos/usuarios');

async function listar() {
    const lista = await usuarios.listar();
    return lista.map(usuario => ({ ...usuario, activo: Boolean(usuario.activo) }));
}

module.exports = { listar };
