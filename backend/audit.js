const pool = require('../database/connection');

/**
 * Registra una acción realizada por un usuario autenticado.
 * El fallo del registro se reporta en el servidor, pero no revierte
 * una operación de negocio que ya fue completada.
 */
async function registrarActividad({
    idUsuario,
    accion,
    entidad = null,
    idEntidad = null,
    descripcion,
    estadoAnterior = null,
    estadoNuevo = null
}) {
    try {
        await pool.execute(
            `INSERT INTO registros_actividad
             (id_usuario, accion, entidad, id_entidad, descripcion,
              estado_anterior, estado_nuevo)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                idUsuario,
                accion,
                entidad,
                idEntidad,
                descripcion,
                estadoAnterior,
                estadoNuevo
            ]
        );
    } catch (error) {
        console.error('No se pudo guardar el registro de actividad:', error);
    }
}

module.exports = { registrarActividad };
