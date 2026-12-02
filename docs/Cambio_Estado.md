# Cambio de estado de tareas — Issue #7

Responsable: HERNANDEZ MARTINEZ ANGEL DANIEL.

## Uso

1. Iniciar sesión y abrir **Proyectos → Estados de tareas** (`/estados`).
2. Seleccionar una tarea de un proyecto propio.
3. Elegir Pendiente, En proceso o Finalizada y pulsar **Guardar estado**.
4. El estado actual cambia después de que el servidor confirma la operación.

La pantalla permite recargar las tareas y muestra mensajes si no existen tareas o falla la operación.

## API

`PATCH /api/tareas/:id/estado` requiere la sesión del propietario del proyecto.

```json
{ "estado": "en_proceso" }
```

| Estado visible | Valor de API y MySQL |
| --- | --- |
| Pendiente | `pendiente` |
| En proceso | `en_proceso` |
| Finalizada | `completada` |

Se conserva el ENUM del módulo de tareas; no se necesita migrar la base de datos.
Se permite seleccionar cualquiera de los tres estados. El issue no exige restringir retrocesos.
Solo se modifica `estado`; los demás campos y las asignaciones permanecen intactos.
El CRUD existente también valida estos mismos tres valores.

Respuesta exitosa (200):

```json
{ "mensaje": "Estado actualizado correctamente.", "id_tarea": 25, "estado": "en_proceso" }
```

- 400: identificador o estado inválido, incluido un estado ausente.
- 401: sesión ausente.
- 404: tarea inexistente o que pertenece a otro propietario.
- 500: no se pudo completar la actualización en la base de datos.

## Pruebas

Ejecutar `npm ci` y `npm test`.
`tests/estados.test.js` verifica Pendiente → En proceso → Finalizada, consulta posterior,
conservación de datos, valores inválidos, sesión, IDs, filtro de propietario y errores.
Las pruebas HTTP utilizan una base de datos simulada; no sustituyen una comprobación con MySQL real.

Para verificar con MySQL: configurar `.env` según la guía de instalación, iniciar con
`npm start`, usar una cuenta y tarea existentes, cambiar de Pendiente a En proceso y
después a Finalizada. Recargar la página y volver a seleccionar la tarea para confirmar
el estado guardado.
