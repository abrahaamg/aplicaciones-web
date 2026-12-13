const express = require('express');
const servicioDocentes = require('../servicios/docentes');
const { exigirAdmin } = require('./acceso');

const router = express.Router();

router.get('/', async (req, res, next) => {
    try {
        res.json(await servicioDocentes.listarConCursos());
    } catch (error) {
        next(error);
    }
});

router.get('/fotos', exigirAdmin, (req, res, next) => {
    try {
        res.json(servicioDocentes.listarFotos());
    } catch (error) {
        next(error);
    }
});

router.get('/:id', exigirAdmin, async (req, res, next) => {
    try {
        res.json(await servicioDocentes.ver(req.params.id));
    } catch (error) {
        next(error);
    }
});

router.post('/', exigirAdmin, async (req, res, next) => {
    try {
        res.status(201).json(await servicioDocentes.crear(req.body));
    } catch (error) {
        next(error);
    }
});

router.put('/:id', exigirAdmin, async (req, res, next) => {
    try {
        res.json(await servicioDocentes.editar(req.params.id, req.body));
    } catch (error) {
        next(error);
    }
});

// DELETE no borra la fila: hace una baja lógica (estado inactivo) y se puede recuperar
router.delete('/:id', exigirAdmin, async (req, res, next) => {
    try {
        await servicioDocentes.darDeBaja(req.params.id);
        res.json({ mensaje: 'Docente dado de baja.' });
    } catch (error) {
        next(error);
    }
});

module.exports = router;
