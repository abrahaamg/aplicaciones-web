const express = require('express');

const router = express.Router();

router.use('/auth', require('./auth'));
router.use('/aulas', require('./aulas'));
router.use('/cursos', require('./cursos'));
router.use('/docentes', require('./docentes'));
router.use('/estadisticas', require('./estadisticas'));
router.use('/importar', require('./importar'));
router.use('/matriculas', require('./matriculas'));
router.use('/perfil', require('./perfil'));
router.use('/usuarios', require('./usuarios'));

function noEncontrado(req, res) {
    res.status(404).json({ error: 'No existe la ruta ' + req.method + ' ' + req.originalUrl + '.' });
}

function manejarErrores(error, req, res, next) {
    if (res.headersSent) {
        return next(error);
    }

    if (error.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'Los datos enviados no son un JSON válido.' });
    }

    if (error.type === 'entity.too.large') {
        return res.status(413).json({ error: 'Los datos enviados son demasiado grandes.' });
    }

    if (!error.estado || error.estado >= 500) {
        console.error(error);
        return res.status(500).json({ error: 'Ha ocurrido un error en el servidor. Inténtalo más tarde.' });
    }

    res.status(error.estado).json({ error: error.message });
}

module.exports = { router, noEncontrado, manejarErrores };
