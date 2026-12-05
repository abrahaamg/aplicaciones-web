// Usuarios para administración (/api/usuarios): buscar, editar y activar o desactivar.
// Lo que se comprueba aquí es para avisar antes; el servidor lo vuelve a comprobar todo.

const listaUsuarios = document.getElementById('lista-usuarios');
const resumenUsuarios = document.getElementById('resumen-usuarios');
const formularioBusqueda = document.getElementById('formulario-busqueda');
const campoBuscar = document.getElementById('buscar');
const panelEdicion = document.getElementById('panel-edicion');
const tituloEdicion = document.getElementById('titulo-edicion');
const formularioUsuario = document.getElementById('formulario-usuario');
const botonGuardar = document.getElementById('boton-guardar');

const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const campos = {
    nombre: document.getElementById('nombre'),
    email: document.getElementById('email'),
    rol: document.getElementById('rol')
};

// Si la sesion caduca con la pagina abierta te manda al login
const accesoPermitido = esAdmin();
if (!accesoPermitido) {
    if (leerSesion() === null) {
        irAlLogin();
    } else {
        location.replace('index.html');
    }
}

let usuarios = [];
// El usuario que se está editando, o null
let editando = null;
// Búsqueda vigente: se conserva al recargar después de editar o desactivar
let busqueda = '';

function formatearFechaRegistro(texto) {
    const fecha = new Date(String(texto).replace(' ', 'T'));
    if (isNaN(fecha)) return '-';
    return fecha.toLocaleDateString('es-ES');
}

function crearCelda(texto) {
    const celda = document.createElement('td');
    celda.textContent = texto;
    return celda;
}

// Etiqueta con texto para el rol y el estado
function crearCeldaInsignia(texto, clase) {
    const celda = document.createElement('td');
    const insignia = document.createElement('span');
    insignia.className = 'badge ' + clase;
    insignia.textContent = texto;
    celda.appendChild(insignia);
    return celda;
}

function crearBoton(texto, clase, accion, descripcion) {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = clase;
    boton.textContent = texto;
    boton.setAttribute('aria-label', texto + ' ' + descripcion);
    boton.addEventListener('click', function () { accion(boton); });
    return boton;
}

function crearFila(usuario) {
    const fila = document.createElement('tr');
    const celdaAcciones = document.createElement('td');
    celdaAcciones.className = 'text-nowrap';
    celdaAcciones.append(
        crearBoton('Editar', 'btn btn-sm btn-primary me-2', function () { abrirEdicion(usuario); }, usuario.nombre),
        crearBoton(usuario.activo ? 'Desactivar' : 'Activar',
            usuario.activo ? 'btn btn-sm btn-outline-danger' : 'btn btn-sm btn-outline-success',
            function (boton) { cambiarEstado(usuario, boton); }, usuario.nombre)
    );

    fila.append(
        crearCelda(usuario.nombre),
        crearCelda(usuario.email),
        crearCeldaInsignia(usuario.rol === 'admin' ? 'Administración' : 'Alumno',
            usuario.rol === 'admin' ? 'bg-primary' : 'bg-secondary'),
        crearCelda(formatearFechaRegistro(usuario.fecha_registro)),
        crearCeldaInsignia(usuario.activo ? 'Activo' : 'Inactivo',
            usuario.activo ? 'bg-success' : 'bg-danger'),
        celdaAcciones
    );
    return fila;
}

function mostrarUsuarios() {
    listaUsuarios.replaceChildren(...usuarios.map(crearFila));
    const total = usuarios.length === 1 ? '1 usuario' : usuarios.length + ' usuarios';
    resumenUsuarios.textContent = busqueda
        ? total + ' con "' + busqueda + '".'
        : total + ' registrados.';
}

async function cargarUsuarios() {
    try {
        const parametros = busqueda ? '?buscar=' + encodeURIComponent(busqueda) : '';
        usuarios = await pedirApi('/api/usuarios' + parametros);
    } catch {
        resumenUsuarios.textContent = 'No se han podido cargar los usuarios.';
        return;
    }
    mostrarUsuarios();
}


function abrirEdicion(usuario) {
    editando = usuario;
    campos.nombre.value = usuario.nombre;
    campos.email.value = usuario.email;
    campos.rol.value = usuario.rol;
    Object.values(campos).forEach(function (campo) { campo.classList.remove('is-invalid'); });
    tituloEdicion.textContent = 'Editar a ' + usuario.nombre;
    panelEdicion.hidden = false;
    panelEdicion.scrollIntoView({ block: 'start' });
    tituloEdicion.focus();
}

function cerrarEdicion() {
    editando = null;
    panelEdicion.hidden = true;
}

function validarEdicion() {
    const nombre = campos.nombre.value.trim();
    const email = campos.email.value.trim();
    const repetido = usuarios.some(function (usuario) {
        return usuario.id_usuario !== editando.id_usuario && usuario.email.toLowerCase() === email.toLowerCase();
    });

    const valido = {
        nombre: /\p{L}/u.test(nombre) && nombre.length <= 100,
        email: FORMATO_EMAIL.test(email) && email.length <= 150 && !repetido,
        rol: ['alumno', 'admin'].includes(campos.rol.value)
    };
    Object.keys(valido).forEach(function (clave) {
        campos[clave].classList.toggle('is-invalid', !valido[clave]);
    });
    campos.email.nextElementSibling.textContent = repetido
        ? 'Ya hay otro usuario con ese correo.'
        : 'Introduce un correo válido.';

    const primero = Object.keys(valido).find(function (clave) { return !valido[clave]; });
    if (primero) campos[primero].focus();
    return primero === undefined;
}

async function guardarEdicion(event) {
    event.preventDefault();
    if (!validarEdicion()) return;

    // Desactivado desde ya: un doble clic no puede mandarlo dos veces
    botonGuardar.disabled = true;
    const original = editando;

    const seguro = await confirmar({
        titulo: 'Guardar cambios',
        mensaje: '¿Guardar los cambios de "' + original.nombre + '"?',
        textoBoton: 'Guardar',
        tipo: 'success'
    });
    if (!seguro) {
        botonGuardar.disabled = false;
        return;
    }

    try {
        await pedirApi('/api/usuarios/' + original.id_usuario, {
            metodo: 'PUT',
            datos: {
                nombre: campos.nombre.value.trim(),
                email: campos.email.value.trim(),
                rol: campos.rol.value
            }
        });
    } catch {
        botonGuardar.disabled = false;
        return;
    }
    botonGuardar.disabled = false;

    mostrarAlerta('Usuario actualizado correctamente.', 'success');
    cerrarEdicion();
    await cargarUsuarios();
}

async function cambiarEstado(usuario, boton) {
    const activar = !usuario.activo;
    const seguro = await confirmar(activar
        ? { titulo: 'Activar usuario', mensaje: '¿Activar a "' + usuario.nombre + '"? Podrá volver a entrar.', textoBoton: 'Activar', tipo: 'success' }
        : { titulo: 'Desactivar usuario', mensaje: '¿Desactivar a "' + usuario.nombre + '"? No podrá entrar hasta que se vuelva a activar. Sus matrículas se conservan.', textoBoton: 'Desactivar', tipo: 'danger' });
    if (!seguro) return;

    boton.disabled = true;
    try {
        await pedirApi('/api/usuarios/' + usuario.id_usuario + '/estado', { metodo: 'PATCH', datos: { activo: activar } });
    } catch {
        boton.disabled = false;
        return;
    }

    mostrarAlerta('Usuario "' + usuario.nombre + '" ' + (activar ? 'activado.' : 'desactivado.'), 'success');
    await cargarUsuarios();
}


if (accesoPermitido) {
    formularioBusqueda.addEventListener('submit', function (event) {
        event.preventDefault();
        busqueda = campoBuscar.value.trim();
        cargarUsuarios();
    });
    formularioUsuario.addEventListener('submit', guardarEdicion);
    document.getElementById('boton-cancelar').addEventListener('click', cerrarEdicion);
    cargarUsuarios();
}
