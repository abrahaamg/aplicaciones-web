// Pool de conexiones a MariaDB. Los datos de conexión vienen del .env

const mariadb = require('mariadb');

const pool = mariadb.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,
    dateStrings: true,
    bigIntAsNumber: true,
    insertIdAsNumber: true,
    connectionLimit: 10
});

// Avisa por consola si MariaDB no está arrancado
async function comprobarConexion() {
    try {
        await pool.query('SELECT 1');
        console.log('Conectado a MariaDB');
    } catch (error) {
        console.error('No se pudo conectar a MariaDB: ' + error.message);
        console.error('Revisa que XAMPP tenga MySQL arrancado, que db/aw_practica.sql y db/aw_datos.sql estén importados y los datos de .env.');
    }
}

module.exports = { pool, comprobarConexion };
