const contenedor = document.getElementById('estadisticas');
const CURSOS_EN_GRAFICA = 5;

const accesoPermitido = esAdmin();
if (!accesoPermitido) {
    if (leerSesion() === null) {
        irAlLogin();
    } else {
        location.replace('index.html');
    }
}

function crearElemento(etiqueta, clase, texto) {
    const elemento = document.createElement(etiqueta);
    elemento.className = clase;
    if (texto !== undefined) elemento.textContent = texto;
    return elemento;
}

// La barra es decorativa: el número va siempre escrito al lado
function crearBarra(porcentaje) {
    const fondo = crearElemento('div', 'barra-estadistica');
    fondo.setAttribute('aria-hidden', 'true');
    const barra = crearElemento('div', 'barra-estadistica-valor');
    barra.style.width = Math.min(porcentaje, 100) + '%';
    fondo.append(barra);
    return fondo;
}

function crearSeccion(titulo) {
    const seccion = crearElemento('section', 'mt-5');
    seccion.append(crearElemento('h2', 'h4 mb-3', titulo));
    return seccion;
}

function pintarTotales(totales) {
    const datos = [
        ['Alumnos', totales.alumnos, 'bi-people'],
        ['Cursos', totales.cursos, 'bi-journal-bookmark'],
        ['Docentes', totales.docentes, 'bi-person-workspace'],
        ['Aulas', totales.aulas, 'bi-door-open'],
        ['Matrículas activas', totales.matriculas_activas, 'bi-journal-check'],
        ['Matrículas canceladas', totales.matriculas_canceladas, 'bi-journal-x']
    ];

    const lista = crearElemento('ul', 'row row-cols-2 row-cols-md-3 row-cols-lg-6 g-3 list-unstyled');
    datos.forEach(([nombre, valor, icono]) => {
        const tarjeta = crearElemento('div', 'card h-100 text-center');
        const cuerpo = crearElemento('div', 'card-body');
        const icon = crearElemento('i', 'bi ' + icono + ' fs-3');
        icon.setAttribute('aria-hidden', 'true');
        cuerpo.append(icon, crearElemento('p', 'fs-2 fw-bold mb-0', String(valor)), crearElemento('p', 'mb-0', nombre));
        tarjeta.append(cuerpo);
        const elemento = crearElemento('li', 'col');
        elemento.append(tarjeta);
        lista.append(elemento);
    });

    const seccion = crearSeccion('Totales');
    seccion.append(lista);
    return seccion;
}

function pintarGrafica(cursos) {
    const seccion = crearSeccion('Cursos con más matriculados');
    const primeros = cursos.slice(0, CURSOS_EN_GRAFICA);
    const maximo = Math.max(...primeros.map((curso) => curso.matriculados), 1);

    const lista = crearElemento('ol', 'list-unstyled grafica-cursos');
    primeros.forEach((curso) => {
        const fila = crearElemento('li', 'mb-3');
        const texto = crearElemento('div', 'd-flex justify-content-between');
        texto.append(crearElemento('span', '', curso.nombre),
            crearElemento('span', 'fw-bold', curso.matriculados + (curso.matriculados === 1 ? ' alumno' : ' alumnos')));
        fila.append(texto, crearBarra(curso.matriculados * 100 / maximo));
        lista.append(fila);
    });

    seccion.append(lista);
    return seccion;
}

function pintarTabla(titulo, columnas, filas) {
    const seccion = crearSeccion(titulo);
    const tabla = crearElemento('table', 'table align-middle');
    const cabecera = document.createElement('thead');
    const filaCabecera = document.createElement('tr');
    columnas.forEach((nombre) => {
        const celda = crearElemento('th', '', nombre);
        celda.scope = 'col';
        filaCabecera.append(celda);
    });
    cabecera.append(filaCabecera);

    const cuerpo = document.createElement('tbody');
    filas.forEach(([nombre, inactivo, valores, ocupacion]) => {
        const fila = document.createElement('tr');
        const celdaNombre = document.createElement('th');
        celdaNombre.scope = 'row';
        celdaNombre.append(nombre);
        if (inactivo) {
            celdaNombre.append(' ', crearElemento('span', 'badge bg-secondary', inactivo));
        }
        fila.append(celdaNombre, ...valores.map((valor) => crearElemento('td', '', String(valor))));

        const celdaOcupacion = crearElemento('td', 'celda-ocupacion');
        if (ocupacion === null) {
            celdaOcupacion.textContent = 'Sin cursos activos';
        } else {
            celdaOcupacion.append(crearElemento('span', '', ocupacion + ' %'), crearBarra(ocupacion));
        }
        fila.append(celdaOcupacion);
        cuerpo.append(fila);
    });

    tabla.append(cabecera, cuerpo);
    const envoltorio = crearElemento('div', 'table-responsive');
    envoltorio.append(tabla);
    seccion.append(envoltorio);
    return seccion;
}

function pintarEstadisticas({ totales, cursos, aulas }) {
    const ocupacionCursos = pintarTabla('Ocupación de los cursos', ['Curso', 'Matriculados', 'Plazas', 'Ocupación'],
        cursos.map((curso) => [curso.nombre, curso.estado !== 'activo' && 'Inactivo',
            [curso.matriculados, curso.plazas], curso.ocupacion]));

    const ocupacionAulas = pintarTabla('Ocupación de las aulas', ['Aula', 'Cursos activos', 'Matriculados', 'Capacidad', 'Ocupación'],
        aulas.map((aula) => [aula.nombre, aula.estado !== 'activa' && 'Inactiva',
            [aula.cursos, aula.matriculados, aula.capacidad], aula.ocupacion]));
    ocupacionAulas.append(crearElemento('p', 'small text-muted',
        'Un aula la usan varios cursos en distintos horarios: su ocupación es la media de lo llena que está en cada uno de sus cursos activos.'));

    contenedor.replaceChildren(pintarTotales(totales), pintarGrafica(cursos), ocupacionCursos, ocupacionAulas);
    contenedor.removeAttribute('aria-busy');
}

async function cargarEstadisticas() {
    try {
        pintarEstadisticas(await pedirApi('/api/estadisticas'));
    } catch {
        contenedor.replaceChildren();
        contenedor.removeAttribute('aria-busy');
    }
}

if (accesoPermitido) {
    cargarEstadisticas();
}
