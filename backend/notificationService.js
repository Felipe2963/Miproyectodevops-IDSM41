const pool = require('../database/connection');

const TIPOS_NOTIFICACION = {
    ASIGNACION: 'asignacion',
    CAMBIO_ESTADO: 'cambio_estado',
    MENCION: 'mencion',
    VENCIMIENTO: 'vencimiento'
};

async function notificarUsuarios({ idUsuarios, idTarea, tipo, contenido }) {
    const destinatarios = [...new Set(idUsuarios)]
        .filter(id => Number.isInteger(id) && id > 0);

    if (destinatarios.length === 0) {
        return;
    }

    const valores = destinatarios.flatMap(id => [id, idTarea, tipo, contenido]);
    const filas = destinatarios.map(() => '(?, ?, ?, ?)').join(', ');

    await pool.execute(
        `INSERT INTO notificaciones (id_usuario, id_tarea, tipo, contenido)
         VALUES ${filas}`,
        valores
    );
}

function contenidoAsignacion(titulo) {
    return `Tienes una tarea asignada: "${titulo}".`;
}

function contenidoCambioEstado(titulo, estadoAnterior, estadoNuevo) {
    return `La tarea "${titulo}" cambió de estado de ${estadoAnterior} a ${estadoNuevo}.`;
}

function contenidoMencion(titulo, comentario) {
    return `Te mencionaron en un comentario de la tarea "${titulo}": ${comentario}`;
}

function contenidoVencimiento(titulo, fechaVencimiento, diasParaVencer) {
    let avisoFecha;
    if (diasParaVencer > 0) {
        avisoFecha = `vence mañana (${fechaVencimiento})`;
    } else if (diasParaVencer === 0) {
        avisoFecha = `vence hoy (${fechaVencimiento})`;
    } else {
        avisoFecha = `venció el ${fechaVencimiento}`;
    }

    return `La tarea "${titulo}" ${avisoFecha} y aún no está completada.`;
}

module.exports = {
    TIPOS_NOTIFICACION,
    notificarUsuarios,
    contenidoAsignacion,
    contenidoCambioEstado,
    contenidoMencion,
    contenidoVencimiento
};
