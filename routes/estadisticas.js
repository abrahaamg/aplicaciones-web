const express = require('express');
const servicioEstadisticas = require('../servicios/estadisticas');
const { exigirAdmin } = require('../middlewares/acceso');

const router = express.Router();

router.get('/', exigirAdmin, async (req, res, next) => {
    try {
        res.json(await servicioEstadisticas.obtener());
    } catch (error) {
        next(error);
    }
});

module.exports = router;
