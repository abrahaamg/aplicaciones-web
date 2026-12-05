// Rutas usuarios administracion

const express = require('express');
const servicioUsuarios = require('../servicios/usuarios');
const { exigirAdmin } = require('../middlewares/acceso');

const router = express.Router();

router.get('/', exigirAdmin, async (req, res, next) => {
    try {
        res.json(await servicioUsuarios.listar());
    } catch (error) {
        next(error);
    }
});

module.exports = router;
