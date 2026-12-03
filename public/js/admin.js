// Administración de cursos: alta, edición, borrado y desactivación contra la API (/api/cursos).
// Los docentes y las aulas de los desplegables también llegan del servidor.
// Lo que se comprueba aquí es para avisar antes; el servidor lo vuelve a comprobar todo.

const formularioCurso = document.getElementById('formulario-curso');
const listaCursos = document.getElementById('lista-cursos');

// Límites de los campos (también van como maxlength en el HTML)
const LIMITES = { nombre: 100, descripcion: 500 };

const MENSAJES = {
    nombre: 'Introduce un nombre con letras, no solo números (máximo 100 caracteres).',
    descripcion: 'Introduce una descripción (máximo 500 caracteres).',
    fechaInicio: 'La fecha de inicio no puede ser anterior a hoy.',
    fechaFin: 'La fecha de fin no puede ser anterior a la de inicio.',
    imagen: 'Pon la ruta de una imagen de img/cursos/ (.png, .jpg o .webp), por ejemplo img/cursos/curso01.png.'
};

const FORMATO_IMAGEN = /^img\/cursos\/[\w-]+\.(png|jpe?g|webp)$/i;

// Administración es solo para el administrador. El servidor ya no sirve esta página a nadie
// más, pero si la sesión caduca con la página abierta se vuelve al login.
const accesoPermitido = esAdmin();
if (!accesoPermitido) {
    if (leerSesion() === null) {
        irAlLogin();
    } else {
        location.replace('index.html');
    }
}

// Lo que ha llegado del servidor
let docentes = [];
let aulas = [];
let cursos = [];


// Fecha de hoy en el mismo formato que los campos de fecha: '2026-11-10'
function fechaDeHoy() {
    const hoy = new Date();
    return hoy.getFullYear() + '-' +
        String(hoy.getMonth() + 1).padStart(2, '0') + '-' +
        String(hoy.getDate()).padStart(2, '0');
}

function buscarDocente(id) {
    return docentes.find(function (d) { return d.id_docente === Number(id); });
}

function buscarAula(id) {
    return aulas.find(function (a) { return a.id_aula === Number(id); });
}

// Opciones de los desplegables: solo los docentes y aulas activos, más el que ya tenga el curso
// aunque esté de baja (si no, al editar no se podría dejar como estaba).
function opcionesDocente(idActual) {
    return docentes
        .filter(function (d) { return d.activo || d.id_docente === idActual; })
        .map(function (d) {
            return { value: d.id_docente, texto: d.nombre + (d.activo ? '' : ' (de baja)') };
        });
}

function opcionesAula(idActual) {
    return aulas
        .filter(function (a) { return a.estado === 'activa' || a.id_aula === idActual; })
        .map(function (a) {
            return {
                value: a.id_aula,
                texto: a.nombre + ' (' + a.capacidad + ' personas)' + (a.estado === 'activa' ? '' : ' (inactiva)')
            };
        });
}

function rellenarDesplegable(desplegable, opciones) {
    opciones.forEach(function (opcion) {
        desplegable.add(new Option(opcion.texto, opcion.value));
    });
}


// Obtener los valores de un conjunto de campos
function obtenerValores(campos) {
    const valores = {};
    Object.keys(campos).forEach(function (clave) {
        valores[clave] = clave === 'horario' ? leerHorario(campos[clave]) : campos[clave].value;
    });
    return valores;
}

// Dice si ya hay otro curso con ese nombre (sin fijarse en mayúsculas ni tildes).
// Al editar, el propio curso no cuenta.
function nombreRepetido(nombre, original) {
    const buscado = normalizarTexto(nombre.trim());
    return cursos.some(function (curso) {
        return (original === null || curso.id_curso !== original.id_curso)
            && normalizarTexto(curso.nombre.trim()) === buscado;
    });
}

// Qué falla en las plazas, o '' si están bien. No puede haber más que sitios en el aula ni,
// al editar, menos que alumnos matriculados.
function mensajePlazas(plazas, aula, original) {
    const numero = Number(plazas);
    if (plazas === '' || !Number.isInteger(numero) || numero < 1) {
        return 'Introduce un número entero de plazas mayor que 0.';
    }
    if (aula && numero > aula.capacidad) {
        return 'En ' + aula.nombre + ' caben ' + aula.capacidad + ' personas: no puede haber más plazas.';
    }
    if (original && numero < original.matriculas_activas) {
        return 'Ya hay ' + original.matriculas_activas + ' alumnos matriculados: no puede haber menos plazas.';
    }
    return '';
}

// Validar los campos de un curso. Al editar, se deja la fecha de inicio que ya tenía.
function validarCurso(valores, campos, original = null) {
    const imagen = valores.imagen.trim();
    const repetido = nombreRepetido(valores.nombre, original);
    const aula = buscarAula(valores.aula);
    const errorPlazas = mensajePlazas(valores.plazas, aula, original);

    const valido = {
        nombre: /\p{L}/u.test(valores.nombre) && valores.nombre.trim().length <= LIMITES.nombre && !repetido,
        descripcion: valores.descripcion.trim() !== '' && valores.descripcion.trim().length <= LIMITES.descripcion,
        docente: buscarDocente(valores.docente) !== undefined,
        aula: aula !== undefined,
        fechaInicio: valores.fechaInicio !== '' &&
            (valores.fechaInicio >= fechaDeHoy() ||
                (original !== null && valores.fechaInicio === original.fecha_inicio)),
        fechaFin: valores.fechaFin !== '' &&
            valores.fechaInicio !== '' &&
            valores.fechaFin >= valores.fechaInicio,
        horario: mensajeHorario(valores.horario) === '',
        plazas: errorPlazas === '',
        imagen: imagen === '' || FORMATO_IMAGEN.test(imagen),
        estado: ['activo', 'inactivo'].includes(valores.estado)
    };

    Object.keys(valido).forEach(function (clave) {
        campos[clave].classList.toggle('is-invalid', !valido[clave]);
    });

    // Los avisos del horario y de las plazas dicen qué falla en concreto
    campos.horario.nextElementSibling.textContent = mensajeHorario(valores.horario);
    campos.plazas.nextElementSibling.textContent = errorPlazas;

    if (repetido) {
        mostrarAlerta('Ya existe un curso con el nombre "' + valores.nombre.trim() + '".');
    }

    return Object.values(valido).every(Boolean);
}

// Lo que se manda a la API, con los nombres de las columnas de la base
function datosParaApi(valores) {
    return {
        nombre: valores.nombre.trim(),
        descripcion: valores.descripcion.trim(),
        id_docente: Number(valores.docente),
        id_aula: Number(valores.aula),
        fecha_inicio: valores.fechaInicio,
        fecha_fin: valores.fechaFin,
        horario: textoHorario(valores.horario),
        plazas: Number(valores.plazas),
        imagen: valores.imagen.trim(),
        estado: valores.estado
    };
}

// Un curso tal y como llega de la API, listo para volver a mandarlo (para desactivarlo)
function datosDeCurso(curso) {
    return {
        nombre: curso.nombre,
        descripcion: curso.descripcion,
        id_docente: curso.id_docente,
        id_aula: curso.id_aula,
        fecha_inicio: curso.fecha_inicio,
        fecha_fin: curso.fecha_fin,
        horario: curso.horario,
        plazas: curso.plazas,
        imagen: curso.imagen || '',
        estado: curso.estado
    };
}


// Crear un campo editable con su etiqueta unida por id
function crearCampo(id, titulo, tipo, valor, opciones = [], mensajeError = '') {
    const contenedor = document.createElement('div');
    contenedor.className = 'mb-3';

    const etiqueta = document.createElement('label');
    etiqueta.className = 'form-label';
    etiqueta.htmlFor = id;
    etiqueta.textContent = titulo;

    const campo = document.createElement(
        tipo === 'textarea' ? 'textarea' : tipo === 'select' ? 'select' : 'input'
    );

    campo.id = id;
    campo.className = tipo === 'select' ? 'form-select' : 'form-control';

    if (tipo === 'textarea') campo.rows = 2;
    else if (tipo !== 'select') campo.type = tipo;

    opciones.forEach(function (opcion) {
        campo.add(new Option(opcion.texto, opcion.value));
    });

    campo.value = valor ?? '';

    if (tipo === 'number') campo.min = 1;

    const error = document.createElement('div');
    error.className = 'invalid-feedback';
    error.textContent = mensajeError;

    contenedor.append(etiqueta, campo, error);

    return { contenedor, campo };
}

// Crear el hueco de la tarjeta (columna, tarjeta y cuerpo)
function crearMarcoTarjeta() {
    const tarjeta = document.createElement('div');
    tarjeta.className = 'col-md-6 col-lg-4';

    const cuerpo = document.createElement('div');
    cuerpo.className = 'card h-100';

    const contenido = document.createElement('div');
    contenido.className = 'card-body';

    cuerpo.appendChild(contenido);
    tarjeta.appendChild(cuerpo);

    return { tarjeta, contenido };
}

// Crear un botón con su acción
function crearBoton(texto, clase, accion) {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = clase;
    boton.textContent = texto;
    boton.addEventListener('click', accion);
    return boton;
}


// Tarjeta con el formulario para editar un curso
function crearTarjetaEdicion(curso) {
    const { tarjeta, contenido } = crearMarcoTarjeta();

    // Es un formulario de verdad: así Enter también envía la edición
    const formulario = document.createElement('form');
    formulario.noValidate = true;
    contenido.appendChild(formulario);

    const leyenda = document.createElement('p');
    leyenda.className = 'small text-muted';
    leyenda.append('Los campos con ', crearAsterisco(), ' son obligatorios.');
    formulario.appendChild(leyenda);

    // Configuración de los campos editables (el horario va aparte)
    const configuracion = {
        nombre: ['Nombre', 'text', curso.nombre, [], MENSAJES.nombre],
        descripcion: ['Descripción', 'textarea', curso.descripcion, [], MENSAJES.descripcion],
        docente: ['Docente', 'select', curso.id_docente, opcionesDocente(curso.id_docente), 'Selecciona un docente.'],
        aula: ['Aula', 'select', curso.id_aula, opcionesAula(curso.id_aula), 'Selecciona un aula.'],
        fechaInicio: ['Fecha de inicio', 'date', curso.fecha_inicio, [], MENSAJES.fechaInicio],
        fechaFin: ['Fecha de fin', 'date', curso.fecha_fin, [], MENSAJES.fechaFin],
        horario: null,
        plazas: ['Plazas', 'number', curso.plazas, [], ''],
        imagen: ['Imagen (ruta)', 'text', curso.imagen || '', [], MENSAJES.imagen],
        estado: ['Estado', 'select', curso.estado,
            [
                { value: 'activo', texto: 'Activo' },
                { value: 'inactivo', texto: 'Inactivo' }
            ],
            'Selecciona un estado.']
    };

    // Campos HTML para validar y guardar
    const campos = {};

    Object.entries(configuracion).forEach(function ([clave, datos]) {
        const id = 'editar-' + curso.id_curso + '-' + clave;
        const { contenedor, campo } = datos === null
            ? crearCampoHorario(id, curso.horario)
            : crearCampo(id, ...datos);
        campos[clave] = campo;

        // Todo es obligatorio menos la imagen
        if (datos !== null && clave !== 'imagen') {
            campo.required = true;
            contenedor.querySelector('label').append(' ', crearAsterisco());
        }

        if (LIMITES[clave]) campo.maxLength = LIMITES[clave];
        formulario.appendChild(contenedor);
    });

    // No se puede bajar de los alumnos que ya hay
    campos.plazas.min = Math.max(1, curso.matriculas_activas);

    const botonGuardar = document.createElement('button');
    botonGuardar.type = 'submit';
    botonGuardar.className = 'btn btn-success';
    botonGuardar.textContent = 'Guardar';

    formulario.append(
        crearBoton('Cancelar', 'btn btn-secondary me-2', function () {
            tarjeta.replaceWith(crearTarjetaCurso(curso));
        }),
        botonGuardar
    );

    formulario.addEventListener('submit', function (event) {
        event.preventDefault();
        guardarEdicion(curso, campos, botonGuardar);
    });

    return tarjeta;
}

// Tarjeta con los datos de un curso y los botones de editar y borrar
function crearTarjetaCurso(curso) {
    const { tarjeta, contenido } = crearMarcoTarjeta();

    const titulo = document.createElement('h3');
    titulo.className = 'card-title h5';
    titulo.textContent = curso.nombre;
    contenido.appendChild(titulo);

    // Inactivo: tarjeta más apagada y la misma etiqueta que en el catálogo
    if (curso.estado !== 'activo') {
        contenido.parentElement.classList.add('tarjeta-inactiva');
        const insignia = document.createElement('span');
        insignia.className = 'badge bg-secondary mb-2';
        insignia.textContent = 'Inactivo';
        contenido.appendChild(insignia);
    }

    function agregarDato(etiqueta, valor) {
        const parrafo = document.createElement('p');
        parrafo.className = 'card-text';

        const negrita = document.createElement('strong');
        negrita.textContent = etiqueta + ': ';

        const texto = document.createElement('span');
        texto.textContent = valor ?? '';

        parrafo.append(negrita, texto);
        contenido.appendChild(parrafo);
    }

    agregarDato('Descripción', curso.descripcion);
    agregarDato('Docente', curso.docente);
    agregarDato('Aula', curso.aula);
    agregarDato('Fechas', formatearFecha(curso.fecha_inicio) + ' a ' + formatearFecha(curso.fecha_fin));
    agregarDato('Horario', curso.horario);
    agregarDato('Plazas', curso.plazas + ' (' + curso.matriculas_activas + ' ocupadas)');
    agregarDato('Imagen', curso.imagen || 'Sin imagen');

    contenido.appendChild(crearBoton('Editar', 'btn btn-primary', function () {
        tarjeta.replaceWith(crearTarjetaEdicion(curso));
    }));

    const botonBorrar = crearBoton('', 'btn btn-outline-danger ms-2', function () {
        borrarCurso(curso, botonBorrar);
    });
    const icono = document.createElement('i');
    icono.className = 'bi bi-trash';
    icono.setAttribute('aria-hidden', 'true');
    const textoBorrar = document.createElement('span');
    textoBorrar.className = 'visually-hidden';
    textoBorrar.textContent = 'Borrar ' + curso.nombre;
    botonBorrar.append(icono, textoBorrar);
    contenido.appendChild(botonBorrar);

    return tarjeta;
}


// Añadir un curso: se valida, se pide confirmación y se manda al servidor
async function guardarAlta(event) {
    event.preventDefault();

    const valores = obtenerValores(camposAlta);
    if (!validarCurso(valores, camposAlta)) return;

    // Desactivado desde ya: un doble clic no puede añadir el curso dos veces
    const boton = formularioCurso.querySelector('button[type="submit"]');
    boton.disabled = true;

    const seguro = await confirmar({
        titulo: 'Añadir curso',
        mensaje: '¿Añadir el curso "' + valores.nombre.trim() + '"?',
        textoBoton: 'Añadir'
    });
    if (!seguro) {
        boton.disabled = false;
        return;
    }

    try {
        await pedirApi('/api/cursos', { metodo: 'POST', datos: datosParaApi(valores) });
    } catch {
        boton.disabled = false;
        return;
    }
    boton.disabled = false;

    mostrarAlerta('Curso añadido correctamente.', 'success');
    formularioCurso.reset();
    Object.values(camposAlta).forEach(function (campo) {
        campo.classList.remove('is-invalid');
    });
    await recargarCursos();
}

// Guardar la edición de un curso
async function guardarEdicion(original, campos, boton) {
    const valores = obtenerValores(campos);
    if (!validarCurso(valores, campos, original)) return;

    // Desactivado desde ya: un doble clic no puede mandar los cambios dos veces
    boton.disabled = true;

    const seguro = await confirmar({
        titulo: 'Guardar cambios',
        mensaje: '¿Guardar los cambios del curso "' + original.nombre + '"?',
        textoBoton: 'Guardar',
        tipo: 'success'
    });
    if (!seguro) {
        boton.disabled = false;
        return;
    }

    try {
        await pedirApi('/api/cursos/' + original.id_curso, { metodo: 'PUT', datos: datosParaApi(valores) });
        mostrarAlerta('Curso actualizado correctamente.', 'success');
        await recargarCursos();
    } catch {
        // pedirApi ya ha enseñado el error
    } finally {
        // Si la lista no se ha podido recargar, el formulario sigue ahí y se puede volver a intentar
        boton.disabled = false;
    }
}

// Desactivar en vez de borrar: es lo que se ofrece cuando el curso tiene matrículas
async function ofrecerDesactivar(curso) {
    if (curso.estado === 'inactivo') {
        mostrarAlerta('El curso "' + curso.nombre + '" tiene matrículas y no se puede borrar. Ya está desactivado.', 'info');
        return;
    }

    const seguro = await confirmar({
        titulo: 'No se puede borrar',
        mensaje: 'El curso "' + curso.nombre + '" tiene matrículas (aunque estén canceladas) y no se puede borrar. ' +
            '¿Quieres desactivarlo? Seguirá guardado, pero no estará abierto.',
        textoBoton: 'Desactivar',
        tipo: 'warning'
    });
    if (!seguro) return;

    try {
        // Se pide el curso otra vez: si otro administrador lo ha cambiado desde que se abrió
        // la página, se desactiva sin pisar sus cambios con la copia vieja
        const actual = await pedirApi('/api/cursos/' + curso.id_curso);
        await pedirApi('/api/cursos/' + curso.id_curso, {
            metodo: 'PUT',
            datos: { ...datosDeCurso(actual), estado: 'inactivo' }
        });
    } catch {
        return;
    }

    mostrarAlerta('Curso "' + curso.nombre + '" desactivado.', 'success');
    await recargarCursos();
}

// Borrar: la papelera pide confirmación y solo se borra al aceptar.
// Si tiene matrículas no se puede borrar y se ofrece desactivarlo.
async function borrarCurso(curso, boton) {
    if (curso.matriculas_total > 0) {
        await ofrecerDesactivar(curso);
        return;
    }

    const seguro = await confirmar({
        titulo: 'Borrar curso',
        mensaje: '¿Seguro que quieres borrar el curso "' + curso.nombre + '"? No se puede deshacer.',
        textoBoton: 'Borrar',
        tipo: 'danger'
    });
    if (!seguro) return;

    boton.disabled = true;
    try {
        await pedirApi('/api/cursos/' + curso.id_curso, { metodo: 'DELETE' });
    } catch (error) {
        boton.disabled = false;
        // Alguien se ha matriculado mientras tanto: se recarga para que salga con sus matrículas
        if (error.estado === 409 || error.estado === 404) {
            await recargarCursos();
        }
        return;
    }

    mostrarAlerta('Curso "' + curso.nombre + '" borrado.', 'success');
    await recargarCursos();
}


// Pinta todos los cursos
function mostrarCursos() {
    if (cursos.length === 0) {
        const aviso = document.createElement('p');
        aviso.className = 'alert alert-info';
        aviso.textContent = 'Todavía no hay cursos. Añade el primero con el botón de arriba.';
        listaCursos.replaceChildren(aviso);
        return;
    }
    listaCursos.replaceChildren(...cursos.map(crearTarjetaCurso));
}

// Vuelve a pedir los cursos al servidor y los pinta. Si falla, pedirApi ya avisa.
async function recargarCursos() {
    try {
        cursos = await pedirApi('/api/cursos');
    } catch {
        return;
    }
    mostrarCursos();
}


// Campos del formulario de alta
const camposAlta = {
    nombre: document.getElementById('nombre'),
    descripcion: document.getElementById('descripcion'),
    docente: document.getElementById('docente'),
    aula: document.getElementById('aula'),
    fechaInicio: document.getElementById('fecha-inicio'),
    fechaFin: document.getElementById('fecha-fin'),
    horario: null,
    plazas: document.getElementById('plazas'),
    imagen: document.getElementById('imagen'),
    estado: document.getElementById('estado')
};

async function iniciarAdministracion() {
    // El horario del alta se monta igual que el de editar
    const horarioAlta = crearCampoHorario('alta-horario', '');
    document.getElementById('hueco-horario').replaceWith(horarioAlta.contenedor);
    camposAlta.horario = horarioAlta.campo;

    // En el alta no se puede elegir una fecha pasada
    camposAlta.fechaInicio.min = fechaDeHoy();

    const botonAlta = formularioCurso.querySelector('button[type="submit"]');
    botonAlta.disabled = true;
    try {
        [docentes, aulas, cursos] = await Promise.all([
            pedirApi('/api/docentes'),
            pedirApi('/api/aulas'),
            pedirApi('/api/cursos')
        ]);
    } catch {
        return;
    }
    botonAlta.disabled = false;

    rellenarDesplegable(camposAlta.docente, opcionesDocente(null));
    rellenarDesplegable(camposAlta.aula, opcionesAula(null));
    formularioCurso.addEventListener('submit', guardarAlta);
    mostrarCursos();
}

if (formularioCurso && accesoPermitido) {
    iniciarAdministracion();
}
