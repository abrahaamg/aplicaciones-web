const estadisticas = require('../datos/estadisticas');

async function obtener() {
    const [totales, cursos, aulas] = await Promise.all([
        estadisticas.totales(),
        estadisticas.ocupacionCursos(),
        estadisticas.ocupacionAulas()
    ]);
    return { totales, cursos, aulas };
}

module.exports = { obtener };
