// Solo admin

const express = require('express');
const servicioImportar = require('../servicios/importar');
const { exigirAdmin } = require('../middlewares/acceso');

const router = express.Router();

router.post('/', exigirAdmin, async (req, res, next) => {
    try {
        res.json(await servicioImportar.importar(req.body));
    } catch (error) {
        next(error);
    }
});

module.exports = router;
