const express = require('express');
const pool = require('../database/connection');
const {
    TIPOS_NOTIFICACION,
    notificarUsuarios,
    contenidoVencimiento
} = require('./notificationService');

const router = express.Router();

router.use((req, res, next) => {
    if (!req.session?.usuario) {
        return res.status(401).json({ mensaje: 'Debes iniciar sesión.' });
    }
    next();
});

router.get('/', async (req, res) => {
    try {
        const idUsuario = req.session.usuario.id_usuario;
        const [tareasPorVencer] = await pool.execute(
            `SELECT
                t.id_tarea,
                t.titulo,
                DATE_FORMAT(t.fecha_vencimiento, '%Y-%m-%d') AS fecha_vencimiento,
                DATEDIFF(t.fecha_vencimiento, CURDATE()) AS dias_para_vencer
             FROM responsables r
             INNER JOIN tareas t ON t.id_tarea = r.id_tarea
             WHERE r.id_usuario = ?
               AND t.estado <> 'completada'
               AND t.fecha_vencimiento <= DATE_ADD(CURDATE(), INTERVAL 1 DAY)
               AND NOT EXISTS (
                   SELECT 1
                   FROM notificaciones n
                   WHERE n.id_usuario = r.id_usuario
                     AND n.id_tarea = t.id_tarea
                     AND n.tipo = ?
                     AND n.fecha_creacion >= CURDATE()
                     AND n.fecha_creacion < DATE_ADD(CURDATE(), INTERVAL 1 DAY)
               )`,
            [idUsuario, TIPOS_NOTIFICACION.VENCIMIENTO]
        );

        for (const tarea of tareasPorVencer) {
            await notificarUsuarios({
                idUsuarios: [idUsuario],
                idTarea: tarea.id_tarea,
                tipo: TIPOS_NOTIFICACION.VENCIMIENTO,
                contenido: contenidoVencimiento(
                    tarea.titulo,
                    tarea.fecha_vencimiento,
                    tarea.dias_para_vencer
                )
            });
        }

        const [conteos] = await pool.execute(
            `SELECT COUNT(*) AS contador_no_leidas
             FROM notificaciones
             WHERE id_usuario = ? AND leida = 0`,
            [idUsuario]
        );
        const [notificaciones] = await pool.execute(
            `SELECT id_notificacion, id_tarea, tipo, contenido, leida, fecha_creacion
             FROM notificaciones
             WHERE id_usuario = ?
             ORDER BY fecha_creacion DESC, id_notificacion DESC
             LIMIT 100`,
            [idUsuario]
        );

        res.json({
            contador_no_leidas: Number(conteos[0]?.contador_no_leidas || 0),
            notificaciones
        });
    } catch (error) {
        console.error('Error al consultar notificaciones:', error);
        if (error.code === 'ER_NO_SUCH_TABLE') {
            return res.status(503).json({
                mensaje: 'Faltan las tablas de notificaciones. Ejecuta database/migration_notificaciones.sql en MySQL.'
            });
        }
        res.status(500).json({ mensaje: 'No se pudieron consultar las notificaciones.' });
    }
});

router.patch('/:id/leida', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ mensaje: 'Identificador de notificación inválido.' });
    }

    try {
        const idUsuario = req.session.usuario.id_usuario;
        const [existentes] = await pool.execute(
            `SELECT id_notificacion
             FROM notificaciones
             WHERE id_notificacion = ? AND id_usuario = ?`,
            [id, idUsuario]
        );
        if (existentes.length === 0) {
            return res.status(404).json({ mensaje: 'Notificación no encontrada.' });
        }

        await pool.execute(
            `UPDATE notificaciones
             SET leida = 1
             WHERE id_notificacion = ? AND id_usuario = ?`,
            [id, idUsuario]
        );
        const [conteos] = await pool.execute(
            `SELECT COUNT(*) AS contador_no_leidas
             FROM notificaciones
             WHERE id_usuario = ? AND leida = 0`,
            [idUsuario]
        );

        res.json({
            mensaje: 'Notificación marcada como leída.',
            contador_no_leidas: Number(conteos[0]?.contador_no_leidas || 0)
        });
    } catch (error) {
        console.error('Error al marcar notificación como leída:', error);
        if (error.code === 'ER_NO_SUCH_TABLE') {
            return res.status(503).json({
                mensaje: 'Faltan las tablas de notificaciones. Ejecuta database/migration_notificaciones.sql en MySQL.'
            });
        }
        res.status(500).json({ mensaje: 'No se pudo actualizar la notificación.' });
    }
});

module.exports = router;
