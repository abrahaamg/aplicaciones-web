// Rutas perfil: ver y cambiar los datos de quien tiene la sesión iniciada.
// El usuario sale siempre de req.session.usuario, así nadie puede tocar el perfil de otro.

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
        // La sesión también guarda el nombre (lo lee /api/auth/sesion para pintar el menú)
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
