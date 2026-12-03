// Docentes: consulta, y la validación y reglas para crearlos o cambiarlos (de momento las usa la
// importación desde JSON). Todo se comprueba aquí aunque venga de un fichero o de un formulario.

const fs = require('fs');
const path = require('path');
const docentes = require('../datos/docentes');
const { errorHttp } = require('../middlewares/errores');

const LIMITES = { nombre: 100, email: 150, especialidad: 100, telefono: 20 };
const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FORMATO_TELEFONO = /^[\d\s+()-]+$/;

// La foto es una ruta (regla 8 del SQL del profe), pero solo de un fichero que ya esté en public/img/docentes
const CARPETA_FOTOS = path.join(__dirname, '..', 'public', 'img', 'docentes');
const FORMATO_FOTO = /^img\/docentes\/([\w-]+\.(?:png|jpe?g|webp))$/;

// Cada docente con su lista de cursos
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

// Se compara con la lista de ficheros y no con existsSync: en Windows existsSync no distingue mayúsculas
function fotoValida(foto) {
    const partes = FORMATO_FOTO.exec(foto);
    return partes !== null && fs.readdirSync(CARPETA_FOTOS).includes(partes[1]);
}

// activo puede llegar como true/false o como 1/0 (así lo guarda MariaDB)
function leerActivo(valor) {
    if (valor === true || valor === 1) return true;
    if (valor === false || valor === 0) return false;
    return null;
}

// Comprueba el formato de cada campo y devuelve el docente limpio. Si algo está mal, 400.
function validarDocente(datos) {
    if (datos === null || typeof datos !== 'object' || Array.isArray(datos)) {
        throw errorHttp(400, 'Revisa los datos del docente.');
    }

    const docente = {
        nombre: textoLimpio(datos.nombre),
        email: textoLimpio(datos.email).toLowerCase(),
        especialidad: textoLimpio(datos.especialidad),
        // Vacíos se guardan como NULL (la tabla lo permite)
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

// El correo es UNIQUE: se mira antes para dar un mensaje claro, y si aun así choca (dos a la vez)
// lo para la base con el error 1062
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

// idImportado solo se pasa al importar un JSON, para que el docente conserve su número
async function crear(datos, idImportado = null) {
    const docente = { ...validarDocente(datos), id_docente: idImportado };
    const id = await guardarSinRepetirEmail(docente, 0, () => docentes.crear(docente));
    return docentes.buscarPorId(id);
}

async function editar(idDocente, datos) {
    const docente = validarDocente(datos);
    if (!(await docentes.buscarPorId(idDocente))) {
        throw errorHttp(404, 'No existe ese docente.');
    }
    await guardarSinRepetirEmail(docente, idDocente, () => docentes.actualizar(idDocente, docente));
    return docentes.buscarPorId(idDocente);
}

module.exports = { listarConCursos, validarDocente, crear, editar };
