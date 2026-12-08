const express = require('express');
const pool = require('../database/connection');

const router = express.Router();

router.use((req, res, next) => {
    if (!req.session?.usuario) {
        return res.status(401).json({ mensaje: 'Debes iniciar sesión.' });
    }
    next();
});

// Cada usuario consulta únicamente su propio historial.
router.get('/', async (req, res) => {
    try {
        const [registros] = await pool.execute(
            `SELECT
                r.id_registro,
                r.accion,
                r.entidad,
                r.id_entidad,
                r.descripcion,
                r.estado_anterior,
                r.estado_nuevo,
                r.fecha_registro,
                u.nombre AS nombre_usuario
             FROM registros_actividad r
             INNER JOIN usuarios u ON u.id_usuario = r.id_usuario
             WHERE r.id_usuario = ?
             ORDER BY r.fecha_registro DESC
             LIMIT 200`,
            [req.session.usuario.id_usuario]
        );
        res.json(registros);
    } catch (error) {
        console.error('Error al consultar el historial:', error);
        res.status(500).json({ mensaje: 'No se pudo consultar el historial de actividades.' });
    }
});

module.exports = router;
