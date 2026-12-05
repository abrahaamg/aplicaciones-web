function formatearFecha(texto) {
    return texto.split('-').reverse().join('/');
}

function normalizarTexto(texto) {
    return String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
