// Lista de usuarios registrados para administracion /api/usuarios

const listaUsuarios = document.getElementById('lista-usuarios');
const resumenUsuarios = document.getElementById('resumen-usuarios');

// Si la sesion caduca con la pagina abierta te manda al login
const accesoPermitido = esAdmin();
if (!accesoPermitido) {
    if (leerSesion() === null) {
        irAlLogin();
    } else {
        location.replace('index.html');
    }
}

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

function crearFila(usuario) {
    const fila = document.createElement('tr');
    fila.append(
        crearCelda(usuario.nombre),
        crearCelda(usuario.email),
        crearCeldaInsignia(usuario.rol === 'admin' ? 'Administración' : 'Alumno',
            usuario.rol === 'admin' ? 'bg-primary' : 'bg-secondary'),
        crearCelda(formatearFechaRegistro(usuario.fecha_registro)),
        crearCeldaInsignia(usuario.activo ? 'Activo' : 'Inactivo',
            usuario.activo ? 'bg-success' : 'bg-danger')
    );
    return fila;
}

async function cargarUsuarios() {
    let usuarios;
    try {
        usuarios = await pedirApi('/api/usuarios');
    } catch {
        resumenUsuarios.textContent = 'No se han podido cargar los usuarios.';
        return;
    }

    listaUsuarios.replaceChildren(...usuarios.map(crearFila));
    resumenUsuarios.textContent = usuarios.length === 1
        ? '1 usuario registrado.'
        : usuarios.length + ' usuarios registrados.';
}

if (accesoPermitido) {
    cargarUsuarios();
}
