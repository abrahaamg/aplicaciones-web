// Administración de aulas: alta, edición, borrado y desactivación contra la API (/api/aulas).
// Lo que se comprueba aquí es para avisar antes; el servidor lo vuelve a comprobar todo.

const formularioAula = document.getElementById('formulario-aula');
const listaAulas = document.getElementById('lista-aulas');

// Los mismos límites que el servidor (también van como maxlength en el HTML)
const LIMITES = { nombre: 50, edificio: 50, planta: 20, equipamiento: 500 };
const CAPACIDAD_MAXIMA = 1000;

const MENSAJES = {
    nombre: 'Introduce un nombre (máximo 50 caracteres).',
    edificio: 'Introduce el edificio (máximo 50 caracteres).',
    planta: 'La planta no puede pasar de 20 caracteres.',
    equipamiento: 'El equipamiento no puede pasar de 500 caracteres.',
    estado: 'Selecciona un estado.'
};

// Igual que en admin-cursos.js: si la sesión caduca con la página abierta se vuelve al login
const accesoPermitido = esAdmin();
if (!accesoPermitido) {
    if (leerSesion() === null) {
        irAlLogin();
    } else {
        location.replace('index.html');
    }
}

// Lo que ha llegado del servidor: cada aula con su lista de cursos
let aulas = [];


// Dice si ya hay otra aula con ese nombre (sin fijarse en mayúsculas ni tildes).
// Al editar, la propia aula no cuenta.
function nombreRepetido(nombre, original) {
    const buscado = normalizarTexto(nombre.trim());
    return aulas.some(function (aula) {
        return (original === null || aula.id_aula !== original.id_aula)
            && normalizarTexto(aula.nombre) === buscado;
    });
}

// Qué falla en la capacidad, o '' si está bien. Al editar no puede quedar por debajo
// de las plazas de ningún curso del aula (regla 10).
function mensajeCapacidad(texto, original) {
    const capacidad = Number(texto);
    if (texto === '' || !Number.isInteger(capacidad) || capacidad < 1 || capacidad > CAPACIDAD_MAXIMA) {
        return 'Introduce un número entero entre 1 y ' + CAPACIDAD_MAXIMA + '.';
    }
    const mayor = original === null ? undefined : original.cursos.reduce(function (max, curso) {
        return max === undefined || curso.plazas > max.plazas ? curso : max;
    }, undefined);
    if (mayor && capacidad < mayor.plazas) {
        return 'El curso "' + mayor.nombre + '" tiene ' + mayor.plazas + ' plazas: la capacidad no puede ser menor.';
    }
    return '';
}

// Valida los campos, marca en rojo los que fallan y devuelve true si todo está bien
function validarAula(campos, original = null) {
    const valor = function (clave) { return campos[clave].value.trim(); };
    const repetido = nombreRepetido(valor('nombre'), original);
    const errorCapacidad = mensajeCapacidad(valor('capacidad'), original);

    const valido = {
        nombre: valor('nombre') !== '' && valor('nombre').length <= LIMITES.nombre && !repetido,
        edificio: valor('edificio') !== '' && valor('edificio').length <= LIMITES.edificio,
        planta: valor('planta').length <= LIMITES.planta,
        capacidad: errorCapacidad === '',
        equipamiento: valor('equipamiento').length <= LIMITES.equipamiento,
        estado: ['activa', 'inactiva'].includes(campos.estado.value)
    };

    Object.keys(valido).forEach(function (clave) {
        campos[clave].classList.toggle('is-invalid', !valido[clave]);
    });
    campos.capacidad.nextElementSibling.textContent = errorCapacidad;
    campos.nombre.nextElementSibling.textContent = repetido
        ? 'Ya existe un aula con ese nombre.'
        : MENSAJES.nombre;

    // El foco va al primer campo con error, para que con teclado se vea qué corregir
    const primero = Object.keys(valido).find(function (clave) { return !valido[clave]; });
    if (primero) campos[primero].focus();

    return primero === undefined;
}

// Lo que se manda a la API, con los nombres de las columnas de la base
function datosParaApi(campos) {
    return {
        nombre: campos.nombre.value.trim(),
        edificio: campos.edificio.value.trim(),
        planta: campos.planta.value.trim(),
        capacidad: Number(campos.capacidad.value),
        equipamiento: campos.equipamiento.value.trim(),
        estado: campos.estado.value
    };
}


// Crea un campo con su etiqueta unida por id y su mensaje de error debajo
function crearCampo(id, titulo, tipo, valor, obligatorio) {
    const contenedor = document.createElement('div');
    contenedor.className = 'mb-3';

    const etiqueta = document.createElement('label');
    etiqueta.className = 'form-label';
    etiqueta.htmlFor = id;
    etiqueta.textContent = titulo;
    if (obligatorio) {
        const asterisco = document.createElement('span');
        asterisco.className = 'text-danger';
        asterisco.setAttribute('aria-hidden', 'true');
        asterisco.textContent = ' *';
        etiqueta.append(asterisco);
    }

    const campo = document.createElement(tipo === 'textarea' || tipo === 'select' ? tipo : 'input');
    campo.id = id;
    campo.className = tipo === 'select' ? 'form-select' : 'form-control';
    campo.required = obligatorio;
    if (tipo === 'textarea') {
        campo.rows = 2;
    } else if (tipo === 'select') {
        campo.add(new Option('Activa', 'activa'));
        campo.add(new Option('Inactiva', 'inactiva'));
    } else {
        campo.type = tipo;
    }
    campo.value = valor ?? '';

    const error = document.createElement('div');
    error.className = 'invalid-feedback';

    contenedor.append(etiqueta, campo, error);
    return { contenedor, campo, error };
}

// Hueco de la tarjeta (columna, tarjeta y cuerpo)
function crearMarcoTarjeta(inactiva) {
    const columna = document.createElement('div');
    columna.className = 'col-md-6 col-lg-4';

    const tarjeta = document.createElement('div');
    tarjeta.className = 'card h-100' + (inactiva ? ' tarjeta-inactiva' : '');

    const cuerpo = document.createElement('div');
    cuerpo.className = 'card-body';

    tarjeta.appendChild(cuerpo);
    columna.appendChild(tarjeta);
    return { columna, cuerpo };
}

function crearBoton(texto, clase, accion) {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = clase;
    boton.textContent = texto;
    boton.addEventListener('click', accion);
    return boton;
}


// Tarjeta con el formulario para editar un aula
function crearTarjetaEdicion(aula) {
    const { columna, cuerpo } = crearMarcoTarjeta(false);

    // Es un formulario de verdad: así Enter también guarda
    const formulario = document.createElement('form');
    formulario.noValidate = true;
    formulario.setAttribute('aria-label', 'Editar ' + aula.nombre);
    cuerpo.appendChild(formulario);

    const configuracion = {
        nombre: ['Nombre', 'text', aula.nombre, true],
        edificio: ['Edificio', 'text', aula.edificio, true],
        planta: ['Planta', 'text', aula.planta, false],
        capacidad: ['Capacidad (personas)', 'number', aula.capacidad, true],
        equipamiento: ['Equipamiento', 'textarea', aula.equipamiento, false],
        estado: ['Estado', 'select', aula.estado, true]
    };

    const campos = {};
    Object.entries(configuracion).forEach(function ([clave, datos]) {
        const { contenedor, campo, error } = crearCampo('editar-' + aula.id_aula + '-' + clave, ...datos);
        if (LIMITES[clave]) campo.maxLength = LIMITES[clave];
        error.textContent = MENSAJES[clave] || '';
        campos[clave] = campo;
        formulario.appendChild(contenedor);
    });
    campos.capacidad.min = 1;
    campos.capacidad.max = CAPACIDAD_MAXIMA;

    const botonGuardar = document.createElement('button');
    botonGuardar.type = 'submit';
    botonGuardar.className = 'btn btn-success';
    botonGuardar.textContent = 'Guardar';

    formulario.append(
        crearBoton('Cancelar', 'btn btn-secondary me-2', function () {
            const tarjeta = crearTarjetaAula(aula);
            columna.replaceWith(tarjeta);
            tarjeta.querySelector('.btn-primary').focus();
        }),
        botonGuardar
    );

    formulario.addEventListener('submit', function (event) {
        event.preventDefault();
        guardarEdicion(aula, campos, botonGuardar);
    });

    return { columna, primerCampo: campos.nombre };
}

// Tarjeta con los datos de un aula y los botones de editar y borrar
function crearTarjetaAula(aula) {
    const { columna, cuerpo } = crearMarcoTarjeta(aula.estado !== 'activa');

    const titulo = document.createElement('h3');
    titulo.className = 'card-title h5';
    titulo.textContent = aula.nombre;
    cuerpo.appendChild(titulo);

    if (aula.estado !== 'activa') {
        const insignia = document.createElement('span');
        insignia.className = 'badge bg-secondary mb-2';
        insignia.textContent = 'Inactiva';
        cuerpo.appendChild(insignia);
    }

    [
        ['Edificio', aula.edificio],
        ['Planta', aula.planta || 'Sin datos'],
        ['Capacidad', aula.capacidad + ' personas'],
        ['Equipamiento', aula.equipamiento || 'Sin datos'],
        ['Cursos', aula.cursos.length === 0 ? 'Ninguno' : aula.cursos.map(function (c) { return c.nombre; }).join(', ')]
    ].forEach(function ([etiqueta, valor]) {
        const parrafo = document.createElement('p');
        parrafo.className = 'card-text';
        const negrita = document.createElement('strong');
        negrita.textContent = etiqueta + ': ';
        parrafo.append(negrita, valor);
        cuerpo.appendChild(parrafo);
    });

    cuerpo.appendChild(crearBoton('Editar', 'btn btn-primary', function () {
        const edicion = crearTarjetaEdicion(aula);
        columna.replaceWith(edicion.columna);
        edicion.primerCampo.focus();
    }));

    const botonBorrar = crearBoton('', 'btn btn-outline-danger ms-2', function () {
        borrarAula(aula, botonBorrar);
    });
    const icono = document.createElement('i');
    icono.className = 'bi bi-trash';
    icono.setAttribute('aria-hidden', 'true');
    const texto = document.createElement('span');
    texto.className = 'visually-hidden';
    texto.textContent = 'Borrar ' + aula.nombre;
    botonBorrar.append(icono, texto);
    cuerpo.appendChild(botonBorrar);

    return columna;
}


// Añadir un aula: se valida, se pide confirmación y se manda al servidor
async function guardarAlta(event) {
    event.preventDefault();
    if (!validarAula(camposAlta)) return;

    // Desactivado desde ya: un doble clic no puede añadir el aula dos veces
    const boton = formularioAula.querySelector('button[type="submit"]');
    boton.disabled = true;

    const datos = datosParaApi(camposAlta);
    const seguro = await confirmar({
        titulo: 'Añadir aula',
        mensaje: '¿Añadir el aula "' + datos.nombre + '"?',
        textoBoton: 'Añadir'
    });
    if (!seguro) {
        boton.disabled = false;
        return;
    }

    try {
        await pedirApi('/api/aulas', { metodo: 'POST', datos });
    } catch {
        boton.disabled = false;
        return;
    }
    boton.disabled = false;

    mostrarAlerta('Aula añadida correctamente.', 'success');
    formularioAula.reset();
    Object.values(camposAlta).forEach(function (campo) {
        campo.classList.remove('is-invalid');
    });
    await recargarAulas();
}

// Guardar la edición de un aula
async function guardarEdicion(original, campos, boton) {
    if (!validarAula(campos, original)) return;

    // Desactivado desde ya: un doble clic no puede mandar los cambios dos veces
    boton.disabled = true;

    const seguro = await confirmar({
        titulo: 'Guardar cambios',
        mensaje: '¿Guardar los cambios del aula "' + original.nombre + '"?',
        textoBoton: 'Guardar',
        tipo: 'success'
    });
    if (!seguro) {
        boton.disabled = false;
        return;
    }

    try {
        await pedirApi('/api/aulas/' + original.id_aula, { metodo: 'PUT', datos: datosParaApi(campos) });
        mostrarAlerta('Aula actualizada correctamente.', 'success');
        await recargarAulas();
    } catch {
        // pedirApi ya ha enseñado el error
    } finally {
        // Si la lista no se ha podido recargar, el formulario sigue ahí y se puede volver a intentar
        boton.disabled = false;
    }
}

// Desactivar en vez de borrar: es lo que se ofrece cuando el aula tiene cursos
async function ofrecerDesactivar(aula) {
    if (aula.estado === 'inactiva') {
        mostrarAlerta('El aula "' + aula.nombre + '" tiene cursos y no se puede borrar. Ya está desactivada.', 'info');
        return;
    }

    const seguro = await confirmar({
        titulo: 'No se puede borrar',
        mensaje: 'El aula "' + aula.nombre + '" tiene cursos (aunque estén inactivos) y no se puede borrar. ' +
            '¿Quieres desactivarla? Seguirá guardada, pero no se podrá elegir para cursos nuevos.',
        textoBoton: 'Desactivar',
        tipo: 'warning'
    });
    if (!seguro) return;

    try {
        // Se pide el aula otra vez: si otro administrador la ha cambiado desde que se abrió
        // la página, se desactiva sin pisar sus cambios con la copia vieja
        const actual = await pedirApi('/api/aulas/' + aula.id_aula);
        await pedirApi('/api/aulas/' + aula.id_aula, {
            metodo: 'PUT',
            datos: {
                nombre: actual.nombre,
                edificio: actual.edificio,
                planta: actual.planta,
                capacidad: actual.capacidad,
                equipamiento: actual.equipamiento,
                estado: 'inactiva'
            }
        });
    } catch {
        await recargarAulas();
        return;
    }

    mostrarAlerta('Aula "' + aula.nombre + '" desactivada.', 'success');
    await recargarAulas();
}

// Borrar: la papelera pide confirmación y solo se borra al aceptar.
// Si tiene cursos no se puede borrar y se ofrece desactivarla.
async function borrarAula(aula, boton) {
    if (aula.cursos.length > 0) {
        await ofrecerDesactivar(aula);
        return;
    }

    const seguro = await confirmar({
        titulo: 'Borrar aula',
        mensaje: '¿Seguro que quieres borrar el aula "' + aula.nombre + '"? No se puede deshacer.',
        textoBoton: 'Borrar',
        tipo: 'danger'
    });
    if (!seguro) return;

    boton.disabled = true;
    try {
        await pedirApi('/api/aulas/' + aula.id_aula, { metodo: 'DELETE' });
    } catch (error) {
        boton.disabled = false;
        // Alguien ha puesto un curso en ella o la ha borrado mientras tanto: se recarga la lista
        if (error.estado === 409 || error.estado === 404) {
            await recargarAulas();
        }
        return;
    }

    mostrarAlerta('Aula "' + aula.nombre + '" borrada.', 'success');
    await recargarAulas();
}


function mostrarAulas() {
    if (aulas.length === 0) {
        const aviso = document.createElement('p');
        aviso.className = 'alert alert-info';
        aviso.textContent = 'Todavía no hay aulas. Añade la primera con el botón de arriba.';
        listaAulas.replaceChildren(aviso);
        return;
    }
    listaAulas.replaceChildren(...aulas.map(crearTarjetaAula));
}

// Vuelve a pedir las aulas al servidor y las pinta. Si falla, pedirApi ya avisa.
async function recargarAulas() {
    try {
        aulas = await pedirApi('/api/aulas');
    } catch {
        return;
    }
    mostrarAulas();
}


// Campos del formulario de alta
const camposAlta = {
    nombre: document.getElementById('nombre'),
    edificio: document.getElementById('edificio'),
    planta: document.getElementById('planta'),
    capacidad: document.getElementById('capacidad'),
    equipamiento: document.getElementById('equipamiento'),
    estado: document.getElementById('estado')
};

async function iniciarAdministracionAulas() {
    const botonAlta = formularioAula.querySelector('button[type="submit"]');
    botonAlta.disabled = true;
    try {
        aulas = await pedirApi('/api/aulas');
    } catch {
        return;
    }
    botonAlta.disabled = false;

    formularioAula.addEventListener('submit', guardarAlta);
    mostrarAulas();
}

if (formularioAula && accesoPermitido) {
    iniciarAdministracionAulas();
}
