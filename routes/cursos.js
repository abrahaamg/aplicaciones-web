// Rutas cursos: consultar es público; crear, editar y borrar, solo administración

const express = require('express');
const servicioCursos = require('../servicios/cursos');
const { exigirAdmin } = require('../middlewares/acceso');

const router = express.Router();

router.get('/', async (req, res, next) => {
    try {
        res.json(await servicioCursos.listar());
    } catch (error) {
        next(error);
    }
});

router.get('/:id', async (req, res, next) => {
    try {
        res.json(await servicioCursos.ver(req.params.id));
    } catch (error) {
        next(error);
    }
});

router.post('/', exigirAdmin, async (req, res, next) => {
    try {
        res.status(201).json(await servicioCursos.crear(req.body));
    } catch (error) {
        next(error);
    }
});

router.put('/:id', exigirAdmin, async (req, res, next) => {
    try {
        res.json(await servicioCursos.editar(req.params.id, req.body));
    } catch (error) {
        next(error);
    }
});

router.delete('/:id', exigirAdmin, async (req, res, next) => {
    try {
        await servicioCursos.borrar(req.params.id);
        res.json({ mensaje: 'Curso borrado.' });
    } catch (error) {
        next(error);
    }
});

module.exports = router;
