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
    agregarFilaDetalle(lista, 'Plazas', curso.plazas);
    contenedorDetalle.appendChild(lista);
}

mostrarDetalleCurso();
