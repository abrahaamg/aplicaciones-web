# Manual de usuario

Centro de Formación: web para consultar los cursos, docentes y aulas del centro y matricularse en los cursos. Hay dos tipos de cuenta: **alumno** y **administración**.

Los usuarios de prueba (contraseña `Aula2026!` en los dos) son `daniel.ruiz@cforma.test` (alumno) y `laura.mendez@cforma.test` (administración).

## Contenido

1. [Lo que puede hacer cualquier visitante](#1-lo-que-puede-hacer-cualquier-visitante)
2. [Lo que puede hacer el alumno](#2-lo-que-puede-hacer-el-alumno)
3. [Lo que puede hacer la administración](#3-lo-que-puede-hacer-la-administración)
4. [Accesibilidad, móvil y teclado](#4-accesibilidad-móvil-y-teclado)

---

## 1. Lo que puede hacer cualquier visitante

Sin iniciar sesión se pueden ver el **catálogo de cursos**, los **docentes** y las **aulas**, desde el menú de arriba.

### Registrarse

En **Registrarse** se rellenan nombre, apellidos, correo y contraseña (mínimo 8 caracteres, escrita dos veces). Los campos con error se marcan en rojo con un mensaje. Un correo ya registrado no se puede repetir. Las cuentas nuevas son siempre de alumno.

![Formulario de registro](img/registro.jpg)

### Iniciar sesión

En **Iniciar sesión** se escriben el correo y la contraseña. Si la cuenta está desactivada, no deja entrar y lo dice. Al entrar, el alumno va a Mis matrículas y la administración al panel de administración. **Cerrar sesión** está en el menú.

![Inicio de sesión](img/login.jpg)

### Catálogo de cursos

En **Cursos** salen todos los cursos con su docente, aula, fechas y plazas. El buscador filtra por nombre o descripción mientras se escribe. Los cursos inactivos salen en gris y no admiten matrícula. **Ver detalle** abre la ficha del curso.

![Catálogo de cursos](img/catalogo.jpg)

---

## 2. Lo que puede hacer el alumno

### Matricularse en un curso

En la ficha de un curso aparece el botón **Matricularme** (solo con sesión de alumno). Al pulsarlo hay que confirmar. La matrícula se rechaza, con un mensaje, si:

- el curso no está activo,
- ya no quedan plazas,
- ya estás matriculado en ese curso.

Si antes cancelaste la matrícula de ese curso, al volver a matricularte se **reactiva** la misma matrícula, con la fecha de hoy.

![Ficha de un curso con el botón Matricularme](img/detalle-curso.jpg)

### Mis matrículas

**Mis matrículas** (menú) lista tus cursos, con fechas, horario, fecha de matrícula y estado (**Activa** o **Cancelada**), las activas primero. El botón **Cancelar** pide confirmación y deja la matrícula como cancelada: no se borra, y libera la plaza. Un alumno solo ve y cancela sus propias matrículas.

![Mis matrículas](img/mis-matriculas.jpg)

### Perfil

En **Perfil** (menú) se ven los datos de la cuenta y se puede **cambiar el nombre** y **cambiar la contraseña** (hay que escribir la actual y la nueva, de al menos 8 caracteres).

![Perfil](img/perfil.jpg)

---

## 3. Lo que puede hacer la administración

La opción **Administración** del menú solo aparece con una cuenta de administración. Un alumno que escriba la dirección a mano vuelve a la portada.

El **panel** tiene una tarjeta por sección. Todas las altas, cambios y borrados piden confirmación en una ventana antes de hacerse.

![Panel de administración](img/admin-panel.jpg)

### Cursos

Alta, edición y borrado de cursos: nombre, descripción, docente, aula, fechas, horario, plazas, imagen y estado. Las plazas no pueden superar la capacidad del aula. Un curso con matrículas no se borra: se desactiva.

![Administración de cursos](img/admin-cursos.jpg)

### Aulas

Alta, edición y borrado de aulas: nombre, edificio, planta, capacidad, equipamiento y estado. Un aula con cursos no se puede borrar: el botón de la papelera ofrece **desactivarla**.

![Administración de aulas](img/admin-aulas.jpg)

### Docentes

**Añadir docente** abre un formulario con nombre, correo, especialidad, teléfono, foto (a elegir entre las imágenes del proyecto) y estado. **Editar** en una tarjeta carga ese docente en el mismo formulario. El correo no se puede repetir. Un docente con cursos no se puede borrar: se ofrece **desactivarlo**.

![Administración de docentes](img/admin-docentes.jpg)

### Usuarios

Lista de usuarios con nombre, correo, rol, fecha de registro y estado. El buscador filtra por nombre o correo. **Editar** cambia nombre, correo y rol. **Desactivar** impide que el usuario entre (sus matrículas se conservan) y **Activar** lo devuelve. Los usuarios no se borran, y la web nunca muestra contraseñas.

Dos protecciones: un administrador **no puede desactivarse ni quitarse el rol a sí mismo**, y siempre tiene que quedar al menos un administrador activo.

![Administración de usuarios](img/admin-usuarios.jpg)

### Matrículas

Lista de todas las matrículas con alumno, curso, fecha y estado. Se puede filtrar por curso y por alumno (nombre o correo); **Limpiar** quita los filtros. **Cancelar** pide confirmación y deja la matrícula como cancelada. No se pueden borrar.

![Administración de matrículas](img/admin-matriculas.jpg)

### Estadísticas

Totales de alumnos, cursos, docentes, aulas y matrículas (activas y canceladas), los cursos con más matriculados y la ocupación de cursos y aulas. La ocupación solo cuenta las matrículas activas.

![Estadísticas](img/admin-estadisticas.jpg)

### Importar datos

Carga docentes, aulas y cursos desde ficheros JSON (hay ejemplos en la carpeta `db/json`). Si un id ya existe se actualiza y si no se crea, así que importar dos veces el mismo fichero no duplica nada.

![Importar datos](img/admin-importar.jpg)

---

## 4. Accesibilidad, móvil y teclado

- **Panel de accesibilidad**: en el menú, para cambiar el tema (claro, oscuro o automático), el tamaño de letra, el alto contraste y resaltar los enlaces. Se guarda en el navegador.
- **Móvil**: en pantallas pequeñas el menú se pliega en el botón de tres rayas, las tarjetas pasan a una columna y las tablas se desplazan de lado dentro de su cuadro sin mover la página.
- **Teclado**: todo se maneja con el tabulador y Enter. El primer enlace de cada página es **Saltar al contenido**, que se ve al tabular y salta el menú. El elemento con el foco se resalta con un borde grueso.
