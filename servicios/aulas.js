const { pool } = require('../config/database');
const { errorHttp } = require('./errores');

const ESTADOS = ['activa', 'inactiva'];
const LIMITES = { nombre: 50, edificio: 50, planta: 20, equipamiento: 500 };
const CAPACIDAD_MAXIMA = 1000;
const COLUMNAS_AULA = 'id_aula, nombre, edificio, planta, capacidad, equipamiento, estado';

async function listarCursosDeAula(idAula, conexion = pool, bloquear = false) {
    return conexion.query(
        `SELECT id_curso, nombre, plazas, estado
        FROM cursos
        WHERE id_aula = ?
        ORDER BY plazas DESC, nombre` + (bloquear ? ' LOCK IN SHARE MODE' : ''),
        [idAula]
    );
}

async function buscarPorId(idAula, conexion = pool, bloquear = false) {
    const aulas = await conexion.query(
        'SELECT ' + COLUMNAS_AULA + ' FROM aulas WHERE id_aula = ?' + (bloquear ? ' LOCK IN SHARE MODE' : ''),
        [idAula]
    );
    return aulas[0] || null;
}

async function existeNombre(nombre, idAulaExcluida, conexion) {
    const filas = await conexion.query(
        'SELECT 1 FROM aulas WHERE nombre = ? AND id_aula <> ? LIMIT 1',
        [nombre, idAulaExcluida]
    );
    return filas.length > 0;
}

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

async function listarConCursos() {
    const [listaAulas, cursos] = await Promise.all([
        pool.query('SELECT ' + COLUMNAS_AULA + ' FROM aulas ORDER BY nombre'),
        pool.query(
            `SELECT id_curso, id_aula, nombre, plazas, estado
            FROM cursos
            ORDER BY nombre`
        )
    ]);

    return listaAulas.map(aula => ({
        ...aula,
        cursos: cursos.filter(curso => curso.id_aula === aula.id_aula)
    }));
}

function leerIdAula(texto) {
    if (!/^\d{1,10}$/.test(texto) || Number(texto) === 0) {
        throw errorHttp(404, 'No existe esa aula.');
    }
    return Number(texto);
}

function leerTexto(valor) {
    if (valor === undefined || valor === null) return '';
    if (typeof valor === 'string') return valor.trim();
    if (typeof valor === 'number' && Number.isFinite(valor)) return String(valor);
    return null;
}

function textoObligatorio(texto, limite) {
    return texto !== null && texto !== '' && texto.length <= limite;
}

function textoOpcional(texto, limite) {
    return texto !== null && texto.length <= limite;
}

function validarAula(datos) {
    if (datos === null || typeof datos !== 'object' || Array.isArray(datos)) {
        throw errorHttp(400, 'Revisa los datos del aula.');
    }

    const nombre = leerTexto(datos.nombre);
    const edificio = leerTexto(datos.edificio);
    const planta = leerTexto(datos.planta);
    const equipamiento = leerTexto(datos.equipamiento);

    const errores = [
        [textoObligatorio(nombre, LIMITES.nombre),
            'El nombre es obligatorio y no puede pasar de ' + LIMITES.nombre + ' caracteres.'],
        [textoObligatorio(edificio, LIMITES.edificio),
            'El edificio es obligatorio y no puede pasar de ' + LIMITES.edificio + ' caracteres.'],
        [textoOpcional(planta, LIMITES.planta),
            'La planta no puede pasar de ' + LIMITES.planta + ' caracteres.'],
        [Number.isInteger(datos.capacidad) && datos.capacidad > 0 && datos.capacidad <= CAPACIDAD_MAXIMA,
            'La capacidad tiene que ser un número entero entre 1 y ' + CAPACIDAD_MAXIMA + '.'],
        [textoOpcional(equipamiento, LIMITES.equipamiento),
            'El equipamiento no puede pasar de ' + LIMITES.equipamiento + ' caracteres.'],
        [ESTADOS.includes(datos.estado), 'El estado tiene que ser activa o inactiva.']
    ];

    const fallo = errores.find(([valido]) => !valido);
    if (fallo) {
        throw errorHttp(400, fallo[1]);
    }

    return {
        nombre,
        edificio,
        planta: planta || null,
        capacidad: datos.capacidad,
        equipamiento: equipamiento || null,
        estado: datos.estado
    };
}

async function comprobarNombre(aula, idAula, conexion) {
    if (await existeNombre(aula.nombre, idAula, conexion)) {
        throw errorHttp(409, 'Ya existe un aula con el nombre "' + aula.nombre + '".');
    }
}

async function avisarSiChocan(promesa) {
    try {
        return await promesa;
    } catch (error) {
        if (error.errno === 1213) {
            throw errorHttp(409, 'Otro administrador estaba cambiando lo mismo a la vez. Inténtalo de nuevo.');
        }
        throw error;
    }
}

async function ver(idTexto) {
    const idAula = leerIdAula(idTexto);
    const aula = await buscarPorId(idAula);
    if (!aula) {
        throw errorHttp(404, 'No existe esa aula.');
    }
    return { ...aula, cursos: await listarCursosDeAula(idAula) };
}

async function crear(datos, idImportado = null) {
    const aula = { ...validarAula(datos), id_aula: idImportado };
    const idAula = await avisarSiChocan(enExclusiva(async (conexion) => {
        await comprobarNombre(aula, 0, conexion);
        const resultado = await conexion.query(
            `INSERT INTO aulas (id_aula, nombre, edificio, planta, capacidad, equipamiento, estado)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [aula.id_aula, aula.nombre, aula.edificio, aula.planta, aula.capacidad, aula.equipamiento, aula.estado]
        );
        return resultado.insertId;
    }));
    return ver(String(idAula));
}

async function editar(idTexto, datos) {
    const idAula = leerIdAula(idTexto);
    const aula = validarAula(datos);

    await avisarSiChocan(enExclusiva(async (conexion) => {
        const actual = await buscarPorId(idAula, conexion);
        const cursosDelAula = await listarCursosDeAula(idAula, conexion, true);
        if (!actual) {
            throw errorHttp(404, 'No existe esa aula.');
        }
        await comprobarNombre(aula, idAula, conexion);
        const mayor = cursosDelAula[0];
        if (mayor && aula.capacidad < mayor.plazas) {
            throw errorHttp(409, 'El curso "' + mayor.nombre + '" de esta aula tiene ' + mayor.plazas +
                ' plazas: la capacidad no puede ser menor.');
        }

        await conexion.query(
            `UPDATE aulas SET nombre = ?, edificio = ?, planta = ?, capacidad = ?, equipamiento = ?, estado = ?
            WHERE id_aula = ?`,
            [aula.nombre, aula.edificio, aula.planta, aula.capacidad, aula.equipamiento, aula.estado, idAula]
        );
    }));

    return ver(String(idAula));
}

const MENSAJE_CON_CURSOS = 'Esta aula tiene cursos (aunque estén inactivos) y no se puede borrar. Puedes desactivarla.';

async function borrar(idTexto) {
    const aula = await ver(idTexto);
    if (aula.cursos.length > 0) {
        throw errorHttp(409, MENSAJE_CON_CURSOS);
    }

    try {
        const resultado = await pool.query('DELETE FROM aulas WHERE id_aula = ?', [aula.id_aula]);
        if (resultado.affectedRows === 0) {
            throw errorHttp(404, 'No existe esa aula.');
        }
    } catch (error) {
        if (error.errno === 1451) {
            throw errorHttp(409, MENSAJE_CON_CURSOS);
        }
        throw error;
    }
}

module.exports = { listarConCursos, validarAula, buscarPorId, ver, crear, editar, borrar };
