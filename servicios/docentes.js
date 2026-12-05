// Validación y reglas de los docentes (también las usa la importación de JSON)

const fs = require('fs');
const path = require('path');
const docentes = require('../datos/docentes');
const { errorHttp } = require('../middlewares/errores');

const LIMITES = { nombre: 100, email: 150, especialidad: 100, telefono: 20 };
const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FORMATO_TELEFONO = /^[\d\s+()-]+$/;

// Regla 8 del SQL del profe: la foto es una ruta y solo de un fichero que ya exista en public/img/docentes
const CARPETA_FOTOS = path.join(__dirname, '..', 'public', 'img', 'docentes');
const FORMATO_FOTO = /^img\/docentes\/([\w-]+\.(?:png|jpe?g|webp))$/;

async function listarConCursos() {
    const [listaDocentes, cursos] = await Promise.all([
        docentes.listar(),
        docentes.listarCursosDeDocentes()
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

// Se compara con la lista de ficheros porque existsSync en Windows no distingue mayúsculas
function fotoValida(foto) {
    const partes = FORMATO_FOTO.exec(foto);
    return partes !== null && fs.readdirSync(CARPETA_FOTOS).includes(partes[1]);
}

// activo llega como true/false o como 1/0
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
        // los vacíos van como NULL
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

// El correo es UNIQUE: se mira antes para dar un mensaje claro y, si aun así chocan dos a la vez, lo para la base (error 1062)
async function guardarSinRepetirEmail(docente, idDocente, guardar) {
    if (await docentes.existeEmail(docente.email, idDocente)) {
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

// idImportado: solo al importar un JSON
async function crear(datos, idImportado = null) {
    const docente = { ...validarDocente(datos), id_docente: idImportado };
    const id = await guardarSinRepetirEmail(docente, 0, () => docentes.crear(docente));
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
    const docente = await docentes.buscarPorId(idDocente);
    if (!docente) {
        throw errorHttp(404, 'No existe ese docente.');
    }
    return {
        ...docente,
        activo: Boolean(docente.activo),
        cursos: await docentes.listarCursosDeDocente(idDocente)
    };
}

async function editar(idTexto, datos) {
    const idDocente = leerIdDocente(idTexto);
    const docente = validarDocente(datos);
    if (!(await docentes.buscarPorId(idDocente))) {
        throw errorHttp(404, 'No existe ese docente.');
    }
    await guardarSinRepetirEmail(docente, idDocente, () => docentes.actualizar(idDocente, docente));
    return ver(String(idDocente));
}

// con cursos no se puede borrar (la base no deja): se desactiva
const MENSAJE_CON_CURSOS = 'Este docente tiene cursos (aunque estén inactivos) y no se puede borrar. Puedes desactivarlo.';

async function borrar(idTexto) {
    const docente = await ver(idTexto);
    if (docente.cursos.length > 0) {
        throw errorHttp(409, MENSAJE_CON_CURSOS);
    }

    try {
        if (await docentes.borrar(docente.id_docente) === 0) {
            throw errorHttp(404, 'No existe ese docente.');
        }
    } catch (error) {
        // error 1451: le han puesto un curso justo antes de borrar
        if (error.errno === 1451) {
            throw errorHttp(409, MENSAJE_CON_CURSOS);
        }
        throw error;
    }
}

function listarFotos() {
    return fs.readdirSync(CARPETA_FOTOS)
        .filter(fichero => /\.(?:png|jpe?g|webp)$/i.test(fichero))
        .sort()
        .map(fichero => 'img/docentes/' + fichero);
}

module.exports = { listarConCursos, validarDocente, ver, crear, editar, borrar, listarFotos };
