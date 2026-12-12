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

async function comprobarConexion() {
    try {
        await pool.query('SELECT 1');
        console.log('Conectado a MariaDB');
    } catch (error) {
        console.error('No se pudo conectar a MariaDB: ' + error.message);
        console.error('Revisa que XAMPP tenga MySQL arrancado, que datos/aw_practica.sql y datos/aw_datos.sql estén importados y los datos de .env.');
    }
}

module.exports = { pool, comprobarConexion };
