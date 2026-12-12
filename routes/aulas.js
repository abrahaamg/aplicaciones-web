const express = require('express');
const servicioAulas = require('../servicios/aulas');
const { exigirAdmin } = require('./acceso');

const router = express.Router();

router.get('/', async (req, res, next) => {
    try {
        res.json(await servicioAulas.listarConCursos());
    } catch (error) {
        next(error);
    }
});

router.get('/:id', async (req, res, next) => {
    try {
        res.json(await servicioAulas.ver(req.params.id));
    } catch (error) {
        next(error);
    }
});

router.post('/', exigirAdmin, async (req, res, next) => {
    try {
        res.status(201).json(await servicioAulas.crear(req.body));
    } catch (error) {
        next(error);
    }
});

router.put('/:id', exigirAdmin, async (req, res, next) => {
    try {
        res.json(await servicioAulas.editar(req.params.id, req.body));
    } catch (error) {
        next(error);
    }
});

// DELETE no borra la fila: hace una baja lógica (estado inactivo) y se puede recuperar
router.delete('/:id', exigirAdmin, async (req, res, next) => {
    try {
        await servicioAulas.darDeBaja(req.params.id);
        res.json({ mensaje: 'Aula dada de baja.' });
    } catch (error) {
        next(error);
    }
});

module.exports = router;
