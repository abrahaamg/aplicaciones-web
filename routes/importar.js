// Rutas importar: cargar docentes, aulas y cursos desde ficheros JSON. Solo administración.

const express = require('express');
const servicioImportar = require('../servicios/importar');
const { exigirAdmin } = require('../middlewares/acceso');

const router = express.Router();

// El navegador lee los ficheros y manda { docentes: [...], aulas: [...], cursos: [...] }.
// Contesta con el resumen de lo insertado, actualizado y descartado, y los errores de cada registro.
router.post('/', exigirAdmin, async (req, res, next) => {
    try {
        res.json(await servicioImportar.importar(req.body));
    } catch (error) {
        next(error);
    }
});

module.exports = router;
