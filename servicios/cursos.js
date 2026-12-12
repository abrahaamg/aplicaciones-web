const fs = require('fs');
const path = require('path');
const { pool } = require('../config/database');
const docentes = require('./docentes');
const aulas = require('./aulas');
const { errorHttp } = require('./errores');

const ESTADOS = ['activo', 'inactivo'];
const LIMITES = { nombre: 100, descripcion: 500, horario: 100 };

const CARPETA_IMAGENES = path.join(__dirname, '..', 'public', 'img', 'cursos');
const FORMATO_IMAGEN = /^img\/cursos\/([\w-]+\.(?:png|jpe?g|webp))$/;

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

async function buscarPorId(idCurso) {
    const cursos = await pool.query(SELECT_CURSOS + ' WHERE c.id_curso = ?', [idCurso]);
    return cursos[0] || null;
}

async function existeNombre(nombre, idCursoExcluido, conexion) {
    const filas = await conexion.query(
        'SELECT 1 FROM cursos WHERE nombre = ? AND id_curso <> ? LIMIT 1',
        [nombre, idCursoExcluido]
    );
    return filas.length > 0;
}

async function enTransaccion(trabajo) {
    const conexion = await pool.getConnection();
    try {
        await conexion.beginTransaction();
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

function fechaDeHoy() {
    const hoy = new Date();
    return hoy.getFullYear() + '-' +
        String(hoy.getMonth() + 1).padStart(2, '0') + '-' +
        String(hoy.getDate()).padStart(2, '0');
}

function esFecha(texto) {
    if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
    const fecha = new Date(texto + 'T00:00:00Z');
    return !Number.isNaN(fecha.getTime()) && fecha.toISOString().startsWith(texto);
}

function leerId(valor) {
    if (typeof valor !== 'number' && typeof valor !== 'string') return null;
    const numero = Number(valor);
    return Number.isInteger(numero) && numero > 0 ? numero : null;
}

function leerIdCurso(texto) {
    if (!/^\d{1,10}$/.test(texto) || Number(texto) === 0) {
        throw errorHttp(404, 'No existe ese curso.');
    }
    return Number(texto);
}

function textoLimpio(valor) {
    return typeof valor === 'string' ? valor.trim() : '';
}

function imagenValida(imagen) {
    const partes = FORMATO_IMAGEN.exec(imagen);
    return partes !== null && fs.readdirSync(CARPETA_IMAGENES).includes(partes[1]);
}

function validarCurso(datos) {
    if (datos === null || typeof datos !== 'object' || Array.isArray(datos)) {
        throw errorHttp(400, 'Revisa los datos del curso.');
    }

    const curso = {
        nombre: textoLimpio(datos.nombre),
        descripcion: textoLimpio(datos.descripcion) || null,
        id_docente: leerId(datos.id_docente),
        id_aula: leerId(datos.id_aula),
        fecha_inicio: datos.fecha_inicio,
        fecha_fin: datos.fecha_fin,
        horario: textoLimpio(datos.horario) || null,
        plazas: datos.plazas,
        imagen: textoLimpio(datos.imagen) || null,
        estado: datos.estado
    };

    const errores = [
        [/\p{L}/u.test(curso.nombre) && curso.nombre.length <= LIMITES.nombre,
            'El nombre tiene que llevar letras y no pasar de ' + LIMITES.nombre + ' caracteres.'],
        [curso.descripcion === null || curso.descripcion.length <= LIMITES.descripcion,
            'La descripción no puede pasar de ' + LIMITES.descripcion + ' caracteres.'],
        [curso.id_docente !== null, 'Elige un docente.'],
        [curso.id_aula !== null, 'Elige un aula.'],
        [esFecha(curso.fecha_inicio), 'La fecha de inicio no es válida.'],
        [esFecha(curso.fecha_fin), 'La fecha de fin no es válida.'],
        [!esFecha(curso.fecha_inicio) || !esFecha(curso.fecha_fin) || curso.fecha_fin >= curso.fecha_inicio,
            'La fecha de fin no puede ser anterior a la de inicio.'],
        [curso.horario === null || curso.horario.length <= LIMITES.horario,
            'El horario no puede pasar de ' + LIMITES.horario + ' caracteres.'],
        [Number.isInteger(curso.plazas) && curso.plazas > 0, 'Las plazas tienen que ser un número entero mayor que 0.'],
        [curso.imagen === null || imagenValida(curso.imagen),
            'La imagen tiene que ser una de las que hay en img/cursos/ (por ejemplo img/cursos/curso01.png).'],
        [ESTADOS.includes(curso.estado), 'El estado tiene que ser activo o inactivo.']
    ];

    const fallo = errores.find(([valido]) => !valido);
    if (fallo) {
        throw errorHttp(400, fallo[1]);
    }

    return curso;
}

async function comprobarReglas(curso, actual, idCurso, conexion) {
    const cambia = (campo) => actual === null || actual[campo] !== curso[campo];

    if (cambia('fecha_inicio') && curso.fecha_inicio < fechaDeHoy()) {
        throw errorHttp(400, 'La fecha de inicio no puede ser anterior a hoy.');
    }
    if (curso.descripcion === null && cambia('descripcion')) {
        throw errorHttp(400, 'La descripción es obligatoria.');
    }
    if (curso.horario === null && cambia('horario')) {
        throw errorHttp(400, 'El horario es obligatorio.');
    }

    const docente = await docentes.buscarPorId(curso.id_docente, conexion, true);
    const aula = await aulas.buscarPorId(curso.id_aula, conexion, true);
    const repetido = await existeNombre(curso.nombre, idCurso, conexion);

    if (!docente) {
        throw errorHttp(400, 'El docente elegido no existe.');
    }
    if (!aula) {
        throw errorHttp(400, 'El aula elegida no existe.');
    }
    if (repetido) {
        throw errorHttp(409, 'Ya existe un curso con el nombre "' + curso.nombre + '".');
    }
    // Un curso activo no puede tener un docente o un aula de baja (tampoco al reactivarlo)
    const reactiva = curso.estado === 'activo' && cambia('estado');
    if ((cambia('id_docente') || reactiva) && !docente.activo) {
        throw errorHttp(409, docente.nombre + ' está dado de baja: elige otro docente.');
    }
    if ((cambia('id_aula') || reactiva) && aula.estado !== 'activa') {
        throw errorHttp(409, 'El aula ' + aula.nombre + ' está inactiva: elige otra.');
    }
    if ((cambia('id_aula') || cambia('plazas')) && curso.plazas > aula.capacidad) {
        throw errorHttp(409, 'En el aula ' + aula.nombre + ' caben ' + aula.capacidad +
            ' personas: el curso no puede tener más plazas.');
    }
}

async function listar() {
    return pool.query(SELECT_CURSOS + ' ORDER BY c.fecha_inicio, c.nombre');
}

async function ver(idTexto) {
    const curso = await buscarPorId(leerIdCurso(idTexto));
    if (!curso) {
        throw errorHttp(404, 'No existe ese curso.');
    }
    return curso;
}

async function avisarSiChocan(promesa) {
    try {
        return await promesa;
    } catch (error) {
        if (error.errno === 1452) {
            throw errorHttp(409, 'El docente o el aula elegidos ya no existen. Recarga la página.');
        }
        if (error.errno === 1213) {
            throw errorHttp(409, 'Otro administrador estaba cambiando lo mismo a la vez. Inténtalo de nuevo.');
        }
        throw error;
    }
}

async function crear(datos, idImportado = null) {
    const curso = { ...validarCurso(datos), id_curso: idImportado };
    const idCurso = await avisarSiChocan(enTransaccion(async (conexion) => {
        await comprobarReglas(curso, null, 0, conexion);
        const resultado = await conexion.query(
            `INSERT INTO cursos (id_curso, id_docente, id_aula, nombre, descripcion, fecha_inicio, fecha_fin,
                horario, plazas, imagen, estado)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [curso.id_curso, curso.id_docente, curso.id_aula, curso.nombre, curso.descripcion, curso.fecha_inicio,
                curso.fecha_fin, curso.horario, curso.plazas, curso.imagen, curso.estado]
        );
        return resultado.insertId;
    }));
    return buscarPorId(idCurso);
}

async function editar(idTexto, datos) {
    const idCurso = leerIdCurso(idTexto);
    const curso = validarCurso(datos);

    await avisarSiChocan(enTransaccion(async (conexion) => {
        const filas = await conexion.query(
            `SELECT id_curso, id_docente, id_aula, descripcion, fecha_inicio, horario, plazas, estado
            FROM cursos WHERE id_curso = ? FOR UPDATE`,
            [idCurso]
        );
        const [{ activas }] = await conexion.query(
            `SELECT COUNT(*) AS activas FROM matriculas WHERE id_curso = ? AND estado = 'activa'`,
            [idCurso]
        );
        const actual = filas[0] || null;
        if (!actual) {
            throw errorHttp(404, 'No existe ese curso.');
        }
        await comprobarReglas(curso, actual, idCurso, conexion);
        if (curso.estado === 'inactivo' && Number(activas) > 0) {
            throw errorHttp(409, mensajeConMatriculas(activas));
        }
        if (curso.plazas < Number(activas)) {
            throw errorHttp(409, 'El curso ya tiene ' + activas +
                ' matrículas activas: no puede tener menos plazas.');
        }

        await conexion.query(
            `UPDATE cursos SET id_docente = ?, id_aula = ?, nombre = ?, descripcion = ?,
                fecha_inicio = ?, fecha_fin = ?, horario = ?, plazas = ?, imagen = ?, estado = ?
            WHERE id_curso = ?`,
            [curso.id_docente, curso.id_aula, curso.nombre, curso.descripcion, curso.fecha_inicio,
                curso.fecha_fin, curso.horario, curso.plazas, curso.imagen, curso.estado, idCurso]
        );
    }));

    return buscarPorId(idCurso);
}

// Dar de baja es una baja lógica: el curso se queda en la base como inactivo (se puede recuperar).
// Con matrículas activas no se puede: antes hay que cancelarlas.
function mensajeConMatriculas(activas) {
    return 'El curso tiene ' + activas + ' matrículas activas: no se puede dar de baja hasta cancelarlas.';
}

async function darDeBaja(idTexto) {
    const idCurso = leerIdCurso(idTexto);

    // Con el curso bloqueado nadie se matricula entre contar las matrículas y darlo de baja
    await enTransaccion(async (conexion) => {
        const filas = await conexion.query('SELECT id_curso FROM cursos WHERE id_curso = ? FOR UPDATE', [idCurso]);
        if (filas.length === 0) {
            throw errorHttp(404, 'No existe ese curso.');
        }
        const [{ activas }] = await conexion.query(
            `SELECT COUNT(*) AS activas FROM matriculas WHERE id_curso = ? AND estado = 'activa'`,
            [idCurso]
        );
        if (Number(activas) > 0) {
            throw errorHttp(409, mensajeConMatriculas(activas));
        }
        await conexion.query("UPDATE cursos SET estado = 'inactivo' WHERE id_curso = ?", [idCurso]);
    });
}

module.exports = { listar, buscarPorId, ver, crear, editar, darDeBaja, validarCurso };
