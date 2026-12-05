const express = require('express');
const path = require('path');
const morgan = require('morgan');
const session = require('express-session');
const { comprobarConexion } = require('./config/database');
const noEncontrado = require('./middlewares/no-encontrado');
const { manejarErrores } = require('./middlewares/errores');
const { protegerPaginas } = require('./middlewares/acceso');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
    secret: 'centro-formacion',
    resave: false,
    saveUninitialized: false
}));

// protegerPaginas va antes para que las páginas privadas no se sirvan sin sesión
app.use(protegerPaginas);
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api', require('./routes'));

app.use(noEncontrado);
app.use(manejarErrores);

app.listen(PORT, () => {
    console.log(`Centro de Formación en http://localhost:${PORT}`);
    comprobarConexion();
});
