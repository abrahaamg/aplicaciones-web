// Rutas matrículas del alumno: las suyas, matricularse y cancelar. Todas con sesión; que sea
// un alumno activo lo mira servicios/matriculas.js. El alumno sale siempre de req.session.usuario.

const express = require('express');
const servicioMatriculas = require('../servicios/matriculas');
const { exigirSesion } = require('../middlewares/acceso');

const router = express.Router();

router.get('/mias', exigirSesion, async (req, res, next) => {
    try {
        res.json(await servicioMatriculas.listarMias(req.session.usuario));
    } catch (error) {
        next(error);
    }
});

router.post('/', exigirSesion, async (req, res, next) => {
    try {
        const matricula = await servicioMatriculas.matricular(req.session.usuario, req.body);
        res.status(matricula.reactivada ? 200 : 201).json(matricula);
    } catch (error) {
        next(error);
    }
});

router.patch('/:id/cancelar', exigirSesion, async (req, res, next) => {
    try {
        await servicioMatriculas.cancelar(req.session.usuario, req.params.id);
        res.json({ mensaje: 'Matrícula cancelada.' });
    } catch (error) {
        next(error);
    }
});

module.exports = router;
