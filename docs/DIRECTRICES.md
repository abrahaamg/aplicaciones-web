# Directrices del proyecto

Normas para que los dos trabajemos igual. Si el profe publica su propia estructura o su especificación de la API, **mandan las suyas** y se adapta esto.

## 1. Estructura

Seguimos la misma estructura que la plantilla del profe (`recurso-bootstrap`): `index.js` en la raíz, `routes/` y `public/`. La plantilla trae `views/` con EJS, pero no lo usamos: el enunciado pide que el navegador pida los datos con `fetch` y el servidor conteste en JSON.

```
aplicaciones-web/
├── index.js              arranque de Express
├── package.json
├── README.md             manual de instalación (entregable)
├── config/database.js    conexión a MariaDB (mariadb, .env) [bloque backend]
├── middlewares/          errores, ruta no encontrada y control de acceso (acceso.js)
├── routes/               recibe la petición y la pasa al servicio [bloque backend]
├── servicios/            valida datos y aplica las reglas         [bloque backend]
├── datos/                consultas SQL a MariaDB, una por tabla   [bloque backend]
├── db/aw_practica.sql    script oficial del profe, no se toca
├── db/aw_datos.sql       nuestros datos de prueba en INSERT
├── docs/                 directrices, manual de usuario, decisiones
└── public/               todo lo que se sirve tal cual al navegador
    ├── *.html            páginas (fase estática y JS)
    ├── css/              bootstrap.min.css, bootstrap-icons.min.css, fonts/, estilos.css
    ├── components/       navbar.html y footer.html, escritos una sola vez
    ├── js/               bootstrap.bundle.min.js, comun.js, components.js, un JS por página
    └── img/              logos, banner, favicon e iconos/, docentes/, alumnos/, aulas/, cursos/ (recortes de Asset Splitter)
```

Las carpetas marcadas `[bloque backend]` **no se crean hasta que toque**. No dejamos ficheros vacíos.

### Cómo evoluciona por fases

| Fase | Qué se hace | Dónde |
|---|---|---|
| 1. HTML + CSS | Páginas estáticas con Bootstrap. Navbar y footer en `components/`, cargados por `js/components.js`. | `public/*.html`, `public/components/`, `public/css/estilos.css` |
| 2. JS + DOM + formularios | Validación, eventos, accesibilidad, LocalStorage. | `public/js/<pagina>.js`, `public/js/comun.js` |
| 3. Fetch + JSON | Los datos se leen de JSON con `fetch`. | `public/js/` |
| 4. Backend | Express + MariaDB. Las páginas siguen en `public/` y piden los datos con `fetch` a la API (`/api/...`), que contesta en JSON. | `routes/`, `servicios/`, `datos/`, `config/`, `middlewares/` |

## 2. Nombres e idioma

- **Todo en español**: código, comentarios, interfaz y commits. Sin tildes ni ñ en nombres de ficheros ni variables (`matriculas`, no `matrículas`).
- **Ficheros**: en minúsculas y con guiones: `mis-matriculas.html`. Su JS se llama igual: `js/mis-matriculas.js`.
- **Páginas de administrador**: prefijo `admin-`: `admin-cursos.html`, `admin-docentes.html`...
- **JS**: variables y funciones en camelCase (`cargarCursos`, `idCurso`). Constantes en MAYUSCULAS (`CLAVE_PREFERENCIAS`).
- **CSS e ids de HTML**: minúsculas con guiones (`tarjeta-curso`, `form-registro`).
- **Excepción**: `password` se queda en inglés, como el `type="password"` del campo (`password`, `confirmar-password`, `error-password`).
- **Base de datos y JSON de la API**: snake_case, igual que el modelo E/R (`id_curso`, `fecha_inicio`).

## 3. HTML y Bootstrap

- Se parte siempre de `public/index.html` como plantilla: copiarla y cambiar solo el `<title>` y el `<main>`.
- El menú y el pie **no se copian**: están una sola vez en `components/navbar.html` y `components/footer.html`. Cada página solo lleva sus huecos, `<div id="navbar"></div>` y `<div id="footer"></div>`, y el script `js/components.js`, que los rellena y resalta en el menú la página actual. Para cambiar el menú se toca solo `navbar.html`.
- Como el menú se carga con `fetch`, hay que abrir la web con `npm start` (http://localhost:3000). Con doble clic en el HTML sale sin menú.
- Bootstrap es la **5.1.3** (la del profe), en local. Nada de CDN. Ojo: la documentación de la 5.3 trae cosas que aquí no existen (`data-bs-theme`, `bg-body-tertiary`).
- No se toca `bootstrap.min.css`. Lo nuestro va en `css/estilos.css`.
- Etiquetas semánticas: `header`, `nav`, `main`, `footer`. Un solo `h1` por página.
- Migas de pan (`breadcrumb`) dentro del `<main>`, no en la cabecera.
- Usar componentes de Bootstrap: grid, cards, tablas, formularios, alertas, **modales** (para altas, ediciones y confirmaciones) e iconos (`<i class="bi bi-..." aria-hidden="true"></i>`).

## 4. JavaScript de cliente

- Orden de scripts al final del `body`: `bootstrap.bundle.min.js`, luego `comun.js`, luego `components.js`, luego el de la página.
- `comun.js` solo lleva lo que usan todas las páginas (preferencias de accesibilidad, mostrar alertas, confirmar con modal, llamar a la API).
- `const` y `let`, nunca `var`.
- Eventos con `addEventListener`. Nada de `onclick` en el HTML.
- Para pintar datos del usuario, `textContent` o `createElement`, no `innerHTML`.
- Las peticiones a la API se hacen siempre con `pedirApi(url, { metodo, datos })` de `comun.js`, dentro de `try/catch`. Si el servidor contesta con error, `pedirApi` ya enseña su mensaje con una alerta de Bootstrap y lanza el error; en el `catch` la página solo deshace lo suyo (volver a activar un botón, por ejemplo).
- Antes de crear, editar, borrar o cancelar algo se pide confirmación con `confirmar({ titulo, mensaje, textoBoton, tipo })` de `comun.js`. Abre un modal de Bootstrap y devuelve una promesa: `if (!(await confirmar({ ... }))) return;`.

## 5. Formularios

1. Primero los atributos HTML5: `required`, `type="email"`, `minlength`...
2. Después validación en JS en el `submit` con `preventDefault()`. El error se pone junto al campo (`is-invalid` + `invalid-feedback`), con texto, no solo con color.

   El mensaje va justo debajo de su campo, con la clase `invalid-feedback` y sin `style`. Bootstrap lo esconde solo:

   ```html
   <input type="text" id="nombre" class="form-control" maxlength="50" required>
   <div class="invalid-feedback">Escribe tu nombre (máximo 50 caracteres).</div>
   ```

   En el JS no se toca el mensaje, solo el campo. Si el campo tiene la clase `is-invalid`, Bootstrap enseña el mensaje y pone el borde rojo:

   ```js
   const nombre = document.getElementById('nombre');
   if (nombre.value.trim() === '' || nombre.value.length > 50) {
       nombre.classList.add('is-invalid');     // sale el mensaje
   } else {
       nombre.classList.remove('is-invalid');  // se esconde
   }
   ```
3. Y **se vuelve a validar en el servidor**, siempre.
- Cada campo con su `<label for="...">`.
- Las contraseñas nunca se guardan en `localStorage` ni `sessionStorage`.

## 6. Accesibilidad

- Panel en un modal que se abre con el botón "Accesibilidad" del menú, en cualquier página (está en `components/navbar.html` y lo prepara `components.js`). Tiene tema (claro, oscuro o como el sistema), tamaño de letra (normal, grande, muy grande), alto contraste, resaltar enlaces y un botón para restablecer. Cada cambio se aplica y se guarda al momento.
- Se guarda en `localStorage` con la clave `preferencias`, por ejemplo `{ "tema": "oscuro", "fuente": "grande", "contraste": true, "enlaces": false }`. `comun.js` lo lee (lo que falte o venga raro se queda por defecto) y lo aplica al cargar cada página poniendo clases en `<html>` (`tema-oscuro`, `alto-contraste`, `fuente-grande`, `fuente-muy-grande`, `resaltar-enlaces`).
- Los colores van en variables de `estilos.css` (`--color-fondo`, `--color-texto`...). Si se usa un componente de Bootstrap nuevo con colores fijos, hay que comprobar que se lea con tema oscuro y con alto contraste.
- Todo usable con teclado y con el foco visible.
- `alt` en todas las imágenes (vacío si es decorativa).

## 7. API REST (bloque backend)

Respuestas en JSON. Errores con la forma `{ "error": "mensaje" }`.
Códigos: 200/201 ok, 400 datos mal, 401 sin sesión, 403 sin permiso, 404 no existe, 409 rompe una regla de negocio.

- `routes/index.js` monta cada recurso bajo `/api` con una línea: `router.use('/cursos', require('./cursos'))`.
- Para contestar un error se lanza `throw errorHttp(409, 'No quedan plazas en este curso.')` (de `middlewares/errores.js`). El middleware de errores, el último de `index.js`, lo convierte en `{ "error": "..." }` con ese código. Cualquier otro error (MariaDB, un fallo del código) sale en la terminal y el usuario solo ve un 500 con un mensaje general.
- Una ruta que no existe contesta 404 en JSON.
- Express 4 no recoge solo los errores de las funciones `async`: cada ruta lleva `try { ... } catch (error) { next(error); }`.
- **Control de acceso** (`middlewares/acceso.js`). Toda ruta que no sea pública lleva su middleware delante; el rol sale siempre de `req.session.usuario`, nunca de lo que mande el navegador. Que el menú oculte un botón no protege nada.
  - `exigirSesion`: sin sesión contesta 401. Para lo de "con sesión" o "alumno" de la tabla de abajo; si además hay que distinguir alumno o admin, se mira `req.session.usuario.rol` en el servicio.
  - `exigirAdmin`: sin sesión 401 y si no es admin 403. Para todo lo de "admin" y para las rutas que escriben de cursos, docentes y aulas.
  - Se pone en la ruta, no en `routes/index.js`, para ver en cada línea quién puede llamarla:

    ```js
    const { exigirAdmin } = require('../middlewares/acceso');
    router.get('/', async (req, res, next) => { ... });              // público
    router.post('/', exigirAdmin, async (req, res, next) => { ... }); // solo admin
    ```
  - Las páginas privadas también se comprueban en el servidor (`protegerPaginas`, en `index.js` antes de `express.static`): `admin.html` y las `admin-*.html` solo admin, `mis-matriculas.html` solo alumno y `perfil.html` cualquiera con sesión. Sin sesión se va al login y con otro rol, a la portada. Una página `admin-` nueva queda protegida sola; cualquier otra página privada nueva se añade a `PAGINAS_PRIVADAS`.

| Recurso | Endpoints | Quién |
|---|---|---|
| Auth | `POST /api/auth/registro`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/sesion` | público / con sesión |
| Perfil | `GET /api/perfil`, `PUT /api/perfil` (el email no se cambia) | con sesión |
| Usuarios | `GET /api/usuarios`, `GET /api/usuarios/:id`, `PUT /api/usuarios/:id`, `PATCH /api/usuarios/:id/estado` | admin |
| Cursos | `GET /api/cursos`, `GET /api/cursos/:id`, `POST`, `PUT /:id`, `DELETE /:id` | GET todos, resto admin |
| Docentes | igual que cursos. `DELETE` da 409 si tiene cursos | igual |
| Aulas | igual que cursos. `DELETE` da 409 si tiene cursos | igual |
| Matrículas | `GET /api/matriculas/mias`, `POST /api/matriculas`, `PATCH /api/matriculas/:id/cancelar`, `GET /api/matriculas` | alumno las suyas / admin todas |
| Importar | `POST /api/importar/:entidad` (docentes, aulas, cursos), devuelve `{ insertados, actualizados, descartados, errores }` | admin |
| Estadísticas | `GET /api/estadisticas` | admin |

- Cada recurso se reparte en tres ficheros, cada uno con un trabajo:
  - `routes/cursos.js`: solo dice qué URL llama a qué función. Sin lógica.
  - `servicios/cursos.js`: valida lo que llega y aplica las reglas.
  - `datos/cursos.js`: las consultas SQL a la tabla, siempre parametrizadas. Nada más.
- Las reglas de negocio se comprueban en el servicio: plazas, matrícula duplicada, curso activo, usuario inactivo no entra.
- Cancelar una matrícula **no la borra**: pone `estado = 'cancelada'`. Si el alumno se vuelve a matricular, se reactiva esa misma fila.
- Las tablas son las de `db/aw_practica.sql` del profe y no se cambian: ni columnas, ni tipos, ni relaciones.
- Contraseñas con hash (`bcryptjs`), nunca en claro.

## 8. Tablero de tareas

Todo el trabajo está en el tablero: https://github.com/users/abrahaamg/projects/1 (vista **Board**). Cada tarjeta es una tarea (issue) con su responsable.

| Columna | Significa | Quién la mueve |
|---|---|---|
| **Por hacer** | Nadie ha empezado | Sola, al crear la tarea |
| **En curso** | La estoy haciendo | **Tú, a mano**, al empezar |
| **Hecho** | Terminada y con PR abierto, falta que el otro la revise | Sola, al abrir el PR con `Closes #N` |
| **Validado** | El otro la ha revisado y está en `main` | Sola, al fusionar el PR |

El flujo de una tarea, por ejemplo la #5:

1. Mueve la tarjeta a **En curso**.
2. Crea tu rama: `git checkout -b feat/registro`.
3. Trabaja y haz commits.
4. Sube la rama (`git push -u origin feat/registro`) y abre el PR en GitHub. En la descripción escribe `Closes #5`. La tarjeta pasa sola a **Hecho**.
5. El otro revisa el PR. Si está bien, lo fusiona y la tarjeta pasa sola a **Validado**.

Lo único que se mueve a mano es **En curso**. Si se te olvida, el otro no sabe que estás con ello.

## 9. Git

- `main` siempre tiene que arrancar.
- Una rama por funcionalidad: `feat/catalogo-cursos`, `fix/validacion-registro`.
- Un PR por rama, y **siempre contra `main`**. No se apilan PR sobre otras ramas: si una funcionalidad depende de otra, se espera a que la primera esté fusionada y entonces se crea la rama desde `main`.
- Al fusionar un PR se borra su rama (botón **Delete branch**).
- Antes de empezar: `git pull`.
- Se fusiona a `main` con un Pull Request que **revisa el otro**. En la defensa el profe elige a uno de los dos al azar, así que los dos tenemos que conocer todo el código.
- **Excepción, arreglos pequeños**: si el PR solo corrige un error menor (una errata, un enlace roto, un icono, una etiqueta mal escrita), lo puede fusionar el mismo que lo ha hecho, sin esperar al otro. Se avisa por el grupo con el enlace del PR para que el otro lo vea.
- Commits pequeños, en español y en imperativo, con prefijo: `feat: añade filtro por estado en el catálogo`, `fix: corrige validación del email`, `style: ajusta tarjetas de cursos`, `docs: actualiza manual`.
- En cada microhito, una etiqueta: `git tag hito-1` y `git push --tags`.
- Nunca se sube `node_modules` (ya está en `.gitignore`).

## 10. Pendiente de decidir

- **Imágenes de cursos y docentes**: de momento se guarda solo la ruta en la base de datos. En los cursos, el servidor solo acepta un fichero que ya exista en `public/img/cursos/` (regla 8 del SQL del profe: nada de rutas elegidas por el cliente).
- **Borrar docentes/aulas o marcarlos inactivos**: el modelo tiene campo de estado, hay que decidir cuál usamos.
