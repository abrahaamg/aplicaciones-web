// Cursos: validación de lo que llega y reglas de negocio. Todo se comprueba aquí aunque el
// formulario de admin.js ya lo haya mirado, porque a la API se le puede llamar sin pasar por él.

const fs = require('fs');
const path = require('path');
const cursos = require('../datos/cursos');
const docentes = require('../datos/docentes');
const aulas = require('../datos/aulas');
const { errorHttp } = require('../middlewares/errores');

const ESTADOS = ['activo', 'inactivo'];
const LIMITES = { nombre: 100, descripcion: 500, horario: 100 };

// La imagen es una ruta (regla 8 del SQL del profe), pero no la que quiera el navegador:
// solo un fichero que ya esté en public/img/cursos.
const CARPETA_IMAGENES = path.join(__dirname, '..', 'public', 'img', 'cursos');
const FORMATO_IMAGEN = /^img\/cursos\/([\w-]+\.(?:png|jpe?g|webp))$/;

// Fecha de hoy del servidor como '2026-12-01'
function fechaDeHoy() {
    const hoy = new Date();
    return hoy.getFullYear() + '-' +
        String(hoy.getMonth() + 1).padStart(2, '0') + '-' +
        String(hoy.getDate()).padStart(2, '0');
}

// '2026-02-30' tiene buena pinta pero no existe: se comprueba que el día sea de verdad
function esFecha(texto) {
    if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
    const fecha = new Date(texto + 'T00:00:00Z');
    return !Number.isNaN(fecha.getTime()) && fecha.toISOString().startsWith(texto);
}

// Un id que llega en el cuerpo: número entero mayor que 0 (también vale '3')
function leerId(valor) {
    if (typeof valor !== 'number' && typeof valor !== 'string') return null;
    const numero = Number(valor);
    return Number.isInteger(numero) && numero > 0 ? numero : null;
}

// El :id de la dirección. Si no es un número, ese curso no existe.
function leerIdCurso(texto) {
    if (!/^\d{1,10}$/.test(texto) || Number(texto) === 0) {
        throw errorHttp(404, 'No existe ese curso.');
    }
    return Number(texto);
}

function textoLimpio(valor) {
    return typeof valor === 'string' ? valor.trim() : '';
}

// Se compara con la lista de ficheros y no con existsSync: en Windows existsSync no distingue
// mayúsculas, y 'Curso01.png' pasaría aunque en Linux esa imagen no se encuentre.
function imagenValida(imagen) {
    const partes = FORMATO_IMAGEN.exec(imagen);
    return partes !== null && fs.readdirSync(CARPETA_IMAGENES).includes(partes[1]);
}

// Comprueba el formato de cada campo y devuelve el curso limpio. Si algo está mal, 400.
function validarCurso(datos) {
    if (datos === null || typeof datos !== 'object' || Array.isArray(datos)) {
        throw errorHttp(400, 'Revisa los datos del curso.');
    }

    const curso = {
        nombre: textoLimpio(datos.nombre),
        // Vacíos se guardan como NULL (la tabla lo permite); si son obligatorios lo mira comprobarReglas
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

// Reglas que necesitan mirar la base. "actual" es el curso tal y como está guardado (null al crear):
// lo que no cambia al editar no se vuelve a exigir (un docente que se dio de baja después,
// una fecha de inicio que ya ha pasado...).
// conexion es la de la transacción de datos/cursos.js (al crear y al editar).
async function comprobarReglas(curso, actual, idCurso, conexion) {
    const cambia = (campo) => actual === null || actual[campo] !== curso[campo];

    if (cambia('fecha_inicio') && curso.fecha_inicio < fechaDeHoy()) {
        throw errorHttp(400, 'La fecha de inicio no puede ser anterior a hoy.');
    }
    // Obligatorios, salvo en un curso que ya los tenía vacíos (la tabla deja NULL) y no se tocan
    if (curso.descripcion === null && cambia('descripcion')) {
        throw errorHttp(400, 'La descripción es obligatoria.');
    }
    if (curso.horario === null && cambia('horario')) {
        throw errorHttp(400, 'El horario es obligatorio.');
    }

    const docente = await docentes.buscarPorId(curso.id_docente, conexion);
    // Con el aula bloqueada (conexion es siempre la de una transacción) nadie le baja la capacidad
    // ni la borra hasta que se guarde el curso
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
    // Regla 10 del SQL del profe: no se ofrecen más plazas de las que caben en el aula.
    // Solo si cambian el aula o las plazas: si luego bajan la capacidad del aula, el curso
    // tiene que poder editarse o desactivarse igual.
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

// Errores de MariaDB que pueden salir si otro administrador cambia algo justo a la vez
async function avisarSiChocan(promesa) {
    try {
        return await promesa;
    } catch (error) {
        // 1452: el docente o el aula se han borrado entre la comprobación y el guardado
        if (error.errno === 1452) {
            throw errorHttp(409, 'El docente o el aula elegidos ya no existen. Recarga la página.');
        }
        // 1213: dos cambios a la vez se bloqueaban el uno al otro y MariaDB ha deshecho este
        if (error.errno === 1213) {
            throw errorHttp(409, 'Otro administrador estaba cambiando lo mismo a la vez. Inténtalo de nuevo.');
        }
        throw error;
    }
}

// idImportado solo se pasa al importar un JSON, para que el curso conserve su número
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

// Un curso con matrículas no se borra, aunque estén todas canceladas (la base no lo deja):
// se desactiva en su lugar.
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
        // Alguien se ha matriculado justo entre la comprobación y el borrado: lo para la clave ajena
        if (error.errno === 1451) {
            throw errorHttp(409, MENSAJE_CON_MATRICULAS);
        }
        throw error;
    }
}

module.exports = { listar, ver, crear, editar, borrar, validarCurso };
