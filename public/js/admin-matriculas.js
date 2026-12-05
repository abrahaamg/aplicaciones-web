// Administración de matrículas: listado con filtros por curso y alumno, y cancelación.
// Las matrículas no se borran. El servidor vuelve a comprobar que quien pide es administrador.

const listaMatriculas = document.getElementById('lista-matriculas');
const filtroCurso = document.getElementById('filtro-curso');
const filtroAlumno = document.getElementById('filtro-alumno');

// Igual que en admin.js: si la sesión caduca con la página abierta se vuelve al login
const accesoPermitido = esAdmin();
if (!accesoPermitido) {
    if (leerSesion() === null) {
        irAlLogin();
    } else {
        location.replace('index.html');
    }
}

// Para que una respuesta lenta de una búsqueda anterior no pise a la última
let peticion = 0;

function crearElemento(etiqueta, clase, texto) {
    const elemento = document.createElement(etiqueta);
    elemento.className = clase;
    if (texto !== undefined) elemento.textContent = texto;
    return elemento;
}

async function cancelarMatricula(matricula, boton) {
    const confirmado = await confirmar({
        titulo: 'Cancelar matrícula',
        mensaje: '¿Cancelar la matrícula de ' + matricula.alumno + ' en ' + matricula.curso + '? Se liberará su plaza.',
        textoBoton: 'Cancelar matrícula',
        tipo: 'danger'
    });
    if (!confirmado) return;

    boton.disabled = true;
    try {
        await pedirApi('/api/matriculas/admin/' + matricula.id_matricula + '/cancelar', { metodo: 'PATCH' });
    } catch {
        boton.disabled = false;
        // Ya estaba cancelada o no existe: se recarga para enseñar cómo está de verdad
        await cargarMatriculas();
        return;
    }
    mostrarAlerta('Matrícula de ' + matricula.alumno + ' en ' + matricula.curso + ' cancelada.', 'success');
    await cargarMatriculas();
}

function crearFila(matricula) {
    const fila = document.createElement('tr');

    const celdaAlumno = document.createElement('th');
    celdaAlumno.scope = 'row';
    celdaAlumno.append(matricula.alumno, crearElemento('div', 'small text-muted fw-normal', matricula.email));

    const celdaCurso = document.createElement('td');
    const enlace = document.createElement('a');
    enlace.href = 'curso.html?id=' + matricula.id_curso;
    enlace.textContent = matricula.curso;
    celdaCurso.append(enlace);

    const celdaFecha = crearElemento('td', '', formatearFecha(matricula.fecha_matricula.slice(0, 10)));

    const activa = matricula.estado === 'activa';
    const celdaEstado = document.createElement('td');
    celdaEstado.append(crearElemento('span', activa ? 'badge bg-success' : 'badge bg-secondary',
        activa ? 'Activa' : 'Cancelada'));

    const celdaAccion = document.createElement('td');
    if (activa) {
        const boton = crearElemento('button', 'btn btn-outline-danger btn-sm', 'Cancelar');
        boton.type = 'button';
        boton.append(crearElemento('span', 'visually-hidden',
            ' la matrícula de ' + matricula.alumno + ' en ' + matricula.curso));
        boton.addEventListener('click', () => cancelarMatricula(matricula, boton));
        celdaAccion.append(boton);
    }

    fila.append(celdaAlumno, celdaCurso, celdaFecha, celdaEstado, celdaAccion);
    return fila;
}

function pintarMatriculas(matriculas) {
    if (matriculas.length === 0) {
        listaMatriculas.replaceChildren(crearElemento('p', 'alert alert-info', 'No hay matrículas que coincidan.'));
        return;
    }

    const tabla = crearElemento('table', 'table align-middle');
    const leyenda = crearElemento('caption', 'visually-hidden', 'Matrículas, primero las activas');
    const cabecera = document.createElement('thead');
    const filaCabecera = document.createElement('tr');
    ['Alumno', 'Curso', 'Matriculado el', 'Estado', 'Acción'].forEach((titulo) => {
        const celda = crearElemento('th', '', titulo);
        celda.scope = 'col';
        filaCabecera.append(celda);
    });
    cabecera.append(filaCabecera);

    const cuerpo = document.createElement('tbody');
    cuerpo.append(...matriculas.map(crearFila));
    tabla.append(leyenda, cabecera, cuerpo);

    const envoltorio = crearElemento('div', 'table-responsive position-relative');
    envoltorio.append(tabla);
    listaMatriculas.replaceChildren(envoltorio);
}

async function cargarMatriculas() {
    const actual = ++peticion;
    const parametros = new URLSearchParams();
    if (filtroCurso.value) parametros.set('curso', filtroCurso.value);
    if (filtroAlumno.value.trim()) parametros.set('alumno', filtroAlumno.value.trim());

    let matriculas;
    try {
        matriculas = await pedirApi('/api/matriculas?' + parametros);
    } catch {
        if (actual === peticion) listaMatriculas.replaceChildren();
        return;
    }
    if (actual === peticion) pintarMatriculas(matriculas);
}

async function iniciarAdministracionMatriculas() {
    try {
        const cursos = await pedirApi('/api/cursos');
        cursos.forEach((curso) => filtroCurso.add(new Option(curso.nombre, curso.id_curso)));
    } catch {
        return;
    }

    let temporizador;
    filtroAlumno.addEventListener('input', () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(cargarMatriculas, 300);
    });
    filtroCurso.addEventListener('change', cargarMatriculas);
    document.getElementById('filtros').addEventListener('submit', (event) => event.preventDefault());
    document.getElementById('limpiar-filtros').addEventListener('click', () => {
        filtroCurso.value = '';
        filtroAlumno.value = '';
        cargarMatriculas();
    });

    await cargarMatriculas();
}

if (accesoPermitido) {
    iniciarAdministracionMatriculas();
}
