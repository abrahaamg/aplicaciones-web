// Importar datos: lee en el navegador los ficheros JSON elegidos, comprueba que son listas y los
// manda juntos a POST /api/importar. El servidor valida cada registro y contesta con un resumen.

const TIPOS_IMPORTAR = [
    { clave: 'docentes', titulo: 'Docentes' },
    { clave: 'aulas', titulo: 'Aulas' },
    { clave: 'cursos', titulo: 'Cursos' }
];
// El servidor no acepta peticiones de más de 100 KB: se deja un margen
const TAMANO_MAXIMO = 90 * 1024;

const formImportar = document.getElementById('formulario-importar');
const botonImportar = formImportar.querySelector('button[type="submit"]');
const resultadoImportar = document.getElementById('resultado-importar');

function marcarFichero(campo, mensaje) {
    campo.classList.toggle('is-invalid', mensaje !== '');
    document.getElementById('error-' + campo.id).textContent = mensaje;
}

// Lee un fichero y devuelve la lista que contiene. Si no vale, lanza un error con el motivo.
async function leerLista(fichero) {
    let datos;
    try {
        datos = JSON.parse(await fichero.text());
    } catch {
        throw new Error('El fichero no es un JSON válido.');
    }
    if (!Array.isArray(datos)) {
        throw new Error('El fichero tiene que ser una lista: [ {...}, {...} ].');
    }
    return datos;
}

// Lee los ficheros elegidos. Devuelve { docentes: [...], ... } o null si alguno está mal (y lo marca).
async function leerFicheros() {
    const datos = {};
    let correcto = true;
    let tamano = 0;

    for (const tipo of TIPOS_IMPORTAR) {
        const campo = document.getElementById('fichero-' + tipo.clave);
        marcarFichero(campo, '');
        const fichero = campo.files[0];
        if (!fichero) continue;

        tamano += fichero.size;
        try {
            datos[tipo.clave] = await leerLista(fichero);
        } catch (error) {
            marcarFichero(campo, error.message);
            correcto = false;
        }
    }

    if (!correcto) return null;
    if (Object.keys(datos).length === 0) {
        marcarFichero(document.getElementById('fichero-docentes'), 'Elige al menos un fichero.');
        return null;
    }
    if (tamano > TAMANO_MAXIMO) {
        mostrarAlerta('Los ficheros ocupan demasiado (máximo 90 KB entre todos). Pártelos e impórtalos por separado.');
        return null;
    }
    return datos;
}

function crearCelda(etiqueta, texto) {
    const celda = document.createElement(etiqueta);
    celda.textContent = texto;
    return celda;
}

// Tabla con lo que ha pasado con cada tipo y, debajo, la lista de registros descartados y por qué
function pintarResumen({ resumen, errores }) {
    const titulo = document.createElement('h2');
    titulo.textContent = 'Resultado de la importación';

    const tabla = document.createElement('table');
    tabla.className = 'table table-sm table-striped align-middle';
    const cabecera = document.createElement('tr');
    ['Tipo', 'Insertados', 'Actualizados', 'Sin cambios', 'Descartados'].forEach(function (texto) {
        const celda = crearCelda('th', texto);
        celda.scope = 'col';
        cabecera.append(celda);
    });
    tabla.createTHead().append(cabecera);

    const cuerpo = tabla.createTBody();
    TIPOS_IMPORTAR.forEach(function (tipo) {
        const cuenta = resumen[tipo.clave];
        const fila = document.createElement('tr');
        const nombre = crearCelda('th', tipo.titulo);
        nombre.scope = 'row';
        fila.append(nombre);
        if (cuenta) {
            [cuenta.insertados, cuenta.actualizados, cuenta.sinCambios, cuenta.descartados].forEach(function (numero) {
                fila.append(crearCelda('td', numero));
            });
        } else {
            const vacia = crearCelda('td', 'Sin fichero');
            vacia.colSpan = 4;
            vacia.className = 'text-muted';
            fila.append(vacia);
        }
        cuerpo.append(fila);
    });

    const envoltorio = document.createElement('div');
    envoltorio.className = 'table-responsive';
    envoltorio.append(tabla);
    resultadoImportar.replaceChildren(titulo, envoltorio);

    if (errores.length > 0) {
        const tituloErrores = document.createElement('h3');
        tituloErrores.className = 'h5';
        tituloErrores.textContent = 'Registros descartados';
        const lista = document.createElement('ul');
        errores.forEach(function (error) {
            const tipo = TIPOS_IMPORTAR.find((t) => t.clave === error.tipo).titulo;
            const id = error.id === null ? 'sin id' : 'id ' + error.id;
            lista.append(crearCelda('li', tipo + ', registro ' + error.posicion + ' (' + id + '): ' + error.mensaje));
        });
        resultadoImportar.append(tituloErrores, lista);
    }

    titulo.tabIndex = -1;
    titulo.focus();
}

formImportar.addEventListener('submit', async function (event) {
    event.preventDefault();
    // Desactivado desde ya: un doble clic no importa dos veces
    botonImportar.disabled = true;

    try {
        const datos = await leerFicheros();
        if (!datos) {
            const conError = formImportar.querySelector('.is-invalid');
            if (conError) conError.focus();
            return;
        }

        const partes = TIPOS_IMPORTAR
            .filter((tipo) => datos[tipo.clave])
            .map((tipo) => datos[tipo.clave].length + ' ' + tipo.clave);
        const aceptado = await confirmar({
            titulo: 'Importar datos',
            mensaje: 'Se van a importar ' + partes.join(', ') + '. Lo que ya exista con el mismo id se actualizará.',
            textoBoton: 'Importar'
        });
        if (!aceptado) return;

        pintarResumen(await pedirApi('/api/importar', { metodo: 'POST', datos }));
        mostrarAlerta('Importación terminada.', 'success');
    } catch {
        // pedirApi ya ha enseñado el error
    } finally {
        botonImportar.disabled = false;
    }
});
