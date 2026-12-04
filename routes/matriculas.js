// Rutas matrículas del alumno: las suyas, matricularse y cancelar. Todas con sesión; que sea
// un alumno activo lo mira servicios/matriculas.js. El alumno sale siempre de req.session.usuario.
// Administración ve todas las matrículas y puede cancelarlas, nunca borrarlas.

const express = require('express');
const servicioMatriculas = require('../servicios/matriculas');
const { exigirSesion, exigirAdmin } = require('../middlewares/acceso');

const router = express.Router();

router.get('/', exigirAdmin, async (req, res, next) => {
    try {
        res.json(await servicioMatriculas.listarTodas(req.query));
    } catch (error) {
        next(error);
    }
});

router.patch('/admin/:id/cancelar', exigirAdmin, async (req, res, next) => {
    try {
        await servicioMatriculas.cancelarComoAdmin(req.params.id);
        res.json({ mensaje: 'Matrícula cancelada.' });
    } catch (error) {
        next(error);
    }
});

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
