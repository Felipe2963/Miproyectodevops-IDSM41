# API REST de proyectos

Usamos la API para consultar y administrar los proyectos de la cuenta autenticada. Las peticiones con cuerpo se envían como JSON con `Content-Type: application/json`.

## Abrir una sesión

Envía `POST /api/auth/login` con los campos `correo` y `password` de un usuario local. Reutiliza la cookie de sesión en las peticiones a proyectos. Sin sesión, la API responde con HTTP 401.

## Operaciones

| Método y ruta | Resultado esperado |
| --- | --- |
| `GET /api/proyectos` | 200 con la lista de proyectos de la cuenta. |
| `POST /api/proyectos` | 201 con el `id_proyecto` del registro nuevo. |
| `GET /api/proyectos/{id}` | 200 con los datos del proyecto indicado. |
| `PUT /api/proyectos/{id}` | 200 tras actualizar los datos del proyecto. |
| `DELETE /api/proyectos/{id}` | 200 tras eliminar el proyecto. |

Para crear un proyecto, envía `{"nombre":"Entrega DevOps","descripcion":"Descripcion inicial"}`. Guarda el `id_proyecto` devuelto y consulta el registro. Para editarlo, envía el nombre y la nueva descripción mediante PUT y vuelve a consultar el mismo ID. Después de borrarlo, la consulta de ese ID debe devolver 404. Un POST sin nombre devuelve 400.

## Ejecutar las pruebas

Desde la raíz del proyecto, ejecuta las pruebas de proyectos en PowerShell:

```powershell
npm.cmd test -- tests/projects.test.js
```

Las pruebas usan una base de datos simulada. Verifican el CRUD, el rechazo de peticiones sin sesión (401), los datos inválidos (400) y la consulta de un proyecto no disponible (404). También forman parte de la suite habitual de `npm test`.
