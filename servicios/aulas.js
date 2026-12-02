// Aulas: validación de lo que llega y reglas de negocio. Todo se comprueba aquí aunque el
// formulario de admin-aulas.js ya lo haya mirado, porque a la API se le puede llamar sin pasar por él.

const aulas = require('../datos/aulas');
const { errorHttp } = require('../middlewares/errores');

const ESTADOS = ['activa', 'inactiva'];
const LIMITES = { nombre: 50, edificio: 50, planta: 20, equipamiento: 500 };
// La tabla solo pide que sea mayor que 0; el tope es para que no se cuele un 999999 por error
const CAPACIDAD_MAXIMA = 1000;

// Cada aula tiene su lista de cursos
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

// El :id de la dirección. Si no es un número, esa aula no existe.
function leerIdAula(texto) {
    if (!/^\d{1,10}$/.test(texto) || Number(texto) === 0) {
        throw errorHttp(404, 'No existe esa aula.');
    }
    return Number(texto);
}

// Texto recortado. Un número también vale (una planta 2 en un JSON importado) y no mandar
// el campo cuenta como vacío. Un objeto, una lista o un true no son texto: null.
function leerTexto(valor) {
    if (valor === undefined || valor === null) return '';
    if (typeof valor === 'string') return valor.trim();
    if (typeof valor === 'number' && Number.isFinite(valor)) return String(valor);
    return null;
}

// Obligatorio: no vacío y sin pasar del límite
function textoObligatorio(texto, limite) {
    return texto !== null && texto !== '' && texto.length <= limite;
}

// Opcional: vacío o sin pasar del límite
function textoOpcional(texto, limite) {
    return texto !== null && texto.length <= limite;
}

// Comprueba el formato de cada campo y devuelve el aula limpia. Si algo está mal, 400.
// No depende de la petición: la puede usar también la importación desde JSON.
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

    // Vacíos se guardan como NULL (la tabla lo permite)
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

// Si dos cambios a la vez se bloquean el uno al otro (por ejemplo, editar un aula mientras otro
// administrador mueve uno de sus cursos a otra), MariaDB deshace uno (error 1213) y aquí se avisa.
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

// El aula con sus cursos
async function ver(idTexto) {
    const idAula = leerIdAula(idTexto);
    const aula = await aulas.buscarPorId(idAula);
    if (!aula) {
        throw errorHttp(404, 'No existe esa aula.');
    }
    return { ...aula, cursos: await aulas.listarCursosDeAula(idAula) };
}

// idImportado solo se pasa al importar un JSON, para que el aula conserve su número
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
        // Regla 10 del SQL del profe: ningún curso puede tener más plazas que su aula.
        // Cuentan también los inactivos, porque se pueden volver a activar.
        const mayor = cursosDelAula[0];
        if (mayor && aula.capacidad < mayor.plazas) {
            throw errorHttp(409, 'El curso "' + mayor.nombre + '" de esta aula tiene ' + mayor.plazas +
                ' plazas: la capacidad no puede ser menor.');
        }
    }));

    return ver(String(idAula));
}

// Un aula con cursos no se borra (la base no lo deja): se desactiva en su lugar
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
        // Alguien ha creado un curso en ella justo entre la comprobación y el borrado: lo para la clave ajena
        if (error.errno === 1451) {
            throw errorHttp(409, MENSAJE_CON_CURSOS);
        }
        throw error;
    }
}

module.exports = { listarConCursos, validarAula, ver, crear, editar, borrar };
