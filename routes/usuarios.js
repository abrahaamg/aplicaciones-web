// No hay borrado: los usuarios se desactivan

const express = require('express');
const servicioUsuarios = require('../servicios/usuarios');
const { exigirAdmin } = require('../middlewares/acceso');

const router = express.Router();

router.get('/', exigirAdmin, async (req, res, next) => {
    try {
        res.json(await servicioUsuarios.listar(req.query.buscar));
    } catch (error) {
        next(error);
    }
});

router.put('/:id', exigirAdmin, async (req, res, next) => {
    try {
        const usuario = await servicioUsuarios.editar(req.session.usuario, req.params.id, req.body);
        // si se edita a sí mismo, se actualiza la sesión
        if (usuario.id_usuario === req.session.usuario.id_usuario) {
            req.session.usuario.nombre = usuario.nombre;
            req.session.usuario.correo = usuario.email;
        }
        res.json(usuario);
    } catch (error) {
        next(error);
    }
});

router.patch('/:id/estado', exigirAdmin, async (req, res, next) => {
    try {
        res.json(await servicioUsuarios.cambiarEstado(req.session.usuario, req.params.id, req.body));
    } catch (error) {
        next(error);
    }
});

module.exports = router;
