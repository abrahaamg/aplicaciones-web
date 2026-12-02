// Importar docentes, aulas y cursos desde ficheros JSON (una lista por tipo, con las columnas de
// la tabla e id incluido, como db/json/*.json).
// Cada registro va por su cuenta: si uno está mal se descarta y se apunta el motivo, y se sigue
// con el siguiente. Si su id ya existe se actualiza y si no, se crea con ese id, así importar
// dos veces el mismo fichero no duplica nada.
// Se reutilizan las mismas validaciones y reglas que los formularios de Administración.

const servicioDocentes = require('./docentes');
const servicioAulas = require('./aulas');
const servicioCursos = require('./cursos');
const docentes = require('../datos/docentes');
const aulas = require('../datos/aulas');
const cursos = require('../datos/cursos');
const { errorHttp } = require('../middlewares/errores');

const MAXIMO_REGISTROS = 1000;
const ID_MAXIMO = 4294967295; // INT UNSIGNED

// En este orden: los cursos necesitan que sus docentes y aulas ya estén
const TIPOS = [
    {
        clave: 'docentes',
        campoId: 'id_docente',
        validar: servicioDocentes.validarDocente,
        buscar: docentes.buscarPorId,
        crear: (registro, id) => servicioDocentes.crear(registro, id),
        editar: (registro, id) => servicioDocentes.editar(id, registro)
    },
    {
        clave: 'aulas',
        campoId: 'id_aula',
        validar: servicioAulas.validarAula,
        buscar: aulas.buscarPorId,
        crear: (registro, id) => servicioAulas.crear(registro, id),
        editar: (registro, id) => servicioAulas.editar(String(id), registro)
    },
    {
        clave: 'cursos',
        campoId: 'id_curso',
        validar: servicioCursos.validarCurso,
        buscar: cursos.buscarPorId,
        crear: (registro, id) => servicioCursos.crear(registro, id),
        editar: (registro, id) => servicioCursos.editar(String(id), registro)
    }
];

// MariaDB devuelve activo como 1/0 y el JSON lo trae como true/false
function mismoValor(a, b) {
    const normalizar = (valor) => (typeof valor === 'boolean' ? Number(valor) : valor);
    return normalizar(a) === normalizar(b);
}

// true si el registro limpio ya está guardado tal cual
function sinCambios(limpio, guardado) {
    return Object.keys(limpio).every((campo) => mismoValor(limpio[campo], guardado[campo]));
}

function leerId(valor) {
    return Number.isInteger(valor) && valor > 0 && valor <= ID_MAXIMO ? valor : null;
}

// Mensaje para el resumen. Los errores sin código (un fallo de la base) no se enseñan tal cual.
function mensajeDeError(error) {
    if (error.estado) {
        return error.message;
    }
    // Otra importación a la vez ha creado ese mismo id justo antes
    if (error.errno === 1062) {
        return 'Ya existe un registro con ese id. Vuelve a importar para actualizarlo.';
    }
    console.error(error);
    return 'No se ha podido guardar por un error del servidor.';
}

// Importa un registro. Devuelve 'insertado', 'actualizado' o 'sinCambios', o lanza el motivo.
async function importarRegistro(tipo, registro) {
    const id = registro !== null && typeof registro === 'object' ? leerId(registro[tipo.campoId]) : null;
    if (id === null) {
        throw errorHttp(400, 'Falta ' + tipo.campoId + ' o no es un número entero mayor que 0.');
    }

    const limpio = tipo.validar(registro);
    const guardado = await tipo.buscar(id);

    if (!guardado) {
        await tipo.crear(registro, id);
        return 'insertado';
    }
    if (sinCambios(limpio, guardado)) {
        return 'sinCambios';
    }
    await tipo.editar(registro, id);
    return 'actualizado';
}

// datos: { docentes: [...], aulas: [...], cursos: [...] }; cualquiera puede faltar.
// Devuelve { resumen: { docentes: { insertados, actualizados, sinCambios, descartados } o null, ... },
//            errores: [{ tipo, posicion, id, mensaje }] }
async function importar(datos) {
    if (datos === null || typeof datos !== 'object' || Array.isArray(datos)) {
        throw errorHttp(400, 'Revisa los datos a importar.');
    }

    const tiposConDatos = TIPOS.filter((tipo) => datos[tipo.clave] !== undefined);
    if (tiposConDatos.length === 0) {
        throw errorHttp(400, 'Elige al menos un fichero de docentes, aulas o cursos.');
    }
    // Lo que no es una lista no se puede recorrer: se avisa antes de importar nada
    for (const tipo of tiposConDatos) {
        if (!Array.isArray(datos[tipo.clave])) {
            throw errorHttp(400, 'El fichero de ' + tipo.clave + ' tiene que ser una lista: [ {...}, {...} ].');
        }
        if (datos[tipo.clave].length > MAXIMO_REGISTROS) {
            throw errorHttp(400, 'El fichero de ' + tipo.clave + ' tiene más de ' + MAXIMO_REGISTROS + ' registros.');
        }
    }

    const resumen = { docentes: null, aulas: null, cursos: null };
    const errores = [];

    // De uno en uno y en orden (no a la vez): un curso puede necesitar el docente de la línea anterior
    for (const tipo of tiposConDatos) {
        const cuenta = { insertados: 0, actualizados: 0, sinCambios: 0, descartados: 0 };
        const registros = datos[tipo.clave];

        for (let i = 0; i < registros.length; i++) {
            try {
                const resultado = await importarRegistro(tipo, registros[i]);
                if (resultado === 'insertado') cuenta.insertados++;
                else if (resultado === 'actualizado') cuenta.actualizados++;
                else cuenta.sinCambios++;
            } catch (error) {
                cuenta.descartados++;
                const registro = registros[i];
                errores.push({
                    tipo: tipo.clave,
                    posicion: i + 1,
                    id: registro !== null && typeof registro === 'object' ? registro[tipo.campoId] ?? null : null,
                    mensaje: mensajeDeError(error)
                });
            }
        }

        resumen[tipo.clave] = cuenta;
    }

    return { resumen, errores };
}

module.exports = { importar };
