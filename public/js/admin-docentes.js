const formulario = document.getElementById('formulario-docente');
const listaDocentes = document.getElementById('lista-docentes');
const panelFormulario = document.getElementById('formulario-desplegable');
const tituloFormulario = document.getElementById('titulo-formulario');
const botonGuardar = document.getElementById('boton-guardar');

const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FORMATO_TELEFONO = /^[\d\s+()-]+$/;

const campos = {
    nombre: document.getElementById('nombre'),
    email: document.getElementById('email'),
    especialidad: document.getElementById('especialidad'),
    telefono: document.getElementById('telefono'),
    foto: document.getElementById('foto'),
    activo: document.getElementById('activo')
};

const accesoPermitido = esAdmin();
if (!accesoPermitido) {
    if (leerSesion() === null) {
        irAlLogin();
    } else {
        location.replace('index.html');
    }
}

let docentes = [];
let editando = null;
const desplegable = bootstrap.Collapse.getOrCreateInstance(panelFormulario, { toggle: false });

function validarFormulario() {
    const valor = function (clave) { return campos[clave].value.trim(); };
    const repetido = docentes.some(function (docente) {
        return (editando === null || docente.id_docente !== editando.id_docente)
            && docente.email.toLowerCase() === valor('email').toLowerCase();
    });

    const valido = {
        nombre: /\p{L}/u.test(valor('nombre')) && valor('nombre').length <= 100,
        email: FORMATO_EMAIL.test(valor('email')) && valor('email').length <= 150 && !repetido,
        especialidad: valor('especialidad') !== '' && valor('especialidad').length <= 100,
        telefono: valor('telefono') === ''
            || (FORMATO_TELEFONO.test(valor('telefono')) && valor('telefono').length <= 20),
        foto: Array.from(campos.foto.options).some(function (opcion) { return opcion.value === campos.foto.value; }),
        activo: ['true', 'false'].includes(campos.activo.value)
    };

    Object.keys(valido).forEach(function (clave) {
        campos[clave].classList.toggle('is-invalid', !valido[clave]);
    });
    campos.email.nextElementSibling.textContent = repetido
        ? 'Ya hay otro docente con ese correo.'
        : 'Introduce un correo válido.';

    const primero = Object.keys(valido).find(function (clave) { return !valido[clave]; });
    if (primero) campos[primero].focus();
    return primero === undefined;
}

function datosParaApi() {
    return {
        nombre: campos.nombre.value.trim(),
        email: campos.email.value.trim(),
        especialidad: campos.especialidad.value.trim(),
        telefono: campos.telefono.value.trim(),
        foto: campos.foto.value,
        activo: campos.activo.value === 'true'
    };
}

function prepararFormulario(docente) {
    editando = docente;
    formulario.reset();
    Object.values(campos).forEach(function (campo) { campo.classList.remove('is-invalid'); });
    if (docente) {
        campos.nombre.value = docente.nombre;
        campos.email.value = docente.email;
        campos.especialidad.value = docente.especialidad;
        campos.telefono.value = docente.telefono || '';
        campos.foto.value = docente.foto || '';
        campos.activo.value = String(docente.activo);
    }
    tituloFormulario.textContent = docente ? 'Editar ' + docente.nombre : 'Añadir docente';
    botonGuardar.textContent = docente ? 'Guardar cambios' : 'Añadir docente';
}

function abrirFormulario(docente) {
    prepararFormulario(docente);
    desplegable.show();
    panelFormulario.scrollIntoView({ block: 'start' });
    tituloFormulario.focus();
}

function cerrarFormulario() {
    prepararFormulario(null);
    desplegable.hide();
}

function crearBoton(texto, clase, accion) {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = clase;
    boton.textContent = texto;
    boton.addEventListener('click', accion);
    return boton;
}

function crearTarjeta(docente) {
    const columna = document.createElement('div');
    columna.className = 'col-md-6 col-lg-4';

    const tarjeta = document.createElement('div');
    tarjeta.className = 'card h-100' + (docente.activo ? '' : ' tarjeta-inactiva');
    const cuerpo = document.createElement('div');
    cuerpo.className = 'card-body';

    const cabecera = document.createElement('div');
    cabecera.className = 'd-flex align-items-center gap-3 mb-2';
    if (docente.foto) {
        const foto = document.createElement('img');
        foto.src = docente.foto;
        foto.alt = 'Foto de ' + docente.nombre;
        foto.width = 56;
        foto.height = 56;
        foto.className = 'rounded-circle foto-docente';
        cabecera.appendChild(foto);
    }
    const titulo = document.createElement('h3');
    titulo.className = 'card-title h5 mb-0';
    titulo.textContent = docente.nombre;
    cabecera.appendChild(titulo);
    cuerpo.appendChild(cabecera);

    if (!docente.activo) {
        const insignia = document.createElement('span');
        insignia.className = 'badge bg-secondary mb-2';
        insignia.textContent = 'De baja';
        cuerpo.appendChild(insignia);
    }

    [
        ['Correo', docente.email],
        ['Especialidad', docente.especialidad],
        ['Teléfono', docente.telefono || 'Sin datos'],
        ['Cursos', docente.cursos.length === 0 ? 'Ninguno' : docente.cursos.map(function (c) { return c.nombre; }).join(', ')]
    ].forEach(function ([etiqueta, valor]) {
        const parrafo = document.createElement('p');
        parrafo.className = 'card-text';
        const negrita = document.createElement('strong');
        negrita.textContent = etiqueta + ': ';
        parrafo.append(negrita, valor);
        cuerpo.appendChild(parrafo);
    });

    cuerpo.appendChild(crearBoton('Editar', 'btn btn-primary', function () { abrirFormulario(docente); }));

    // Lo dado de baja no lleva el botón: ya está de baja (se recupera editando su estado)
    if (docente.activo) {
        const botonBaja = crearBoton('Dar de baja', 'btn btn-outline-danger ms-2', function () {
            darDeBajaDocente(docente, botonBaja);
        });
        botonBaja.setAttribute('aria-label', 'Dar de baja ' + docente.nombre);
        cuerpo.appendChild(botonBaja);
    }

    tarjeta.appendChild(cuerpo);
    columna.appendChild(tarjeta);
    return columna;
}

function mostrarDocentes() {
    if (docentes.length === 0) {
        const aviso = document.createElement('p');
        aviso.className = 'alert alert-info';
        aviso.textContent = 'Todavía no hay docentes. Añade el primero con el botón de arriba.';
        listaDocentes.replaceChildren(aviso);
        return;
    }
    listaDocentes.replaceChildren(...docentes.map(crearTarjeta));
}

async function recargarDocentes() {
    try {
        docentes = await pedirApi('/api/docentes');
    } catch {
        return;
    }
    mostrarDocentes();
}

async function guardar(event) {
    event.preventDefault();
    if (!validarFormulario()) return;

    botonGuardar.disabled = true;
    const datos = datosParaApi();
    const original = editando;

    const seguro = await confirmar(original
        ? { titulo: 'Guardar cambios', mensaje: '¿Guardar los cambios del docente "' + original.nombre + '"?', textoBoton: 'Guardar', tipo: 'success' }
        : { titulo: 'Añadir docente', mensaje: '¿Añadir al docente "' + datos.nombre + '"?', textoBoton: 'Añadir' });
    if (!seguro) {
        botonGuardar.disabled = false;
        return;
    }

    try {
        if (original) {
            await pedirApi('/api/docentes/' + original.id_docente, { metodo: 'PUT', datos });
        } else {
            await pedirApi('/api/docentes', { metodo: 'POST', datos });
        }
    } catch {
        botonGuardar.disabled = false;
        return;
    }
    botonGuardar.disabled = false;

    mostrarAlerta(original ? 'Docente actualizado correctamente.' : 'Docente añadido correctamente.', 'success');
    cerrarFormulario();
    await recargarDocentes();
}

// Baja lógica: el docente no se borra de la base, se queda como "De baja" y se puede recuperar.
// Si imparte algún curso activo no se puede (el servidor también lo comprueba).
async function darDeBajaDocente(docente, boton) {
    const activos = docente.cursos.filter(function (c) { return c.estado === 'activo'; }).length;
    if (activos > 0) {
        mostrarAlerta(docente.nombre + ' imparte ' + activos +
            ' cursos activos: no se puede dar de baja hasta darlos de baja o cambiarles el docente.', 'warning');
        return;
    }

    const seguro = await confirmar({
        titulo: 'Dar de baja al docente',
        mensaje: '¿Dar de baja a "' + docente.nombre + '"? No se podrá elegir para cursos nuevos, pero no se borra: ' +
            'se queda guardado y se puede recuperar.',
        textoBoton: 'Dar de baja',
        tipo: 'danger'
    });
    if (!seguro) return;

    boton.disabled = true;
    try {
        await pedirApi('/api/docentes/' + docente.id_docente, { metodo: 'DELETE' });
    } catch (error) {
        boton.disabled = false;
        if (error.estado === 409 || error.estado === 404) {
            await recargarDocentes();
        }
        return;
    }

    if (editando && editando.id_docente === docente.id_docente) cerrarFormulario();
    mostrarAlerta('Docente "' + docente.nombre + '" dado de baja.', 'success');
    await recargarDocentes();
}

async function iniciarAdministracionDocentes() {
    botonGuardar.disabled = true;
    try {
        const fotos = await pedirApi('/api/docentes/fotos');
        fotos.forEach(function (ruta) {
            campos.foto.add(new Option(ruta.replace('img/docentes/', ''), ruta));
        });
        docentes = await pedirApi('/api/docentes');
    } catch {
        return;
    }
    botonGuardar.disabled = false;

    formulario.addEventListener('submit', guardar);
    document.getElementById('boton-cancelar').addEventListener('click', cerrarFormulario);
    document.getElementById('boton-nuevo').addEventListener('click', function () {
        if (editando) prepararFormulario(null);
    });
    mostrarDocentes();
}

if (formulario && accesoPermitido) {
    iniciarAdministracionDocentes();
}

document.getElementById('exportar-json').addEventListener('click', function () {
    exportarJson('docentes.json', docentes.map(function (d) {
        return { id_docente: d.id_docente, nombre: d.nombre, email: d.email, especialidad: d.especialidad, telefono: d.telefono, foto: d.foto, activo: Boolean(d.activo) };
    }));
});
