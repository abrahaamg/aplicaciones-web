// Perfil: solo con sesión. Los datos se piden al servidor (GET /api/perfil), no a localStorage,
// y desde aquí se cambia el nombre (PUT /api/perfil) y la contraseña (PUT /api/perfil/password).
// Se valida igual que en el servidor, que lo vuelve a comprobar.

const MAXIMO_NOMBRE = 100;

const formNombre = document.getElementById('formulario-nombre');
const botonNombre = formNombre.querySelector('button[type="submit"]');
const nombre = document.getElementById('nombre');

const formPassword = document.getElementById('formulario-password');
const botonPassword = formPassword.querySelector('button[type="submit"]');
const passwordActual = document.getElementById('password-actual');
const passwordNueva = document.getElementById('password-nueva');
const passwordRepetir = document.getElementById('password-repetir');
const errorPasswordRepetir = document.getElementById('error-password-repetir');

// "2026-12-02 10:30:00" (así lo da MariaDB) a "2 de diciembre de 2026"
function formatearFecha(texto) {
    const fecha = new Date(String(texto).replace(' ', 'T'));
    if (isNaN(fecha)) return '-';
    return fecha.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
}

function pintarPerfil(perfil) {
    document.getElementById('dato-nombre').textContent = perfil.nombre;
    document.getElementById('dato-email').textContent = perfil.email;
    document.getElementById('dato-rol').textContent = perfil.rol === 'admin' ? 'Administración' : 'Alumno';
    document.getElementById('dato-fecha').textContent = formatearFecha(perfil.fecha_registro);
    document.getElementById('datos-perfil').removeAttribute('aria-busy');
    document.getElementById('usuario-password').value = perfil.email;
    nombre.value = perfil.nombre;
}

// Si el servidor dice que no hay sesión (caducada, cuenta desactivada...), se borra la copia y al login
function siSesionPerdida(error) {
    if (error.estado === 401) {
        cerrarSesion();
        irAlLogin();
        return true;
    }
    return false;
}

// Con letras (no vale "12345" ni solo espacios) y como mucho 100 caracteres, igual que el servidor
function validarNombre() {
    const valor = nombre.value.trim();
    const invalido = !/\p{L}/u.test(valor) || valor.length > MAXIMO_NOMBRE;
    nombre.classList.toggle('is-invalid', invalido);
    return !invalido;
}

function validarActual() {
    const invalido = passwordActual.value === '';
    passwordActual.classList.toggle('is-invalid', invalido);
    return !invalido;
}

// Mínimo 8 caracteres sin contar los espacios de los extremos (como en el registro) y distinta de la actual
function validarNueva() {
    const invalido = passwordNueva.value.trim().length < 8
        || (passwordActual.value !== '' && passwordNueva.value === passwordActual.value);
    passwordNueva.classList.toggle('is-invalid', invalido);
    return !invalido;
}

function validarRepetir() {
    const vacio = passwordRepetir.value === '';
    const invalido = vacio || passwordRepetir.value !== passwordNueva.value;
    errorPasswordRepetir.textContent = vacio ? 'Repite la nueva contraseña.' : 'Las contraseñas no coinciden.';
    passwordRepetir.classList.toggle('is-invalid', invalido);
    return !invalido;
}

// Validar mientras se escribe, pero solo los campos que ya se habían marcado o tienen algo
nombre.addEventListener('input', validarNombre);
passwordActual.addEventListener('input', function () {
    validarActual();
    if (passwordNueva.value !== '') validarNueva();
});
passwordNueva.addEventListener('input', function () {
    validarNueva();
    if (passwordRepetir.value !== '') validarRepetir();
});
passwordRepetir.addEventListener('input', validarRepetir);

formNombre.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (!validarNombre()) {
        nombre.focus();
        return;
    }

    // Desactivado mientras se envía, para no mandarlo dos veces
    botonNombre.disabled = true;
    try {
        const perfil = await pedirApi('/api/perfil', { metodo: 'PUT', datos: { nombre: nombre.value.trim() } });
        pintarPerfil(perfil);
        // Se actualiza la copia de la sesión del navegador con el nombre nuevo
        iniciarSesion({ correo: perfil.email, nombre: perfil.nombre, rol: perfil.rol });
        mostrarAlerta('Nombre guardado.', 'success');
    } catch (error) {
        siSesionPerdida(error);
    } finally {
        botonNombre.disabled = false;
    }
});

formPassword.addEventListener('submit', async function (event) {
    event.preventDefault();

    // Se validan todos para marcar a la vez todos los campos con error
    const resultados = [validarActual(), validarNueva(), validarRepetir()];
    if (resultados.includes(false)) {
        formPassword.querySelector('.is-invalid').focus();
        return;
    }

    botonPassword.disabled = true;
    try {
        await pedirApi('/api/perfil/password', {
            metodo: 'PUT',
            datos: { actual: passwordActual.value, nueva: passwordNueva.value, repetir: passwordRepetir.value }
        });
        // Se vacían los tres campos (el del correo oculto se vuelve a poner)
        const correo = document.getElementById('usuario-password').value;
        formPassword.reset();
        document.getElementById('usuario-password').value = correo;
        mostrarAlerta('Contraseña cambiada. La próxima vez entra con la nueva.', 'success');
    } catch (error) {
        if (!siSesionPerdida(error)) {
            // Lo más normal es haber puesto mal la actual: se vacía para volver a escribirla
            passwordActual.value = '';
            passwordActual.focus();
        }
    } finally {
        botonPassword.disabled = false;
    }
});

if (exigirSesion()) {
    pedirApi('/api/perfil')
        .then(function (perfil) {
            pintarPerfil(perfil);
            nombre.disabled = false;
            botonNombre.disabled = false;
        })
        .catch(function (error) {
            if (!siSesionPerdida(error)) {
                document.querySelectorAll('#datos-perfil dd').forEach(function (dato) {
                    dato.textContent = '-';
                });
            }
        });
}
