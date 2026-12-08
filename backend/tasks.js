const express = require('express');
const pool = require('../database/connection');
const { registrarActividad } = require('./audit');
const {
    TIPOS_NOTIFICACION,
    notificarUsuarios,
    contenidoCambioEstado
} = require('./notificationService');

const router = express.Router();

const ESTADOS_TAREA = [
    'pendiente',
    'en_proceso',
    'completada'
];

const PRIORIDADES_TAREA = [
    'baja',
    'media',
    'alta'
];

// Verificar sesión
router.use((req, res, next) => {
    if (!req.session || !req.session.usuario) {
        return res.status(401).json({
            mensaje: 'Debes iniciar sesión.'
        });
    }

    next();
});

// Validar ID de la tarea
function validarId(req, res, next) {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            mensaje: 'Identificador inválido.'
        });
    }

    req.taskId = id;
    next();
}

// Validar fechas
function fechaValida(fecha) {
    if (fecha === null || fecha === '') {
        return true;
    }

    if (
        typeof fecha !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(fecha)
    ) {
        return false;
    }

    const date = new Date(`${fecha}T00:00:00Z`);

    return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === fecha
    );
}

// Validar información de la tarea
function validarTarea(body) {
    const {
        titulo,
        descripcion = '',
        estado = 'pendiente',
        prioridad = 'media',
        fecha_inicio = null,
        fecha_vencimiento = null,
        id_proyecto
    } = body || {};

    if (
        typeof titulo !== 'string' ||
        !titulo.trim() ||
        titulo.trim().length > 150
    ) {
        return {
            error: 'El título es obligatorio y debe tener máximo 150 caracteres.'
        };
    }

    if (typeof descripcion !== 'string') {
        return {
            error: 'La descripción no es válida.'
        };
    }

    if (!ESTADOS_TAREA.includes(estado)) {
        return {
            error: 'El estado de la tarea no es válido.'
        };
    }

    if (!PRIORIDADES_TAREA.includes(prioridad)) {
        return {
            error: 'La prioridad de la tarea no es válida.'
        };
    }

    const inicio = fecha_inicio || null;
    const vencimiento = fecha_vencimiento || null;
    const proyectoId = Number(id_proyecto);

    if (!fechaValida(inicio) || !fechaValida(vencimiento)) {
        return {
            error: 'Las fechas deben tener formato YYYY-MM-DD.'
        };
    }

    if (inicio && vencimiento && vencimiento < inicio) {
        return {
            error: 'La fecha de vencimiento no puede ser anterior a la fecha de inicio.'
        };
    }

    if (!Number.isInteger(proyectoId) || proyectoId <= 0) {
        return {
            error: 'El proyecto seleccionado no es válido.'
        };
    }

    return {
        data: {
            titulo: titulo.trim(),
            descripcion: descripcion.trim(),
            estado,
            prioridad,
            fecha_inicio: inicio,
            fecha_vencimiento: vencimiento,
            id_proyecto: proyectoId
        }
    };
}

// LISTAR TAREAS
router.get('/', async (req, res) => {
    try {
        const idUsuario = req.session.usuario.id_usuario;

        const [tareas] = await pool.execute(
            `SELECT
                t.id_tarea,
                t.titulo,
                t.descripcion,
                t.estado,
                t.prioridad,
                DATE_FORMAT(t.fecha_inicio, '%Y-%m-%d') AS fecha_inicio,
                DATE_FORMAT(t.fecha_vencimiento, '%Y-%m-%d') AS fecha_vencimiento,
                t.id_proyecto,
                t.id_creador,
                t.fecha_creacion,
                p.nombre AS nombre_proyecto
             FROM tareas t
             INNER JOIN proyectos p
                ON t.id_proyecto = p.id_proyecto
             WHERE p.id_usuario = ?
             ORDER BY t.fecha_creacion DESC`,
            [idUsuario]
        );

        if (tareas.length === 0) return res.json(tareas);

        const [asignaciones] = await pool.execute(
            `SELECT r.id_tarea, u.nombre
             FROM responsables r
             INNER JOIN usuarios u ON u.id_usuario = r.id_usuario
             INNER JOIN tareas t ON t.id_tarea = r.id_tarea
             INNER JOIN proyectos p ON p.id_proyecto = t.id_proyecto
             WHERE p.id_usuario = ?`,
            [idUsuario]
        );

        const responsablesPorTarea = new Map();
        for (const { id_tarea, nombre } of asignaciones) {
            if (!responsablesPorTarea.has(id_tarea)) responsablesPorTarea.set(id_tarea, []);
            responsablesPorTarea.get(id_tarea).push(nombre);
        }

        res.json(tareas.map(tarea => ({
            ...tarea,
            responsables: responsablesPorTarea.get(tarea.id_tarea) ?? []
        })));

    } catch (error) {
        console.error('Error al listar tareas:', error);

        res.status(500).json({
            mensaje: 'No se pudieron consultar las tareas.'
        });
    }
});

// Listar las tareas asignadas al usuario autenticado.
router.get('/asignadas', async (req, res) => {
    try {
        const idUsuario = req.session.usuario.id_usuario;
        const [tareas] = await pool.execute(
            `SELECT
                t.id_tarea,
                t.titulo,
                t.descripcion,
                t.estado,
                t.prioridad,
                DATE_FORMAT(t.fecha_inicio, '%Y-%m-%d') AS fecha_inicio,
                DATE_FORMAT(t.fecha_vencimiento, '%Y-%m-%d') AS fecha_vencimiento,
                t.id_proyecto,
                p.nombre AS nombre_proyecto,
                r.fecha_asignacion
             FROM responsables r
             INNER JOIN tareas t ON t.id_tarea = r.id_tarea
             INNER JOIN proyectos p ON p.id_proyecto = t.id_proyecto
             WHERE r.id_usuario = ?
             ORDER BY r.fecha_asignacion DESC, t.fecha_creacion DESC`,
            [idUsuario]
        );

        res.json(tareas);
    } catch (error) {
        console.error('Error al listar tareas asignadas:', error);
        res.status(500).json({
            mensaje: 'No se pudieron consultar las tareas asignadas.'
        });
    }
});

// CONSULTAR UNA TAREA
router.get('/:id', validarId, async (req, res) => {
    try {
        const idUsuario = req.session.usuario.id_usuario;

        const [tareas] = await pool.execute(
            `SELECT
                t.id_tarea,
                t.titulo,
                t.descripcion,
                t.estado,
                t.prioridad,
                DATE_FORMAT(t.fecha_inicio, '%Y-%m-%d') AS fecha_inicio,
                DATE_FORMAT(t.fecha_vencimiento, '%Y-%m-%d') AS fecha_vencimiento,
                t.id_proyecto,
                t.id_creador,
                t.fecha_creacion,
                p.nombre AS nombre_proyecto
             FROM tareas t
             INNER JOIN proyectos p
                ON t.id_proyecto = p.id_proyecto
             WHERE t.id_tarea = ? AND p.id_usuario = ?`,
            [req.taskId, idUsuario]
        );

        if (tareas.length === 0) {
            return res.status(404).json({
                mensaje: 'Tarea no encontrada.'
            });
        }

        res.json(tareas[0]);

    } catch (error) {
        console.error('Error al consultar tarea:', error);

        res.status(500).json({
            mensaje: 'No se pudo consultar la tarea.'
        });
    }
});

// CREAR TAREA
router.post('/', async (req, res) => {
    const validacion = validarTarea(req.body);

    if (validacion.error) {
        return res.status(400).json({
            mensaje: validacion.error
        });
    }

    try {
        const idUsuario = req.session.usuario.id_usuario;
        const t = validacion.data;

        // Verificar que el proyecto pertenezca al usuario
        const [proyectos] = await pool.execute(
            `SELECT id_proyecto
             FROM proyectos
             WHERE id_proyecto = ? AND id_usuario = ?`,
            [t.id_proyecto, idUsuario]
        );

        if (proyectos.length === 0) {
            return res.status(404).json({
                mensaje: 'Proyecto no encontrado.'
            });
        }

        // Insertar la tarea
        const [resultado] = await pool.execute(
            `INSERT INTO tareas
             (titulo, descripcion, estado, prioridad,
              fecha_inicio, fecha_vencimiento,
              id_proyecto, id_creador)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                t.titulo,
                t.descripcion,
                t.estado,
                t.prioridad,
                t.fecha_inicio,
                t.fecha_vencimiento,
                t.id_proyecto,
                idUsuario
            ]
        );

        await registrarActividad({
            idUsuario,
            accion: 'CREAR_TAREA',
            entidad: 'tarea',
            idEntidad: resultado.insertId,
            descripcion: `Se creó la tarea "${t.titulo}" en el proyecto ${t.id_proyecto}.`,
            estadoNuevo: t.estado
        });

        res.status(201).json({
            mensaje: 'Tarea creada correctamente.',
            id_tarea: resultado.insertId
        });

    } catch (error) {
        console.error('Error al crear tarea:', error);

        res.status(500).json({
            mensaje: 'No se pudo crear la tarea.'
        });
    }
});


// EDITAR TAREA
router.put('/:id', validarId, async (req, res) => {
    const validacion = validarTarea(req.body);

    if (validacion.error) {
        return res.status(400).json({
            mensaje: validacion.error
        });
    }

    try {
        const idUsuario = req.session.usuario.id_usuario;
        const t = validacion.data;

        // Verificar que la tarea pertenezca a un proyecto del usuario
        const [existentes] = await pool.execute(
            `SELECT t.id_tarea, t.estado, t.titulo
             FROM tareas t
             INNER JOIN proyectos p
                ON t.id_proyecto = p.id_proyecto
             WHERE t.id_tarea = ? AND p.id_usuario = ?`,
            [req.taskId, idUsuario]
        );

        if (existentes.length === 0) {
            return res.status(404).json({
                mensaje: 'Tarea no encontrada.'
            });
        }

        // Verificar que el proyecto destino pertenezca al usuario
        const [proyectos] = await pool.execute(
            `SELECT id_proyecto
             FROM proyectos
             WHERE id_proyecto = ? AND id_usuario = ?`,
            [t.id_proyecto, idUsuario]
        );

        if (proyectos.length === 0) {
            return res.status(404).json({
                mensaje: 'Proyecto no encontrado.'
            });
        }

        // Actualizar la tarea
        await pool.execute(
            `UPDATE tareas
             SET titulo = ?,
                 descripcion = ?,
                 estado = ?,
                 prioridad = ?,
                 fecha_inicio = ?,
                 fecha_vencimiento = ?,
                 id_proyecto = ?
             WHERE id_tarea = ?`,
            [
                t.titulo,
                t.descripcion,
                t.estado,
                t.prioridad,
                t.fecha_inicio,
                t.fecha_vencimiento,
                t.id_proyecto,
                req.taskId
            ]
        );

        const tareaExistente = existentes[0];
        if (tareaExistente.estado !== t.estado) {
            const [responsables] = await pool.execute(
                `SELECT id_usuario
                 FROM responsables
                 WHERE id_tarea = ? AND id_usuario <> ?`,
                [req.taskId, idUsuario]
            );
            await notificarUsuarios({
                idUsuarios: responsables.map(responsable => responsable.id_usuario),
                idTarea: req.taskId,
                tipo: TIPOS_NOTIFICACION.CAMBIO_ESTADO,
                contenido: contenidoCambioEstado(
                    tareaExistente.titulo,
                    tareaExistente.estado,
                    t.estado
                )
            });
        }

        res.json({
            mensaje: 'Tarea actualizada correctamente.'
        });

    } catch (error) {
        console.error('Error al editar tarea:', error);

        res.status(500).json({
            mensaje: 'No se pudo actualizar la tarea.'
        });
    }
});


// Actualizar prioridad y fechas de planificación.
router.patch('/:id/planificacion', validarId, async (req, res) => {
    const { prioridad, fecha_inicio, fecha_vencimiento } = req.body || {};

    if (
        !Object.prototype.hasOwnProperty.call(req.body || {}, 'prioridad') ||
        !Object.prototype.hasOwnProperty.call(req.body || {}, 'fecha_inicio') ||
        !Object.prototype.hasOwnProperty.call(req.body || {}, 'fecha_vencimiento')
    ) {
        return res.status(400).json({
            mensaje: 'Debes proporcionar la prioridad, fecha de inicio y fecha de vencimiento.'
        });
    }

    const inicio = fecha_inicio || null;
    const vencimiento = fecha_vencimiento || null;

    if (!PRIORIDADES_TAREA.includes(prioridad)) {
        return res.status(400).json({
            mensaje: 'La prioridad de la tarea no es válida.'
        });
    }

    if (!fechaValida(inicio) || !fechaValida(vencimiento)) {
        return res.status(400).json({
            mensaje: 'Las fechas deben tener formato YYYY-MM-DD.'
        });
    }

    if (inicio && vencimiento && vencimiento < inicio) {
        return res.status(400).json({
            mensaje: 'La fecha de vencimiento no puede ser anterior a la fecha de inicio.'
        });
    }

    try {
        const idUsuario = req.session.usuario.id_usuario;

        const [tareas] = await pool.execute(
            `SELECT t.id_tarea
             FROM tareas t
             INNER JOIN proyectos p
                ON t.id_proyecto = p.id_proyecto
             WHERE t.id_tarea = ? AND p.id_usuario = ?`,
            [req.taskId, idUsuario]
        );

        if (tareas.length === 0) {
            return res.status(404).json({
                mensaje: 'Tarea no encontrada.'
            });
        }

        await pool.execute(
            `UPDATE tareas t
             INNER JOIN proyectos p
                ON t.id_proyecto = p.id_proyecto
             SET t.prioridad = ?,
                 t.fecha_inicio = ?,
                 t.fecha_vencimiento = ?
             WHERE t.id_tarea = ? AND p.id_usuario = ?`,
            [prioridad, inicio, vencimiento, req.taskId, idUsuario]
        );

        res.json({
            mensaje: 'Planificación actualizada correctamente.',
            id_tarea: req.taskId,
            prioridad,
            fecha_inicio: inicio,
            fecha_vencimiento: vencimiento
        });
    } catch (error) {
        console.error('Error al actualizar planificación:', error);

        res.status(500).json({
            mensaje: 'No se pudo actualizar la planificación de la tarea.'
        });
    }
});

// Cambiar únicamente el estado, conservando los demás datos de la tarea.
router.patch('/:id/estado', validarId, async (req, res) => {
    const estado = req.body?.estado;
    if (!ESTADOS_TAREA.includes(estado)) {
        return res.status(400).json({ mensaje: 'El estado de la tarea no es válido.' });
    }

    try {
        const idUsuario = req.session.usuario.id_usuario;
        const [tareasEncontradas] = await pool.execute(
            `SELECT t.estado, t.titulo
             FROM tareas t
             INNER JOIN proyectos p ON t.id_proyecto = p.id_proyecto
             WHERE t.id_tarea = ? AND p.id_usuario = ?`,
            [req.taskId, idUsuario]
        );

        if (tareasEncontradas.length === 0) {
            return res.status(404).json({ mensaje: 'Tarea no encontrada.' });
        }

        const estadoAnterior = tareasEncontradas[0].estado;
        const tituloTarea = tareasEncontradas[0].titulo;

        if (estadoAnterior !== estado) {
            await pool.execute(
                `UPDATE tareas t
                 INNER JOIN proyectos p ON t.id_proyecto = p.id_proyecto
                 SET t.estado = ?
                 WHERE t.id_tarea = ? AND p.id_usuario = ?`,
                [estado, req.taskId, idUsuario]
            );

            const [responsables] = await pool.execute(
                `SELECT id_usuario
                 FROM responsables
                 WHERE id_tarea = ? AND id_usuario <> ?`,
                [req.taskId, idUsuario]
            );
            await notificarUsuarios({
                idUsuarios: responsables.map(responsable => responsable.id_usuario),
                idTarea: req.taskId,
                tipo: TIPOS_NOTIFICACION.CAMBIO_ESTADO,
                contenido: contenidoCambioEstado(tituloTarea, estadoAnterior, estado)
            });

            await registrarActividad({
                idUsuario,
                accion: 'CAMBIAR_ESTADO',
                entidad: 'tarea',
                idEntidad: req.taskId,
                descripcion: `Se cambió el estado de la tarea "${tituloTarea}" de ${estadoAnterior} a ${estado}.`,
                estadoAnterior,
                estadoNuevo: estado
            });
        }

        res.json({
            mensaje: estadoAnterior === estado
                ? 'La tarea ya tenía ese estado.'
                : 'Estado actualizado correctamente.',
            id_tarea: req.taskId,
            estado,
            estado_anterior: estadoAnterior
        });
    } catch (error) {
        console.error('Error al cambiar estado:', error);
        res.status(500).json({ mensaje: 'No se pudo actualizar el estado de la tarea.' });
    }
});

// ELIMINAR TAREA
router.delete('/:id', validarId, async (req, res) => {
    try {
        const idUsuario = req.session.usuario.id_usuario;

        const [resultado] = await pool.execute(
            `DELETE t
             FROM tareas t
             INNER JOIN proyectos p
                ON t.id_proyecto = p.id_proyecto
             WHERE t.id_tarea = ? AND p.id_usuario = ?`,
            [req.taskId, idUsuario]
        );

        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                mensaje: 'Tarea no encontrada.'
            });
        }

        res.json({
            mensaje: 'Tarea eliminada correctamente.'
        });

    } catch (error) {
        console.error('Error al eliminar tarea:', error);

        res.status(500).json({
            mensaje: 'No se pudo eliminar la tarea.'
        });
    }
});

module.exports = router;
