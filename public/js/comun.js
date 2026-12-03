// Código compartido por todas las páginas. Se carga después de Bootstrap
// y antes del JS propio de cada página.

const CLAVE_PREFERENCIAS = 'preferencias';
// Copia de la sesión del servidor ({ correo, nombre, rol }) para pintar el menú sin esperar.
// Solo sirve para enseñar u ocultar cosas: quien decide de verdad es la sesión del servidor.
const CLAVE_SESION = 'sesion';

// Usuario con la sesión iniciada ({ correo, nombre, rol }) o null si no hay nadie
function leerSesion() {
    try {
        return JSON.parse(localStorage.getItem(CLAVE_SESION));
    } catch {
        return null;
    }
}

// Manda al login y le dice a qué página volver después de entrar
function irAlLogin() {
    const pagina = location.pathname.split('/').pop() || 'index.html';
    location.replace('login.html?volver=' + encodeURIComponent(pagina));
}

// Para las páginas que necesitan sesión: si no la hay, al login. Devuelve true si se puede seguir.
function exigirSesion() {
    if (leerSesion() === null) {
        irAlLogin();
        return false;
    }
    return true;
}

// true si quien tiene la sesión iniciada es administrador
function esAdmin() {
    const sesion = leerSesion();
    return sesion !== null && sesion.rol === 'admin';
}

// Guarda al usuario como sesión iniciada (sin la contraseña). Devuelve false si no se pudo.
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

// Pregunta al servidor quien tiene la sesion iniciada y actualiza localStorage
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

// ===== Preferencias de accesibilidad =====
// Se guardan en localStorage (el esquema del profe no tiene tabla para esto), por ejemplo
// { "tema": "oscuro", "fuente": "grande", "contraste": true, "enlaces": false }.
// Se cambian en el panel de accesibilidad (modal del menú) y se aplican en todas las páginas con clases en <html>.

const PREFERENCIAS_POR_DEFECTO = { tema: 'claro', fuente: 'normal', contraste: false, enlaces: false };
const VALORES_PREFERENCIAS = {
    tema: ['claro', 'oscuro', 'sistema'],
    fuente: ['normal', 'grande', 'muy-grande']
};

// El modo oscuro del sistema (Mac, Windows, móvil), para el tema "Como el sistema"
const SISTEMA_OSCURO = window.matchMedia('(prefers-color-scheme: dark)');

// Devuelve las preferencias guardadas. Lo que falte o tenga un valor raro se queda por defecto.
function leerPreferencias() {
    let guardadas = {};
    try {
        guardadas = JSON.parse(localStorage.getItem(CLAVE_PREFERENCIAS)) || {};
    } catch {
        // Si lo guardado está roto o el navegador no deja leerlo, se quedan las de por defecto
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

// Pone en <html> las clases de las preferencias. Sin parámetro aplica las guardadas.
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

// Si cambia el modo del sistema con la página abierta, el tema "Como el sistema" lo sigue
SISTEMA_OSCURO.addEventListener('change', function () {
    aplicarPreferencias();
});

// Si se cambian en otra pestaña, esta también se actualiza
window.addEventListener('storage', function (event) {
    if (event.key === CLAVE_PREFERENCIAS || event.key === null) {
        aplicarPreferencias();
    }
});

// Enseña un aviso de Bootstrap flotando sobre la página, arriba y centrado,
// para verlo aunque se haya bajado con el scroll. No oscurece el resto.
// tipo: 'danger' (por defecto), 'success', 'warning' o 'info'.
// Los de éxito se quitan solos a los 5 segundos; los demás esperan a que se cierren.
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

// Pide confirmación con una ventana modal de Bootstrap antes de hacer algo.
// Devuelve una promesa: true si se pulsa el botón de confirmar y false si se cierra o se cancela.
// tipo es el color del botón: 'primary' (por defecto), 'danger', 'warning'...
//     if (await confirmar({ titulo: 'Borrar curso', mensaje: '¿Seguro?', textoBoton: 'Borrar', tipo: 'danger' })) { ... }
// Si ya hay una ventana abierta (doble clic, Enter dos veces), la segunda llamada contesta false
// enseguida: si no, un solo clic en el botón confirmaría las dos y la acción se haría dos veces.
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
        // Se contesta cuando ya se ha cerrado del todo, para poder abrir otra justo después
        modal.addEventListener('hidden.bs.modal', function () {
            boton.removeEventListener('click', alPulsar);
            confirmacionAbierta = false;
            resolve(confirmado);
        }, { once: true });

        ventana.show();
    });
}

// Pide datos a la API del servidor. Todas las páginas usan esta función en vez de su propio fetch.
// Manda y recibe JSON. Devuelve lo que conteste el servidor (null si no contesta nada).
// Si algo falla, enseña el mensaje con mostrarAlerta y lanza el error, para que la página
// pueda reaccionar (volver a activar un botón, por ejemplo). error.estado lleva el código HTTP.
//     const cursos = await pedirApi('/api/cursos');
//     await pedirApi('/api/matriculas', { metodo: 'POST', datos: { id_curso: 3 } });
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

    // Si la respuesta no es en JSON se queda en null
    let cuerpo = null;
    try {
        cuerpo = await respuesta.json();
    } catch {
        // No era JSON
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
