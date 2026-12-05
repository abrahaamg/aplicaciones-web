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

// El secreto de la sesión está en el .env (copia de .env.example), no en el código
if (!process.env.SESSION_SECRET) {
    console.error('Falta SESSION_SECRET en el .env. Copia .env.example como .env y vuelve a arrancar.');
    process.exit(1);
}

app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
    secret: process.env.SESSION_SECRET,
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
