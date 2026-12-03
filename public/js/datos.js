// Ayudas para pintar los datos de los cursos. Los cursos, docentes y aulas llegan del
// servidor con pedirApi (comun.js); aquí solo está lo que comparten las páginas que los enseñan.
// Se carga después de comun.js y antes del JS de cada página que use cursos.

// De '2026-11-16' a '16/11/2026'
function formatearFecha(texto) {
    return texto.split('-').reverse().join('/');
}

// Pasa a minúsculas y quita las tildes, para comparar textos sin fijarse en ellas
// ("programacion" y "Programación" cuentan como lo mismo)
function normalizarTexto(texto) {
    return String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
