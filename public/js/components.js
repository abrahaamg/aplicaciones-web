// Mete el menú y el pie comunes en cada página (hace falta el servidor: con doble clic fetch no lee ficheros)

async function cargarComponente(idContenedor, ruta) {
    const contenedor = document.getElementById(idContenedor);
    try {
        const respuesta = await fetch(ruta);
        if (!respuesta.ok) {
            throw new Error('Respuesta ' + respuesta.status);
        }
        contenedor.innerHTML = await respuesta.text();
        return true;
    } catch (error) {
        console.error('No se pudo cargar ' + ruta, error);
        const aviso = document.createElement('div');
        aviso.className = 'alert alert-danger m-0 rounded-0';
        aviso.setAttribute('role', 'alert');
        aviso.textContent = 'No se ha podido cargar esta parte de la página. Recarga para intentarlo de nuevo.';
        contenedor.replaceChildren(aviso);
        return false;
    }
}

function marcarPaginaActual() {
    let paginaActual = location.pathname.split('/').pop() || 'index.html';

    if (paginaActual === 'curso.html') {
        paginaActual = 'cursos.html';
    }

    document.querySelectorAll('#navbar .nav-link').forEach(function (enlace) {
        if (enlace.getAttribute('href') === paginaActual) {
            enlace.classList.add('active');
            enlace.setAttribute('aria-current', 'page');
        }
    });
}

function mostrarEnlacesDeSesion() {
    const sesion = leerSesion();
    const visibles = {
        '[data-sin-sesion]': sesion === null,
        '[data-requiere-sesion]': sesion !== null,
        '[data-requiere-alumno]': sesion !== null && sesion.rol === 'alumno',
        '[data-requiere-admin]': sesion !== null && sesion.rol === 'admin'
    };

    Object.entries(visibles).forEach(function ([selector, visible]) {
        document.querySelectorAll('#navbar ' + selector).forEach(function (elemento) {
            elemento.classList.toggle('d-none', !visible);
        });
    });
}

function prepararCerrarSesion() {
    const botonCerrarSesion = document.getElementById('boton-cerrar-sesion');
    if (!botonCerrarSesion) return;

    botonCerrarSesion.addEventListener('click', async function () {
        botonCerrarSesion.disabled = true;
        try {
            await pedirApi('/api/auth/logout', { metodo: 'POST' });
        } catch {
            botonCerrarSesion.disabled = false;
            return;
        }
        cerrarSesion();
        location.href = 'index.html';
    });
}

function prepararPanelAccesibilidad() {
    const formulario = document.getElementById('formulario-accesibilidad');
    if (!formulario) return;
    const estado = document.getElementById('estado-preferencias');

    function pintar(preferencias) {
        formulario.elements.tema.value = preferencias.tema;
        formulario.elements.fuente.value = preferencias.fuente;
        formulario.elements.contraste.checked = preferencias.contraste;
        formulario.elements.enlaces.checked = preferencias.enlaces;
    }

    function cambiar(preferencias, mensaje) {
        aplicarPreferencias(preferencias);
        if (guardarPreferencias(preferencias)) {
            estado.textContent = mensaje;
        } else {
            estado.textContent = '';
            mostrarAlerta('El navegador no deja guardar las preferencias: se perderán al cambiar de página.', 'warning');
        }
    }

    formulario.addEventListener('change', function () {
        cambiar({
            tema: formulario.elements.tema.value,
            fuente: formulario.elements.fuente.value,
            contraste: formulario.elements.contraste.checked,
            enlaces: formulario.elements.enlaces.checked
        }, 'Cambios guardados.');
    });

    document.getElementById('restablecer-preferencias').addEventListener('click', function () {
        pintar(PREFERENCIAS_POR_DEFECTO);
        cambiar({ ...PREFERENCIAS_POR_DEFECTO }, 'Se han restablecido las preferencias por defecto.');
    });

    // Cada vez que se abre enseña lo guardado (puede haber cambiado en otra pestaña) y sin el último aviso
    document.getElementById('modal-accesibilidad').addEventListener('show.bs.modal', function () {
        pintar(leerPreferencias());
        estado.textContent = '';
    });
}

function cargarModoDev() {
    const parametro = new URLSearchParams(location.search).get('dev');
    try {
        if (parametro === '1') localStorage.setItem('dev', '1');
        if (parametro === '0') localStorage.removeItem('dev');
        if (localStorage.getItem('dev') !== '1') return;
    } catch {
        return;
    }

    const script = document.createElement('script');
    script.src = 'js/dev.js';
    document.body.append(script);
}

function crearEnlaceSaltar() {
    const enlace = document.createElement('a');
    enlace.className = 'enlace-saltar btn btn-primary';
    enlace.href = '#contenido';
    enlace.textContent = 'Saltar al contenido';
    document.body.prepend(enlace);
}

crearEnlaceSaltar();
cargarComponente('navbar', 'components/navbar.html').then(async function (cargado) {
    if (!cargado) return;
    marcarPaginaActual();
    mostrarEnlacesDeSesion();
    prepararCerrarSesion();
    prepararPanelAccesibilidad();
    await sincronizarSesion();
    mostrarEnlacesDeSesion();
});
cargarComponente('footer', 'components/footer.html');
cargarModoDev();
