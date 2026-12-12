function errorHttp(estado, mensaje) {
    const error = new Error(mensaje);
    error.estado = estado;
    return error;
}

module.exports = { errorHttp };
