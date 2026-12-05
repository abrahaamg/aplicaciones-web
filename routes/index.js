// Cada parte tiene su fichero en routes y se añade aquí asi
// router.use('/cursos', require('./cursos'));

const express = require('express');

const router = express.Router();

router.use('/auth', require('./auth'));
router.use('/aulas', require('./aulas'));
router.use('/cursos', require('./cursos'));
router.use('/docentes', require('./docentes'));
router.use('/estadisticas', require('./estadisticas'));
router.use('/importar', require('./importar'));
router.use('/matriculas', require('./matriculas'));
router.use('/perfil', require('./perfil'));
router.use('/usuarios', require('./usuarios'));

module.exports = router;
