// Funciones para pintar fechas y comparar textos, compartidas por las páginas de cursos

function formatearFecha(texto) {
    return texto.split('-').reverse().join('/');
}

function normalizarTexto(texto) {
    return String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
