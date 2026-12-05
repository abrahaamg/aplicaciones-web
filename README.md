# Centro de Formación

Práctica obligatoria de Aplicaciones Web, curso 2026/27. Plataforma web para gestionar los cursos, docentes, aulas y matrículas de un centro de formación.

- **Alumnos**: ven el catálogo, se matriculan, cancelan y reactivan matrículas y editan su perfil.
- **Administración**: gestiona cursos, docentes, aulas, usuarios y matrículas, ve estadísticas e importa datos desde JSON.

**Stack:** HTML5, CSS3, JavaScript, Bootstrap 5.1.3 y Bootstrap Icons · Node.js + Express · MariaDB (XAMPP).

Documentación en `docs/`:

- [Manual de usuario](docs/manual-usuario.md), con capturas.
- [Directrices del proyecto](docs/DIRECTRICES.md): normas de trabajo del equipo.
- [Notas de los laboratorios](docs/notas-laboratorios.md).

## Manual de instalación

### Requisitos

- **Node.js 20.6 o superior** (se necesita para leer el fichero `.env`). Se comprueba con `node -v`.
- **XAMPP** con MariaDB (MySQL en el panel de XAMPP) y phpMyAdmin.

### Pasos

1. Descomprimir el proyecto (o clonar el repositorio) y abrir una terminal en su carpeta.
2. Instalar las dependencias:

   ```
   npm install
   ```

3. Copiar `.env.example` como `.env`:

   ```
   copy .env.example .env
   ```

   (En Linux o macOS: `cp .env.example .env`.) Lleva los datos de conexión a MariaDB, que por defecto son los de XAMPP: servidor `localhost`, usuario `root` sin contraseña y base `aw_practica`. Si tu MariaDB usa otros, se cambian en el `.env`. También lleva `SESSION_SECRET`, el texto con el que se firma la sesión: sin él, el servidor no arranca (en el `.env.example` ya viene uno de ejemplo). El `.env` no se sube a GitHub ni se incluye en la entrega.

4. Abrir el **panel de control de XAMPP** y arrancar **MySQL** (Start). Tiene que ponerse en verde.
5. Abrir phpMyAdmin (http://localhost/phpmyadmin), pestaña **Importar**, y cargar los dos ficheros de `db/` **en este orden**:
   1. `db/aw_practica.sql`: el script oficial del profe. Crea la base `aw_practica` y sus tablas. No se modifica.
   2. `db/aw_datos.sql`: los datos de prueba (usuarios, docentes, aulas, cursos y matrículas).

   Para empezar de cero, se borra la base `aw_practica` en phpMyAdmin y se vuelven a importar los dos.
6. Arrancar el servidor:

   ```
   npm start
   ```

   En la terminal tiene que salir `Centro de Formación en http://localhost:3000` y `Conectado a MariaDB`. Para desarrollar, `npm run dev` lo reinicia solo al guardar.
7. Abrir http://localhost:3000

### Usuarios de prueba

Los carga `db/aw_datos.sql`. Todos los usuarios tienen la contraseña `Aula2026!`.

| Rol | Correo |
|---|---|
| Administración | `laura.mendez@cforma.test` |
| Alumno | `daniel.ruiz@cforma.test` |

### Si algo falla

| Síntoma | Causa y solución |
|---|---|
| `No se pudo conectar a MariaDB` al arrancar | MySQL no está arrancado en XAMPP, o el `.env` tiene otro usuario, contraseña o puerto. |
| `Unknown database 'aw_practica'` | No se ha importado `db/aw_practica.sql`. |
| `Falta SESSION_SECRET en el .env` | El `.env` no tiene esa línea. Copiar de nuevo `.env.example` como `.env`. |
| `node: bad option: --env-file` | Node es anterior a la 20.6. Actualizar Node. |
| `EADDRINUSE` | El puerto 3000 está ocupado. Cerrar la otra aplicación o añadir `PORT=3001` al `.env`. |
| La página sale sin menú | Se ha abierto el HTML con doble clic. Hay que abrirlo desde http://localhost:3000. |

## Estructura del proyecto

```
aplicaciones-web/
├── index.js              servidor (Node.js + Express): sesión, ficheros estáticos y API
├── package.json          nombre del proyecto, librerías y comandos (npm start, npm run dev)
├── .env.example          datos de conexión a MariaDB; se copia como .env
├── config/database.js    conexión a MariaDB, la usa todo el servidor
├── middlewares/          control de acceso (sesión y rol), errores en JSON y ruta no encontrada
├── routes/               rutas de la API (/api/...): reciben la petición y la pasan al servicio
├── servicios/            validación de los datos y reglas de negocio
├── datos/                consultas SQL a MariaDB, una por tabla
├── db/                   aw_practica.sql (tablas, del profe), aw_datos.sql (datos de prueba) y json/ (ejemplos para importar)
├── public/               lo que se manda al navegador
│   ├── *.html            páginas; las de administración empiezan por admin
│   ├── css/              Bootstrap, Bootstrap Icons y estilos.css
│   ├── components/       menú y pie, escritos una sola vez
│   ├── js/               un JS por página, más comun.js (sesión, avisos y peticiones a la API) y components.js
│   └── img/              logo, iconos y las imágenes de cursos, docentes, aulas y alumnos
└── docs/                 manual de usuario, directrices y notas de los laboratorios
```

Cada petición sigue el mismo camino: la página llama a la API con `fetch`, la **ruta** comprueba el acceso, el **servicio** valida y aplica las reglas, y **datos** hace la consulta SQL. Quién es el usuario y su rol salen siempre de la sesión del servidor, nunca de lo que envíe el navegador.

## Seguridad

- Contraseñas guardadas con bcrypt. Ninguna respuesta de la API las devuelve.
- Las páginas y rutas de administración solo las abre una cuenta de administración activa.
- Todas las consultas SQL llevan parámetros, y el servidor valida todo aunque el formulario ya lo haya hecho.
- Las matrículas se hacen en una transacción para que dos alumnos a la vez no se lleven la última plaza.
