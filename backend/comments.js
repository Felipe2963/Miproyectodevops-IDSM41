const express = require('express');
const pool = require('../database/connection');
const {
    TIPOS_NOTIFICACION,
    notificarUsuarios,
    contenidoMencion
} = require('./notificationService');

const router = express.Router();

router.use((req, res, next) => {
    if (!req.session?.usuario) {
        return res.status(401).json({ mensaje: 'Debes iniciar sesión.' });
    }
    next();
});

const tareasVisibles = `FROM tareas t
    JOIN proyectos p ON p.id_proyecto = t.id_proyecto`;
const acceso = `(p.id_usuario = ? OR EXISTS (
    SELECT 1 FROM responsables r WHERE r.id_tarea = t.id_tarea AND r.id_usuario = ?
))`;

function atender(operacion) {
    return async (req, res) => {
        try {
            const usuario = req.session.usuario.id_usuario;
            await operacion(req, res, usuario);
        } catch (error) {
            console.error('Error al gestionar comentarios:', error);
            res.status(500).json({ mensaje: 'No se pudo completar la operación de comentarios.' });
        }
    };
}

const listaTareas = atender(async (req, res, usuario) => {
    const [tareas] = await pool.execute(
        `SELECT t.id_tarea, t.titulo, p.nombre AS nombre_proyecto
         ${tareasVisibles} WHERE ${acceso} ORDER BY p.nombre, t.titulo, t.id_tarea`,
        [usuario, usuario]
    );
    res.json(tareas);
});

router.get('/comentarios/disponibles', listaTareas);

function validarIdTarea(req, res, next) {
    const idTarea = Number(req.params.id);
    if (!Number.isSafeInteger(idTarea) || idTarea <= 0) {
        return res.status(400).json({ mensaje: 'Identificador de tarea inválido.' });
    }
    req.idTarea = idTarea;
    next();
}

async function obtenerTareaAccesible(idTarea, idUsuario) {
    const [tareas] = await pool.execute(
        `SELECT t.id_tarea, t.titulo
         FROM tareas t
         INNER JOIN proyectos p ON p.id_proyecto = t.id_proyecto
         WHERE t.id_tarea = ?
           AND (
               p.id_usuario = ?
               OR EXISTS (
                   SELECT 1 FROM responsables r
                   WHERE r.id_tarea = t.id_tarea AND r.id_usuario = ?
               )
           )`,
        [idTarea, idUsuario, idUsuario]
    );
    return tareas[0];
}

function obtenerCorreosMencionados(comentario) {
    const correos = new Set();
    const patron = /@([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/gi;
    let coincidencia;

    while ((coincidencia = patron.exec(comentario)) !== null) {
        correos.add(coincidencia[1].toLowerCase());
    }

    return [...correos];
}

router.get('/:id/comentarios', validarIdTarea, async (req, res) => {
    try {
        const tarea = await obtenerTareaAccesible(
            req.idTarea,
            req.session.usuario.id_usuario
        );
        if (!tarea) {
            return res.status(404).json({ mensaje: 'Tarea no encontrada.' });
        }

        const [comentarios] = await pool.execute(
            `SELECT c.id_comentario, c.id_tarea, c.id_usuario, u.nombre,
                    c.contenido, c.fecha_comentario, u.nombre AS autor,
                    c.fecha_comentario AS fecha_publicacion, (c.id_usuario = ?) AS propio
             FROM comentarios c
             INNER JOIN usuarios u ON u.id_usuario = c.id_usuario
             WHERE c.id_tarea = ?
             ORDER BY c.fecha_comentario DESC, c.id_comentario DESC
             LIMIT 100`,
            [req.session.usuario.id_usuario, req.idTarea]
        );
        res.json(comentarios);
    } catch (error) {
        console.error('Error al consultar comentarios:', error);
        res.status(500).json({ mensaje: 'No se pudieron consultar los comentarios.' });
    }
});

router.post('/:id/comentarios', validarIdTarea, async (req, res) => {
    const contenido = req.body?.contenido;
    if (typeof contenido !== 'string' || !contenido.trim() || contenido.trim().length > 2000) {
        return res.status(400).json({
            mensaje: 'El comentario es obligatorio y debe tener máximo 2000 caracteres.'
        });
    }

    try {
        const idUsuario = req.session.usuario.id_usuario;
        const tarea = await obtenerTareaAccesible(req.idTarea, idUsuario);
        if (!tarea) {
            return res.status(404).json({ mensaje: 'Tarea no encontrada.' });
        }

        const comentario = contenido.trim();
        const [resultado] = await pool.execute(
            `INSERT INTO comentarios (id_tarea, id_usuario, contenido)
             VALUES (?, ?, ?)`,
            [req.idTarea, idUsuario, comentario]
        );

        const correos = obtenerCorreosMencionados(comentario);
        if (correos.length > 0) {
            const placeholders = correos.map(() => '?').join(', ');
            const [usuarios] = await pool.execute(
                `SELECT id_usuario
                 FROM usuarios
                 WHERE LOWER(correo) IN (${placeholders})`,
                correos
            );
            await notificarUsuarios({
                idUsuarios: usuarios
                    .map(usuario => usuario.id_usuario)
                    .filter(idMencionado => idMencionado !== idUsuario),
                idTarea: req.idTarea,
                tipo: TIPOS_NOTIFICACION.MENCION,
                contenido: contenidoMencion(tarea.titulo, comentario)
            });
        }

        res.status(201).json({
            mensaje: 'Comentario creado correctamente.',
            id_comentario: resultado.insertId
        });
    } catch (error) {
        console.error('Error al crear comentario:', error);
        res.status(500).json({ mensaje: 'No se pudo crear el comentario.' });
    }
});

router.param('comentario', (req, res, next, valor) => {
    const id = Number(valor);
    if (!/^\d+$/.test(valor) || !Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ mensaje: 'Identificador de comentario inválido.' });
    }
    req.comentarioId = id;
    next();
});

function validarContenido(req, res, next) {
    const contenido = typeof req.body?.contenido === 'string' ? req.body.contenido.trim() : '';
    if (!contenido || Array.from(contenido).length > 2000) {
        return res.status(400).json({ mensaje: 'Escribe un comentario de 1 a 2000 caracteres.' });
    }
    req.contenido = contenido;
    next();
}

const comentarioEditable = `WHERE c.id_comentario = ? AND t.id_tarea = ?
    AND c.id_usuario = ? AND ${acceso}`;
const unirComentario = 'JOIN comentarios c ON c.id_tarea = t.id_tarea';
const noEncontrado = { mensaje: 'Comentario no encontrado o sin permiso para modificarlo.' };

router.patch('/:id/comentarios/:comentario', validarIdTarea, validarContenido, atender(async (req, res, usuario) => {
    const [resultado] = await pool.execute(
        `UPDATE tareas t JOIN proyectos p ON p.id_proyecto = t.id_proyecto
         ${unirComentario} SET c.contenido = ? ${comentarioEditable}`,
        [req.contenido, req.comentarioId, req.idTarea, usuario, usuario, usuario]
    );
    if (!resultado.affectedRows) return res.status(404).json(noEncontrado);
    res.status(204).end();
}));

router.delete('/:id/comentarios/:comentario', validarIdTarea, atender(async (req, res, usuario) => {
    const [resultado] = await pool.execute(
        `DELETE c ${tareasVisibles} ${unirComentario} ${comentarioEditable}`,
        [req.comentarioId, req.idTarea, usuario, usuario, usuario]
    );
    if (!resultado.affectedRows) return res.status(404).json(noEncontrado);
    res.status(204).end();
}));

module.exports = router;
