// Validación y reglas de los cursos. Se repite todo en el servidor por si llaman a la API a mano

const fs = require('fs');
const path = require('path');
const cursos = require('../datos/cursos');
const docentes = require('../datos/docentes');
const aulas = require('../datos/aulas');
const { errorHttp } = require('../middlewares/errores');

const ESTADOS = ['activo', 'inactivo'];
const LIMITES = { nombre: 100, descripcion: 500, horario: 100 };

// Regla 8 del SQL del profe: la imagen es una ruta y solo de un fichero que ya exista en public/img/cursos
const CARPETA_IMAGENES = path.join(__dirname, '..', 'public', 'img', 'cursos');
const FORMATO_IMAGEN = /^img\/cursos\/([\w-]+\.(?:png|jpe?g|webp))$/;

function fechaDeHoy() {
    const hoy = new Date();
    return hoy.getFullYear() + '-' +
        String(hoy.getMonth() + 1).padStart(2, '0') + '-' +
        String(hoy.getDate()).padStart(2, '0');
}

// '2026-02-30' parece válida pero no existe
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

// Se compara con la lista de ficheros porque existsSync en Windows no distingue mayúsculas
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
        // vacío = NULL; si es obligatorio lo mira comprobarReglas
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

// Reglas que necesitan la base. Lo que no cambia al editar no se vuelve a exigir (docente dado de baja, fecha ya pasada...)
async function comprobarReglas(curso, actual, idCurso, conexion) {
    const cambia = (campo) => actual === null || actual[campo] !== curso[campo];

    if (cambia('fecha_inicio') && curso.fecha_inicio < fechaDeHoy()) {
        throw errorHttp(400, 'La fecha de inicio no puede ser anterior a hoy.');
    }
    // obligatorios, salvo en cursos que ya los tenían vacíos
    if (curso.descripcion === null && cambia('descripcion')) {
        throw errorHttp(400, 'La descripción es obligatoria.');
    }
    if (curso.horario === null && cambia('horario')) {
        throw errorHttp(400, 'El horario es obligatorio.');
    }

    const docente = await docentes.buscarPorId(curso.id_docente, conexion);
    // el aula queda bloqueada hasta guardar: nadie le baja la capacidad ni la borra
    const aula = await aulas.buscarPorId(curso.id_aula, conexion, true);
    const repetido = await cursos.existeNombre(curso.nombre, idCurso, conexion);

    if (!docente) {
        throw errorHttp(400, 'El docente elegido no existe.');
    }
    if (!aula) {
        throw errorHttp(400, 'El aula elegida no existe.');
    }
    if (repetido) {
        throw errorHttp(409, 'Ya existe un curso con el nombre "' + curso.nombre + '".');
    }
    if (cambia('id_docente') && !docente.activo) {
        throw errorHttp(409, docente.nombre + ' está dado de baja: elige otro docente.');
    }
    if (cambia('id_aula') && aula.estado !== 'activa') {
        throw errorHttp(409, 'El aula ' + aula.nombre + ' está inactiva: elige otra.');
    }
    // Regla 10 del SQL del profe. Solo si cambian aula o plazas, para poder editar un curso aunque luego hayan bajado la capacidad
    if ((cambia('id_aula') || cambia('plazas')) && curso.plazas > aula.capacidad) {
        throw errorHttp(409, 'En el aula ' + aula.nombre + ' caben ' + aula.capacidad +
            ' personas: el curso no puede tener más plazas.');
    }
}

async function listar() {
    return cursos.listar();
}

async function ver(idTexto) {
    const curso = await cursos.buscarPorId(leerIdCurso(idTexto));
    if (!curso) {
        throw errorHttp(404, 'No existe ese curso.');
    }
    return curso;
}

async function avisarSiChocan(promesa) {
    try {
        return await promesa;
    } catch (error) {
        // error 1452: docente o aula borrados entre comprobar y guardar
        if (error.errno === 1452) {
            throw errorHttp(409, 'El docente o el aula elegidos ya no existen. Recarga la página.');
        }
        // error 1213: dos cambios a la vez, MariaDB deshace uno
        if (error.errno === 1213) {
            throw errorHttp(409, 'Otro administrador estaba cambiando lo mismo a la vez. Inténtalo de nuevo.');
        }
        throw error;
    }
}

// idImportado: solo al importar un JSON
async function crear(datos, idImportado = null) {
    const curso = { ...validarCurso(datos), id_curso: idImportado };
    const idCurso = await avisarSiChocan(cursos.crear(curso, (conexion) => comprobarReglas(curso, null, 0, conexion)));
    return cursos.buscarPorId(idCurso);
}

async function editar(idTexto, datos) {
    const idCurso = leerIdCurso(idTexto);
    const curso = validarCurso(datos);

    await avisarSiChocan(cursos.actualizar(idCurso, curso, async (conexion, actual, activas) => {
        if (!actual) {
            throw errorHttp(404, 'No existe ese curso.');
        }
        await comprobarReglas(curso, actual, idCurso, conexion);
        if (curso.plazas < activas) {
            throw errorHttp(409, 'El curso ya tiene ' + activas +
                ' matrículas activas: no puede tener menos plazas.');
        }
    }));

    return cursos.buscarPorId(idCurso);
}

// con matrículas (aunque estén canceladas) no se borra: se desactiva
const MENSAJE_CON_MATRICULAS = 'Este curso tiene matrículas (aunque estén canceladas) y no se puede borrar. Puedes desactivarlo.';

async function borrar(idTexto) {
    const curso = await ver(idTexto);
    if (curso.matriculas_total > 0) {
        throw errorHttp(409, MENSAJE_CON_MATRICULAS);
    }

    try {
        if (await cursos.borrar(curso.id_curso) === 0) {
            throw errorHttp(404, 'No existe ese curso.');
        }
    } catch (error) {
        // error 1451: se han matriculado justo antes de borrar
        if (error.errno === 1451) {
            throw errorHttp(409, MENSAJE_CON_MATRICULAS);
        }
        throw error;
    }
}

module.exports = { listar, ver, crear, editar, borrar, validarCurso };
