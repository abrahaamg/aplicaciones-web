// Cifras de la portada: se cuentan a partir de los datos del servidor, no se escriben a mano.

async function mostrarCifras() {
    let cursos, docentes, aulas;
    try {
        [cursos, docentes, aulas] = await Promise.all([
            pedirApi('/api/cursos'),
            pedirApi('/api/docentes'),
            pedirApi('/api/aulas')
        ]);
    } catch {
        return;
    }

    const abiertos = cursos.filter(function (curso) { return curso.estado === 'activo'; });
    const plazas = abiertos.reduce(function (total, curso) { return total + curso.plazas; }, 0);

    document.getElementById('cifra-docentes').textContent = docentes.filter(function (d) { return d.activo; }).length;
    document.getElementById('cifra-aulas').textContent = aulas.filter(function (a) { return a.estado === 'activa'; }).length;
    document.getElementById('cifra-cursos').textContent = abiertos.length;
    document.getElementById('cifra-plazas').textContent = plazas;
}

mostrarCifras();
