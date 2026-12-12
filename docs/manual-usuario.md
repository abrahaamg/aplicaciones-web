# Manual de usuario

Esta web permite ver los cursos, docentes y aulas del centro y matricularse en los cursos. Hay dos tipos de cuenta: alumno y administración. Para probarla, la contraseña de las dos cuentas de prueba es `Aula2026!`: `daniel.ruiz@cforma.test` es alumno y `laura.mendez@cforma.test` es administración.

## Sin iniciar sesión

Cualquiera puede ver los **cursos**, los **docentes** y las **aulas** desde el menú de arriba. En Cursos hay un buscador que filtra por nombre o descripción mientras escribes, y **Ver detalle** abre la ficha del curso.

![Catálogo de cursos](img/catalogo.jpg)

**Registrarse:** se rellenan nombre, apellidos, correo y una contraseña de al menos 8 caracteres, escrita dos veces. Las cuentas nuevas son de alumno y el correo no se puede repetir.

**Iniciar sesión:** correo y contraseña. El alumno entra en Mis matrículas y la administración en su panel. **Cerrar sesión** está en el menú.

![Inicio de sesión](img/login.jpg)

## Alumno

**Matricularse.** En la ficha de un curso, el botón **Matricularme** pide confirmación. No deja matricularse si el curso está inactivo, si no quedan plazas o si ya estás matriculado. Si habías cancelado ese curso, la matrícula se reactiva.

![Ficha de un curso](img/detalle-curso.jpg)

**Mis matrículas.** Muestra tus cursos con su estado, activa o cancelada. **Cancelar** pide confirmación y libera la plaza; la matrícula no se borra.

![Mis matrículas](img/mis-matriculas.jpg)

**Perfil.** Se puede cambiar el nombre y la contraseña (hay que poner la actual).

## Administración

La opción **Administración** del menú solo aparece con una cuenta de administración. Todo lo que se crea, cambia o da de baja pide confirmación antes.

**Dar de baja** no borra nada de la base: el registro se queda guardado, sale en la lista más apagado con la etiqueta **De baja** y se puede recuperar editándolo y poniendo su estado otra vez en activo.

![Panel de administración](img/admin-panel.jpg)

- **Cursos:** alta, edición y baja. Las plazas no pueden superar la capacidad del aula. Un curso con matrículas activas no se puede dar de baja: antes hay que cancelarlas.
- **Aulas:** alta, edición y baja. Un aula dada de baja conserva sus cursos, pero no se puede elegir para cursos nuevos.
- **Docentes:** alta, edición y baja, con foto a elegir entre las imágenes del proyecto. Un docente dado de baja conserva sus cursos, pero no se puede elegir para cursos nuevos.
- **Usuarios:** lista con buscador por nombre o correo. Se puede editar nombre, correo y rol, y activar o desactivar la cuenta. Un administrador no puede desactivarse a sí mismo y siempre tiene que quedar al menos uno activo.
- **Matrículas:** todas las matrículas, filtradas por curso o alumno. Se pueden cancelar, no borrar.
- **Estadísticas:** totales, cursos con más matriculados y ocupación de cursos y aulas.
- **Importar datos:** carga docentes, aulas y cursos desde ficheros JSON (hay ejemplos en la carpeta `datos/json`). Importar dos veces lo mismo no duplica nada.

![Administración de cursos](img/admin-cursos.jpg)

![Administración de docentes](img/admin-docentes.jpg)

![Administración de aulas](img/admin-aulas.jpg)

## Accesibilidad

En el menú hay un panel para elegir tema claro u oscuro, tamaño de letra, alto contraste y resaltar enlaces. En el móvil el menú se pliega en un botón. Todo se puede manejar con el teclado.
