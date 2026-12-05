// El usuario sale siempre de la sesión: así nadie toca el perfil de otro

const express = require('express');
const servicioPerfil = require('../servicios/perfil');
const { exigirSesion } = require('../middlewares/acceso');

const router = express.Router();

router.use(exigirSesion);

router.get('/', async (req, res, next) => {
    try {
        res.json(await servicioPerfil.obtener(req.session.usuario.id_usuario));
    } catch (error) {
        next(error);
    }
});

router.put('/', async (req, res, next) => {
    try {
        const perfil = await servicioPerfil.cambiarNombre(req.session.usuario.id_usuario, req.body);
        // el menú lee el nombre de la sesión
        req.session.usuario.nombre = perfil.nombre;
        res.json(perfil);
    } catch (error) {
        next(error);
    }
});

router.put('/password', async (req, res, next) => {
    try {
        await servicioPerfil.cambiarPassword(req.session.usuario.id_usuario, req.body);
        res.json({ mensaje: 'Contraseña cambiada.' });
    } catch (error) {
        next(error);
    }
});

module.exports = router;
