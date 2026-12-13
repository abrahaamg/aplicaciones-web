const fs = require('fs');
const path = require('path');
const { pool } = require('../config/database');
const { errorHttp } = require('./errores');

const LIMITES = { nombre: 100, email: 150, especialidad: 100, telefono: 20 };
const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FORMATO_TELEFONO = /^[\d\s+()-]+$/;

const CARPETA_FOTOS = path.join(__dirname, '..', 'public', 'img', 'docentes');
const FORMATO_FOTO = /^img\/docentes\/([\w-]+\.(?:png|jpe?g|webp))$/;
const COLUMNAS_DOCENTE = 'id_docente, nombre, email, especialidad, telefono, foto, activo';

// bloquear: dentro de una transacción, que nadie lo dé de baja hasta que acabe
async function buscarPorId(idDocente, conexion = pool, bloquear = false) {
    const docentes = await conexion.query(
        'SELECT ' + COLUMNAS_DOCENTE + ' FROM docentes WHERE id_docente = ?' + (bloquear ? ' LOCK IN SHARE MODE' : ''),
        [idDocente]
    );
    return docentes[0] || null;
}

async function listarConCursos() {
    const [listaDocentes, cursos] = await Promise.all([
        pool.query('SELECT ' + COLUMNAS_DOCENTE + ' FROM docentes ORDER BY nombre'),
        pool.query(
            `SELECT id_curso, id_docente, nombre, estado
            FROM cursos
            ORDER BY nombre`
        )
    ]);

    return listaDocentes.map(docente => ({
        ...docente,
        activo: Boolean(docente.activo),
        cursos: cursos.filter(curso => curso.id_docente === docente.id_docente)
    }));
}

function textoLimpio(valor) {
    return typeof valor === 'string' ? valor.trim() : '';
}

function fotoValida(foto) {
    const partes = FORMATO_FOTO.exec(foto);
    return partes !== null && fs.readdirSync(CARPETA_FOTOS).includes(partes[1]);
}

function leerActivo(valor) {
    if (valor === true || valor === 1) return true;
    if (valor === false || valor === 0) return false;
    return null;
}

function validarDocente(datos) {
    if (datos === null || typeof datos !== 'object' || Array.isArray(datos)) {
        throw errorHttp(400, 'Revisa los datos del docente.');
    }

    const docente = {
        nombre: textoLimpio(datos.nombre),
        email: textoLimpio(datos.email).toLowerCase(),
        especialidad: textoLimpio(datos.especialidad),
        telefono: textoLimpio(datos.telefono) || null,
        foto: textoLimpio(datos.foto) || null,
        activo: leerActivo(datos.activo)
    };

    const errores = [
        [/\p{L}/u.test(docente.nombre) && docente.nombre.length <= LIMITES.nombre,
            'El nombre tiene que llevar letras y no pasar de ' + LIMITES.nombre + ' caracteres.'],
        [FORMATO_EMAIL.test(docente.email) && docente.email.length <= LIMITES.email,
            'El correo no es válido.'],
        [docente.especialidad !== '' && docente.especialidad.length <= LIMITES.especialidad,
            'La especialidad es obligatoria y no puede pasar de ' + LIMITES.especialidad + ' caracteres.'],
        [docente.telefono === null ||
            (FORMATO_TELEFONO.test(docente.telefono) && docente.telefono.length <= LIMITES.telefono),
            'El teléfono solo puede llevar números, espacios, +, paréntesis y guiones (máximo ' + LIMITES.telefono + ').'],
        [docente.foto === null || fotoValida(docente.foto),
            'La foto tiene que ser una de las que hay en img/docentes/ (por ejemplo img/docentes/docente01.png).'],
        [docente.activo !== null, 'El campo activo tiene que ser true o false.']
    ];

    const fallo = errores.find(([valido]) => !valido);
    if (fallo) {
        throw errorHttp(400, fallo[1]);
    }

    return docente;
}

async function guardarSinRepetirEmail(docente, idDocente, guardar) {
    const repetidos = await pool.query(
        'SELECT 1 FROM docentes WHERE email = ? AND id_docente <> ? LIMIT 1',
        [docente.email, idDocente]
    );
    if (repetidos.length > 0) {
        throw errorHttp(409, 'Ya hay otro docente con el correo ' + docente.email + '.');
    }
    try {
        return await guardar();
    } catch (error) {
        if (error.errno === 1062 && error.message.includes('uq_docentes_email')) {
            throw errorHttp(409, 'Ya hay otro docente con el correo ' + docente.email + '.');
        }
        throw error;
    }
}

async function crear(datos, idImportado = null) {
    const docente = { ...validarDocente(datos), id_docente: idImportado };
    const id = await guardarSinRepetirEmail(docente, 0, async () => {
        const resultado = await pool.query(
            `INSERT INTO docentes (id_docente, nombre, email, especialidad, telefono, foto, activo)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [docente.id_docente, docente.nombre, docente.email, docente.especialidad,
                docente.telefono, docente.foto, docente.activo]
        );
        return resultado.insertId;
    });
    return ver(String(id));
}

function leerIdDocente(texto) {
    if (!/^\d{1,10}$/.test(String(texto)) || Number(texto) === 0) {
        throw errorHttp(404, 'No existe ese docente.');
    }
    return Number(texto);
}

async function ver(idTexto) {
    const idDocente = leerIdDocente(idTexto);
    const docente = await buscarPorId(idDocente);
    if (!docente) {
        throw errorHttp(404, 'No existe ese docente.');
    }
    const cursos = await pool.query(
        `SELECT id_curso, nombre, estado
        FROM cursos
        WHERE id_docente = ?
        ORDER BY nombre`,
        [idDocente]
    );
    return { ...docente, activo: Boolean(docente.activo), cursos };
}

async function editar(idTexto, datos) {
    const idDocente = leerIdDocente(idTexto);
    const docente = validarDocente(datos);
    const actual = await buscarPorId(idDocente);
    if (!actual) {
        throw errorHttp(404, 'No existe ese docente.');
    }
    if (!docente.activo && actual.activo) {
        await comprobarSinCursosActivos(idDocente);
    }
    await guardarSinRepetirEmail(docente, idDocente, () => pool.query(
        `UPDATE docentes SET nombre = ?, email = ?, especialidad = ?, telefono = ?, foto = ?, activo = ?
        WHERE id_docente = ?`,
        [docente.nombre, docente.email, docente.especialidad, docente.telefono, docente.foto,
            docente.activo, idDocente]
    ));
    return ver(String(idDocente));
}

// Un docente que imparte algún curso activo no se puede dar de baja (los cursos de baja no cuentan)
async function comprobarSinCursosActivos(idDocente, conexion = pool) {
    const [{ activos }] = await conexion.query(
        "SELECT COUNT(*) AS activos FROM cursos WHERE id_docente = ? AND estado = 'activo'",
        [idDocente]
    );
    if (Number(activos) > 0) {
        throw errorHttp(409, 'Imparte ' + activos +
            ' cursos activos: no se puede dar de baja hasta darlos de baja o cambiarles el docente.');
    }
}

// Dar de baja es una baja lógica: el docente se queda en la base como inactivo (se puede recuperar).
// Con el docente bloqueado (FOR UPDATE) nadie le asigna un curso entre comprobar y darlo de baja.
async function darDeBaja(idTexto) {
    const idDocente = leerIdDocente(idTexto);
    const conexion = await pool.getConnection();
    try {
        await conexion.beginTransaction();
        const filas = await conexion.query('SELECT id_docente FROM docentes WHERE id_docente = ? FOR UPDATE', [idDocente]);
        if (filas.length === 0) {
            throw errorHttp(404, 'No existe ese docente.');
        }
        await comprobarSinCursosActivos(idDocente, conexion);
        await conexion.query('UPDATE docentes SET activo = FALSE WHERE id_docente = ?', [idDocente]);
        await conexion.commit();
    } catch (error) {
        await conexion.rollback();
        // 1213: a la vez otro administrador le estaba asignando un curso y MariaDB ha deshecho este cambio
        if (error.errno === 1213) {
            throw errorHttp(409, 'Otro administrador estaba cambiando lo mismo a la vez. Inténtalo de nuevo.');
        }
        throw error;
    } finally {
        conexion.release();
    }
}

function listarFotos() {
    return fs.readdirSync(CARPETA_FOTOS)
        .filter(fichero => /\.(?:png|jpe?g|webp)$/i.test(fichero))
        .sort()
        .map(fichero => 'img/docentes/' + fichero);
}

module.exports = { listarConCursos, validarDocente, buscarPorId, ver, crear, editar, darDeBaja, listarFotos };
