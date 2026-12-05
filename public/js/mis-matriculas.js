// Mis matrículas: las activas y las canceladas del alumno con la sesión iniciada.
// Las activas se pueden cancelar (con confirmación); las canceladas se reactivan desde el curso.
// La página solo la sirve el servidor a alumnos (protegerPaginas en middlewares/acceso.js).

const listaMatriculas = document.getElementById('lista-matriculas');

function crearElemento(etiqueta, clase, texto) {
    const elemento = document.createElement(etiqueta);
    elemento.className = clase;
    if (texto !== undefined) elemento.textContent = texto;
    return elemento;
}

function enlaceCurso(matricula, texto) {
    const enlace = document.createElement('a');
    enlace.href = 'curso.html?id=' + matricula.id_curso;
    enlace.textContent = texto;
    return enlace;
}

async function cancelarMatricula(matricula, boton) {
    const confirmado = await confirmar({
        titulo: 'Cancelar matrícula',
        mensaje: '¿Seguro que quieres cancelar tu matrícula en ' + matricula.curso + '? Dejarás libre tu plaza.',
        textoBoton: 'Cancelar matrícula',
        tipo: 'danger'
    });
    if (!confirmado) return;

    boton.disabled = true;
    try {
        await pedirApi('/api/matriculas/' + matricula.id_matricula + '/cancelar', { metodo: 'PATCH' });
    } catch {
        boton.disabled = false;
        return;
    }
    mostrarAlerta('Has cancelado tu matrícula en ' + matricula.curso + '.', 'success');
    cargarMatriculas();
}

function crearFila(matricula) {
    const fila = document.createElement('tr');

    const celdaCurso = document.createElement('th');
    celdaCurso.scope = 'row';
    celdaCurso.append(enlaceCurso(matricula, matricula.curso));
    if (matricula.estado_curso !== 'activo') {
        celdaCurso.append(' ', crearElemento('span', 'badge bg-secondary', 'Curso inactivo'));
    }

    const celdaFechas = crearElemento('td', '',
        formatearFecha(matricula.fecha_inicio) + ' a ' + formatearFecha(matricula.fecha_fin));
    const celdaHorario = crearElemento('td', '', matricula.horario || 'Sin datos');
    const celdaFechaMatricula = crearElemento('td', '', formatearFecha(matricula.fecha_matricula.slice(0, 10)));

    const activa = matricula.estado === 'activa';
    const celdaEstado = document.createElement('td');
    celdaEstado.append(crearElemento('span', activa ? 'badge bg-success' : 'badge bg-secondary',
        activa ? 'Activa' : 'Cancelada'));

    const celdaAccion = document.createElement('td');
    if (activa) {
        const boton = crearElemento('button', 'btn btn-outline-danger btn-sm', 'Cancelar');
        boton.type = 'button';
        boton.append(crearElemento('span', 'visually-hidden', ' la matrícula en ' + matricula.curso));
        boton.addEventListener('click', () => cancelarMatricula(matricula, boton));
        celdaAccion.append(boton);
    } else {
        const enlace = enlaceCurso(matricula, 'Volver a matricularme');
        enlace.className = 'btn btn-outline-primary btn-sm';
        enlace.append(crearElemento('span', 'visually-hidden', ' en ' + matricula.curso));
        celdaAccion.append(enlace);
    }

    fila.append(celdaCurso, celdaFechas, celdaHorario, celdaFechaMatricula, celdaEstado, celdaAccion);
    return fila;
}

function pintarMatriculas(matriculas) {
    if (matriculas.length === 0) {
        const aviso = crearElemento('p', 'alert alert-info', 'Todavía no tienes matrículas. ');
        const enlace = document.createElement('a');
        enlace.href = 'cursos.html';
        enlace.textContent = 'Ver los cursos';
        aviso.append(enlace);
        listaMatriculas.replaceChildren(aviso);
        return;
    }

    const tabla = crearElemento('table', 'table align-middle');
    const leyenda = crearElemento('caption', 'visually-hidden', 'Tus matrículas, primero las activas');
    const cabecera = document.createElement('thead');
    const filaCabecera = document.createElement('tr');
    ['Curso', 'Fechas', 'Horario', 'Matriculado el', 'Estado', 'Acción'].forEach((titulo) => {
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
    let matriculas;
    try {
        matriculas = await pedirApi('/api/matriculas/mias');
    } catch {
        listaMatriculas.replaceChildren();
        return;
    }
    pintarMatriculas(matriculas);
}

cargarMatriculas();
