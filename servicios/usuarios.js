const { pool } = require('../config/database');
const { errorHttp } = require('./errores');

const LIMITE_NOMBRE = 100;
const LIMITE_EMAIL = 150;
const LIMITE_BUSQUEDA = 150;
const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLES = ['alumno', 'admin'];
const FOTOS_ALUMNOS = 12;
const PRIMER_ALUMNO = 101;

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

async function crearAlumno({ nombre, email, passwordHash }) {
    const resultado = await pool.query(
        `INSERT INTO usuarios (nombre, email, password, rol)
        VALUES (?, ?, ?, 'alumno')`,
        [nombre, email, passwordHash]
    );
    return resultado.insertId;
}

async function actualizarNombre(idUsuario, nombre) {
    await pool.query('UPDATE usuarios SET nombre = ? WHERE id_usuario = ?', [nombre, idUsuario]);
}

async function actualizarPassword(idUsuario, passwordHash) {
    await pool.query('UPDATE usuarios SET password = ? WHERE id_usuario = ?', [passwordHash, idUsuario]);
}

function fotoDeAlumno(usuario) {
    if (usuario.rol !== 'alumno') return null;
    const numero = ((usuario.id_usuario - PRIMER_ALUMNO) % FOTOS_ALUMNOS + FOTOS_ALUMNOS) % FOTOS_ALUMNOS + 1;
    return 'img/alumnos/alumno' + String(numero).padStart(2, '0') + '.png';
}

function formatear(usuario) {
    return {
        id_usuario: usuario.id_usuario,
        nombre: usuario.nombre,
        email: usuario.email,
        rol: usuario.rol,
        fecha_registro: usuario.fecha_registro,
        activo: Boolean(usuario.activo),
        foto: fotoDeAlumno(usuario)
    };
}

async function listar(buscar) {
    const texto = typeof buscar === 'string' ? buscar.trim().slice(0, LIMITE_BUSQUEDA) : '';
    const valores = [];
    let filtro = '';
    if (texto) {
        const patron = '%' + texto.replace(/[|%_]/g, '|$&') + '%';
        filtro = `WHERE nombre LIKE ? ESCAPE '|' OR email LIKE ? ESCAPE '|'`;
        valores.push(patron, patron);
    }
    const lista = await pool.query(
        `SELECT id_usuario, nombre, email, rol, fecha_registro, activo
        FROM usuarios
        ${filtro}
        ORDER BY fecha_registro DESC, id_usuario DESC`,
        valores
    );
    return lista.map(formatear);
}

function leerId(texto) {
    if (!/^\d{1,10}$/.test(texto) || Number(texto) === 0) {
        throw errorHttp(404, 'No existe ese usuario.');
    }
    return Number(texto);
}

function validarEdicion(datos) {
    if (datos === null || typeof datos !== 'object' || Array.isArray(datos)) {
        throw errorHttp(400, 'Revisa los datos del usuario.');
    }

    const nombre = typeof datos.nombre === 'string' ? datos.nombre.trim() : '';
    const email = typeof datos.email === 'string' ? datos.email.trim().toLowerCase() : '';

    if (!/\p{L}/u.test(nombre) || nombre.length > LIMITE_NOMBRE) {
        throw errorHttp(400, 'El nombre tiene que llevar letras y no pasar de ' + LIMITE_NOMBRE + ' caracteres.');
    }
    if (!FORMATO_EMAIL.test(email) || email.length > LIMITE_EMAIL) {
        throw errorHttp(400, 'El correo no es válido.');
    }
    if (!ROLES.includes(datos.rol)) {
        throw errorHttp(400, 'El rol tiene que ser alumno o admin.');
    }
    return { nombre, email, rol: datos.rol };
}

function comprobarAdministracion(actual, administradoresActivos, idSesion, nuevoRol, nuevoActivo) {
    const deja = actual.rol === 'admin' && actual.activo && (nuevoRol !== 'admin' || !nuevoActivo);
    if (!deja) return;

    if (actual.id_usuario === idSesion) {
        throw errorHttp(409, 'No puedes quitarte a ti mismo el acceso de administración.');
    }
    if (administradoresActivos <= 1) {
        throw errorHttp(409, 'Tiene que quedar al menos un administrador activo.');
    }
}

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

async function aplicar(idTexto, cambios, comprobar) {
    const idUsuario = leerId(idTexto);
    let existe;
    try {
        existe = await modificar(idUsuario, cambios, comprobar);
    } catch (error) {
        if (error.errno === 1062) {
            throw errorHttp(409, 'Ya hay otro usuario con el correo ' + cambios.email + '.');
        }
        if (error.errno === 1213) {
            throw errorHttp(409, 'Otro administrador estaba cambiando lo mismo a la vez. Inténtalo de nuevo.');
        }
        throw error;
    }
    if (!existe) {
        throw errorHttp(404, 'No existe ese usuario.');
    }
    return formatear(await buscarPorId(idUsuario));
}

async function editar(usuarioSesion, idTexto, datos) {
    const cambios = validarEdicion(datos);
    return aplicar(idTexto, cambios, (actual, administradoresActivos) => {
        comprobarAdministracion(actual, administradoresActivos, usuarioSesion.id_usuario, cambios.rol, true);
    });
}

async function cambiarEstado(usuarioSesion, idTexto, datos) {
    if (datos === null || typeof datos !== 'object' || typeof datos.activo !== 'boolean') {
        throw errorHttp(400, 'El campo activo tiene que ser true o false.');
    }
    return aplicar(idTexto, { activo: datos.activo }, (actual, administradoresActivos) => {
        comprobarAdministracion(actual, administradoresActivos, usuarioSesion.id_usuario, actual.rol, datos.activo);
    });
}

module.exports = {
    listar,
    editar,
    cambiarEstado,
    buscarPorEmail,
    buscarPorId,
    buscarPasswordPorId,
    crearAlumno,
    actualizarNombre,
    actualizarPassword
};
