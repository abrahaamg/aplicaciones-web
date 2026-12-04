// Detalle de un curso: lee el ?id= de la dirección y pide ese curso al servidor.

const contenedorDetalle = document.getElementById('detalle-curso');

// Añade una fila "dato: valor" a la lista de datos del curso
function agregarFilaDetalle(lista, etiqueta, valor) {
    const termino = document.createElement('dt');
    termino.className = 'col-sm-3';
    termino.textContent = etiqueta;

    const descripcion = document.createElement('dd');
    descripcion.className = 'col-sm-9';
    descripcion.textContent = valor;

    lista.append(termino, descripcion);
}

function mostrarNoEncontrado() {
    const titulo = document.createElement('h1');
    titulo.textContent = 'Curso no encontrado';
    const texto = document.createElement('p');
    texto.textContent = 'Este curso no existe o se ha borrado.';
    contenedorDetalle.replaceChildren(titulo, texto);
}

async function mostrarDetalleCurso() {
    const id = new URLSearchParams(location.search).get('id') || '';

    // Un id que no es un número no existe: ni se pregunta al servidor
    if (!/^\d+$/.test(id)) {
        mostrarNoEncontrado();
        return;
    }

    let curso;
    try {
        curso = await pedirApi('/api/cursos/' + id);
    } catch (error) {
        if (error.estado === 404) {
            mostrarNoEncontrado();
        } else {
            const texto = document.createElement('p');
            texto.textContent = 'No se ha podido cargar el curso. Inténtalo de nuevo más tarde.';
            contenedorDetalle.replaceChildren(texto);
        }
        return;
    }

    document.title = curso.nombre + ' | Centro de Formación';

    const titulo = document.createElement('h1');
    titulo.textContent = curso.nombre;
    contenedorDetalle.appendChild(titulo);

    if (curso.estado !== 'activo') {
        const insignia = document.createElement('span');
        insignia.className = 'badge bg-secondary mb-2';
        insignia.textContent = 'Inactivo';
        contenedorDetalle.appendChild(insignia);
    }

    const descripcion = document.createElement('p');
    descripcion.textContent = curso.descripcion;
    contenedorDetalle.appendChild(descripcion);

    const lista = document.createElement('dl');
    lista.className = 'row';
    agregarFilaDetalle(lista, 'Docente', curso.docente);
    agregarFilaDetalle(lista, 'Aula', curso.aula);
    agregarFilaDetalle(lista, 'Fechas', 'Del ' + formatearFecha(curso.fecha_inicio) + ' al ' + formatearFecha(curso.fecha_fin));
    agregarFilaDetalle(lista, 'Horario', curso.horario || 'Sin datos');
    agregarFilaDetalle(lista, 'Plazas', curso.plazas + ' (quedan ' + plazasLibres(curso) + ')');
    contenedorDetalle.appendChild(lista);

    const zonaMatricula = document.createElement('div');
    contenedorDetalle.appendChild(zonaMatricula);
    pintarMatricula(zonaMatricula, curso);
}

function plazasLibres(curso) {
    return Math.max(curso.plazas - curso.matriculas_activas, 0);
}

function crearParrafo(clase, texto) {
    const parrafo = document.createElement('p');
    parrafo.className = clase;
    parrafo.textContent = texto;
    return parrafo;
}

// Botón "Matricularme", solo para alumnos con sesión. Si ya está matriculado se le dice y se
// enlaza a Mis matrículas; si la tenía cancelada, el botón la reactiva.
async function pintarMatricula(zona, curso) {
    const sesion = await sincronizarSesion();
    if (!sesion || sesion.rol !== 'alumno') {
        if (!sesion) {
            const aviso = crearParrafo('text-muted', 'Para matricularte, ');
            const enlace = document.createElement('a');
            enlace.href = 'login.html';
            enlace.textContent = 'inicia sesión';
            aviso.append(enlace, ' con tu cuenta de alumno.');
            zona.replaceChildren(aviso);
        }
        return;
    }

    let mias;
    try {
        mias = await pedirApi('/api/matriculas/mias');
    } catch {
        return;
    }
    const matricula = mias.find((m) => m.id_curso === curso.id_curso);

    if (matricula && matricula.estado === 'activa') {
        const aviso = crearParrafo('alert alert-success', 'Estás matriculado en este curso. ');
        const enlace = document.createElement('a');
        enlace.href = 'mis-matriculas.html';
        enlace.textContent = 'Ver mis matrículas';
        aviso.append(enlace);
        zona.replaceChildren(aviso);
        return;
    }

    if (curso.estado !== 'activo') {
        zona.replaceChildren(crearParrafo('text-muted', 'Este curso no está activo y no admite matrículas.'));
        return;
    }
    if (plazasLibres(curso) === 0) {
        zona.replaceChildren(crearParrafo('text-muted', 'No quedan plazas en este curso.'));
        return;
    }

    const reactivar = matricula !== undefined;
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'btn btn-primary';
    boton.textContent = reactivar ? 'Volver a matricularme' : 'Matricularme';
    zona.replaceChildren(boton);
    if (reactivar) {
        zona.prepend(crearParrafo('text-muted', 'Cancelaste tu matrícula en este curso. Puedes volver a matricularte.'));
    }

    boton.addEventListener('click', async function () {
        const confirmado = await confirmar({
            titulo: reactivar ? 'Volver a matricularme' : 'Matricularme',
            mensaje: '¿Quieres matricularte en el curso ' + curso.nombre + '?',
            textoBoton: 'Matricularme'
        });
        if (!confirmado) return;

        boton.disabled = true;
        try {
            await pedirApi('/api/matriculas', { metodo: 'POST', datos: { id_curso: curso.id_curso } });
        } catch {
            boton.disabled = false;
            return;
        }
        mostrarAlerta('Te has matriculado en ' + curso.nombre + '.', 'success');
        contenedorDetalle.replaceChildren();
        mostrarDetalleCurso();
    });
}

mostrarDetalleCurso();
