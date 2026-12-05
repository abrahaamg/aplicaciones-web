// Validación y reglas de las aulas. Se comprueba todo aquí aunque el formulario ya lo haga, porque a la API se puede llamar a mano

const aulas = require('../datos/aulas');
const { errorHttp } = require('../middlewares/errores');

const ESTADOS = ['activa', 'inactiva'];
const LIMITES = { nombre: 50, edificio: 50, planta: 20, equipamiento: 500 };
// tope inventado para que no se cuele un 999999
const CAPACIDAD_MAXIMA = 1000;

async function listarConCursos() {
    const [listaAulas, cursos] = await Promise.all([
        aulas.listar(),
        aulas.listarCursosDeAulas()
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

// Acepta también números (una planta 2 en un JSON)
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

    // los vacíos van como NULL
    return {
        nombre,
        edificio,
        planta: planta || null,
        capacidad: datos.capacidad,
        equipamiento: equipamiento || null,
        estado: datos.estado
    };
}

async function comprobarNombre(aula, idAula = 0, conexion = undefined) {
    if (await aulas.existeNombre(aula.nombre, idAula, conexion)) {
        throw errorHttp(409, 'Ya existe un aula con el nombre "' + aula.nombre + '".');
    }
}

// error 1213: dos cambios a la vez se bloquean y MariaDB deshace uno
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
    const aula = await aulas.buscarPorId(idAula);
    if (!aula) {
        throw errorHttp(404, 'No existe esa aula.');
    }
    return { ...aula, cursos: await aulas.listarCursosDeAula(idAula) };
}

// idImportado: solo al importar un JSON, para conservar el id
async function crear(datos, idImportado = null) {
    const aula = { ...validarAula(datos), id_aula: idImportado };
    const idAula = await avisarSiChocan(aulas.crear(aula, (conexion) => comprobarNombre(aula, 0, conexion)));
    return ver(String(idAula));
}

async function editar(idTexto, datos) {
    const idAula = leerIdAula(idTexto);
    const aula = validarAula(datos);

    await avisarSiChocan(aulas.actualizar(idAula, aula, async (conexion, actual, cursosDelAula) => {
        if (!actual) {
            throw errorHttp(404, 'No existe esa aula.');
        }
        await comprobarNombre(aula, idAula, conexion);
        // Regla 10 del SQL del profe: ningún curso con más plazas que su aula (cuentan también los inactivos)
        const mayor = cursosDelAula[0];
        if (mayor && aula.capacidad < mayor.plazas) {
            throw errorHttp(409, 'El curso "' + mayor.nombre + '" de esta aula tiene ' + mayor.plazas +
                ' plazas: la capacidad no puede ser menor.');
        }
    }));

    return ver(String(idAula));
}

// con cursos no se puede borrar (la base no deja): se desactiva
const MENSAJE_CON_CURSOS = 'Esta aula tiene cursos (aunque estén inactivos) y no se puede borrar. Puedes desactivarla.';

async function borrar(idTexto) {
    const aula = await ver(idTexto);
    if (aula.cursos.length > 0) {
        throw errorHttp(409, MENSAJE_CON_CURSOS);
    }

    try {
        if (await aulas.borrar(aula.id_aula) === 0) {
            throw errorHttp(404, 'No existe esa aula.');
        }
    } catch (error) {
        // error 1451: le han puesto un curso justo antes de borrar
        if (error.errno === 1451) {
            throw errorHttp(409, MENSAJE_CON_CURSOS);
        }
        throw error;
    }
}

module.exports = { listarConCursos, validarAula, ver, crear, editar, borrar };
