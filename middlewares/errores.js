
function errorHttp(estado, mensaje) {
    const error = new Error(mensaje);
    error.estado = estado;
    return error;
}

// Va el último en index.js. Los errores sin código (MariaDB, bugs) salen en la terminal y el usuario ve un 500 genérico
function manejarErrores(error, req, res, next) {
    if (res.headersSent) {
        return next(error);
    }

    // JSON mal formado
    if (error.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'Los datos enviados no son un JSON válido.' });
    }

    // cuerpo de más de 100 KB
    if (error.type === 'entity.too.large') {
        return res.status(413).json({ error: 'Los datos enviados son demasiado grandes.' });
    }

    if (!error.estado || error.estado >= 500) {
        console.error(error);
        return res.status(500).json({ error: 'Ha ocurrido un error en el servidor. Inténtalo más tarde.' });
    }

    res.status(error.estado).json({ error: error.message });
}

module.exports = { errorHttp, manejarErrores };
