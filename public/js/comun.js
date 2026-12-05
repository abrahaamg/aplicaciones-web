// Código compartido por todas las páginas

const CLAVE_PREFERENCIAS = 'preferencias';
// Copia de la sesión del servidor para pintar el menú sin esperar. Solo muestra u oculta cosas: decide el servidor
const CLAVE_SESION = 'sesion';

function leerSesion() {
    try {
        return JSON.parse(localStorage.getItem(CLAVE_SESION));
    } catch {
        return null;
    }
}

function irAlLogin() {
    const pagina = location.pathname.split('/').pop() || 'index.html';
    location.replace('login.html?volver=' + encodeURIComponent(pagina));
}

function exigirSesion() {
    if (leerSesion() === null) {
        irAlLogin();
        return false;
    }
    return true;
}

function esAdmin() {
    const sesion = leerSesion();
    return sesion !== null && sesion.rol === 'admin';
}

function iniciarSesion(usuario) {
    try {
        localStorage.setItem(CLAVE_SESION, JSON.stringify({
            correo: usuario.correo,
            nombre: usuario.nombre,
            rol: usuario.rol
        }));
        return true;
    } catch (error) {
        console.error('No se pudo guardar la sesión', error);
        return false;
    }
}

function cerrarSesion() {
    try {
        localStorage.removeItem(CLAVE_SESION);
    } catch (error) {
        console.error('No se pudo cerrar la sesión', error);
    }
}

async function sincronizarSesion() {
    try {
        const respuesta = await fetch('/api/auth/sesion', { headers: { Accept: 'application/json' } });
        if (!respuesta.ok) {
            return leerSesion();
        }
        const { usuario } = await respuesta.json();
        if (usuario) {
            iniciarSesion(usuario);
        } else {
            cerrarSesion();
        }
        return usuario;
    } catch {
        return leerSesion();
    }
}

// ===== Preferencias de accesibilidad (en localStorage) =====

const PREFERENCIAS_POR_DEFECTO = { tema: 'claro', fuente: 'normal', contraste: false, enlaces: false };
const VALORES_PREFERENCIAS = {
    tema: ['claro', 'oscuro', 'sistema'],
    fuente: ['normal', 'grande', 'muy-grande']
};

const SISTEMA_OSCURO = window.matchMedia('(prefers-color-scheme: dark)');

function leerPreferencias() {
    let guardadas = {};
    try {
        guardadas = JSON.parse(localStorage.getItem(CLAVE_PREFERENCIAS)) || {};
    } catch {
    }

    const preferencias = { ...PREFERENCIAS_POR_DEFECTO };
    if (VALORES_PREFERENCIAS.tema.includes(guardadas.tema)) preferencias.tema = guardadas.tema;
    if (VALORES_PREFERENCIAS.fuente.includes(guardadas.fuente)) preferencias.fuente = guardadas.fuente;
    if (typeof guardadas.contraste === 'boolean') preferencias.contraste = guardadas.contraste;
    if (typeof guardadas.enlaces === 'boolean') preferencias.enlaces = guardadas.enlaces;
    return preferencias;
}

// Guarda las preferencias. Devuelve false si el navegador no deja (modo privado, por ejemplo).
function guardarPreferencias(preferencias) {
    try {
        localStorage.setItem(CLAVE_PREFERENCIAS, JSON.stringify(preferencias));
        return true;
    } catch (error) {
        console.error('No se pudieron guardar las preferencias', error);
        return false;
    }
}

function aplicarPreferencias(preferencias = leerPreferencias()) {
    const oscuro = preferencias.tema === 'oscuro' || (preferencias.tema === 'sistema' && SISTEMA_OSCURO.matches);

    const html = document.documentElement;
    html.classList.toggle('tema-oscuro', oscuro);
    html.classList.toggle('alto-contraste', preferencias.contraste);
    html.classList.toggle('fuente-grande', preferencias.fuente === 'grande');
    html.classList.toggle('fuente-muy-grande', preferencias.fuente === 'muy-grande');
    html.classList.toggle('resaltar-enlaces', preferencias.enlaces);
}

aplicarPreferencias();

SISTEMA_OSCURO.addEventListener('change', function () {
    aplicarPreferencias();
});

// Si se cambian en otra pestaña, esta también se actualiza
window.addEventListener('storage', function (event) {
    if (event.key === CLAVE_PREFERENCIAS || event.key === null) {
        aplicarPreferencias();
    }
});

// Aviso flotante de Bootstrap. Los de éxito se quitan a los 5 segundos
function mostrarAlerta(mensaje, tipo = 'danger') {
    let contenedor = document.getElementById('avisos');
    if (!contenedor) {
        contenedor = document.createElement('div');
        contenedor.id = 'avisos';
        contenedor.className = 'avisos-flotantes';
        document.body.append(contenedor);
    }

    const alerta = document.createElement('div');
    alerta.className = 'alert alert-' + tipo + ' alert-dismissible shadow';
    alerta.setAttribute('role', 'alert');
    alerta.textContent = mensaje;

    const cerrar = document.createElement('button');
    cerrar.type = 'button';
    cerrar.className = 'btn-close';
    cerrar.setAttribute('data-bs-dismiss', 'alert');
    cerrar.setAttribute('aria-label', 'Cerrar');
    alerta.append(cerrar);

    contenedor.append(alerta);

    if (tipo === 'success') {
        setTimeout(function () {
            alerta.remove();
        }, 5000);
    }
}

// Ventana modal de confirmación: devuelve true si se confirma. Si ya hay una abierta contesta false,
// para que un doble clic no ejecute la acción dos veces
let confirmacionAbierta = false;

function confirmar({ titulo, mensaje, textoBoton = 'Aceptar', tipo = 'primary' }) {
    if (confirmacionAbierta) {
        return Promise.resolve(false);
    }
    confirmacionAbierta = true;

    let modal = document.getElementById('modal-confirmar');
    if (!modal) {
        modal = document.createElement('div');
        modal.className = 'modal fade';
        modal.id = 'modal-confirmar';
        modal.tabIndex = -1;
        modal.setAttribute('aria-labelledby', 'titulo-modal-confirmar');
        modal.setAttribute('aria-hidden', 'true');

        const dialogo = document.createElement('div');
        dialogo.className = 'modal-dialog';
        const contenido = document.createElement('div');
        contenido.className = 'modal-content';

        const cabecera = document.createElement('div');
        cabecera.className = 'modal-header';
        const tituloModal = document.createElement('h2');
        tituloModal.className = 'modal-title h5';
        tituloModal.id = 'titulo-modal-confirmar';
        const cerrar = document.createElement('button');
        cerrar.type = 'button';
        cerrar.className = 'btn-close';
        cerrar.setAttribute('data-bs-dismiss', 'modal');
        cerrar.setAttribute('aria-label', 'Cerrar');
        cabecera.append(tituloModal, cerrar);

        const cuerpo = document.createElement('div');
        cuerpo.className = 'modal-body';
        cuerpo.append(document.createElement('p'));

        const pie = document.createElement('div');
        pie.className = 'modal-footer';
        const cancelar = document.createElement('button');
        cancelar.type = 'button';
        cancelar.className = 'btn btn-secondary';
        cancelar.setAttribute('data-bs-dismiss', 'modal');
        cancelar.textContent = 'Cancelar';
        const aceptar = document.createElement('button');
        aceptar.type = 'button';
        aceptar.id = 'boton-modal-confirmar';
        pie.append(cancelar, aceptar);

        contenido.append(cabecera, cuerpo, pie);
        dialogo.append(contenido);
        modal.append(dialogo);
        document.body.append(modal);
    }

    modal.querySelector('.modal-title').textContent = titulo;
    modal.querySelector('.modal-body p').textContent = mensaje;
    const boton = modal.querySelector('#boton-modal-confirmar');
    boton.className = 'btn btn-' + tipo;
    boton.textContent = textoBoton;

    return new Promise(function (resolve) {
        const ventana = bootstrap.Modal.getOrCreateInstance(modal);
        let confirmado = false;

        function alPulsar() {
            confirmado = true;
            ventana.hide();
        }
        boton.addEventListener('click', alPulsar);
        modal.addEventListener('hidden.bs.modal', function () {
            boton.removeEventListener('click', alPulsar);
            confirmacionAbierta = false;
            resolve(confirmado);
        }, { once: true });

        ventana.show();
    });
}

// Todas las páginas piden datos con esto. Si falla enseña el aviso y lanza el error (error.estado lleva el código HTTP)
async function pedirApi(url, { metodo = 'GET', datos } = {}) {
    const opciones = { method: metodo, headers: { Accept: 'application/json' } };
    if (datos !== undefined) {
        opciones.headers['Content-Type'] = 'application/json';
        opciones.body = JSON.stringify(datos);
    }

    let respuesta;
    try {
        respuesta = await fetch(url, opciones);
    } catch (error) {
        mostrarAlerta('No se pudo conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.');
        throw error;
    }

    let cuerpo = null;
    try {
        cuerpo = await respuesta.json();
    } catch {
    }

    if (!respuesta.ok) {
        const mensaje = cuerpo && cuerpo.error ? cuerpo.error : 'Ha ocurrido un error (' + respuesta.status + '). Inténtalo de nuevo.';
        mostrarAlerta(mensaje);
        const error = new Error(mensaje);
        error.estado = respuesta.status;
        throw error;
    }

    return cuerpo;
}
