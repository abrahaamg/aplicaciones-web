# Centro de Formación

Aplicación web para consultar los cursos, docentes y aulas de un centro de formación y matricularse en los cursos. Hay cuentas de alumno y de administración. Está hecha con Node.js y Express en el servidor, MariaDB como base de datos y HTML, CSS, JavaScript y Bootstrap 5.1.3 en el navegador.

## Qué hace falta

- **Node.js 20.6 o superior** (`node -v` dice la versión).
- **XAMPP** con MariaDB y phpMyAdmin.
- Un navegador.

## Instalación

1. Descomprimir el proyecto y abrir una terminal dentro de la carpeta.
2. Instalar las librerías:

   ```
   npm install
   ```

3. Comprobar el fichero `.env`. Ya trae los datos de XAMPP (servidor `localhost`, usuario `root` sin contraseña y base `aw_practica`) y el texto con el que se firma la sesión (`SESSION_SECRET`). Solo hay que tocarlo si tu MariaDB es distinta. Si faltara, se copia `.env.example` como `.env`.
4. Abrir XAMPP y arrancar **MySQL**.
5. Entrar en http://localhost/phpmyadmin, ir a **Importar** y cargar estos dos ficheros de la carpeta `datos`, en este orden:
   1. `aw_practica.sql` (crea la base `aw_practica` y las tablas).
   2. `aw_datos.sql` (datos de prueba: usuarios, docentes, aulas, cursos y matrículas).

   Para volver a empezar de cero se borra la base `aw_practica` y se importan otra vez los dos.

## Ponerla en marcha

```
npm start
```

En la terminal tiene que salir `Centro de Formación en http://localhost:3000` y `Conectado a MariaDB`. Después se abre http://localhost:3000 en el navegador.

## Usuarios de prueba

La contraseña de los dos es `Aula2026!`.

| Rol | Correo |
|---|---|
| Administración | `laura.mendez@cforma.test` |
| Alumno | `daniel.ruiz@cforma.test` |

## Si algo falla

| Qué pasa | Qué hacer |
|---|---|
| `No se pudo conectar a MariaDB` | MySQL no está arrancado en XAMPP, o el `.env` tiene otro usuario, contraseña o puerto. |
| `Unknown database 'aw_practica'` | Falta importar `aw_practica.sql`. |
| `Falta SESSION_SECRET en el .env` | Copiar `.env.example` como `.env`. |
| `node: bad option: --env-file` | Node es anterior a la 20.6: hay que actualizarlo. |
| `EADDRINUSE` | El puerto 3000 está ocupado. Cerrar lo que lo usa o poner `PORT=3001` en el `.env`. |
| La página sale sin menú | Se ha abierto el HTML con doble clic. Hay que entrar por http://localhost:3000. |

## Carpetas

- `index.js`: arranque del servidor.
- `routes/`, `servicios/`, `datos/`: la API (la conexión a MariaDB está en `datos/database.js`). La ruta recibe la petición y comprueba el acceso, y el servicio valida, aplica las reglas y hace las consultas SQL.
- `public/`: lo que ve el navegador (páginas, estilos, scripts e imágenes).
- `datos/`: scripts SQL y los JSON de ejemplo para importar.
