const express = require('express');
const pool = require('../database/connection');

const router = express.Router();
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

router.get('/', atender(async (req, res, usuario) => {
    const [filas] = await pool.execute(
        `SELECT c.id_comentario, c.contenido, c.fecha_publicacion, u.nombre AS autor,
                (c.id_usuario = ?) AS propio
         ${tareasVisibles}
         LEFT JOIN comentarios c ON c.id_tarea = t.id_tarea
         LEFT JOIN usuarios u ON u.id_usuario = c.id_usuario
         WHERE t.id_tarea = ? AND ${acceso}
         ORDER BY c.fecha_publicacion, c.id_comentario`,
        [usuario, req.taskId, usuario, usuario]
    );
    if (!filas.length) return res.status(404).json({ mensaje: 'Tarea no encontrada.' });
    res.json(filas.filter(fila => fila.id_comentario !== null));
}));

router.post('/', validarContenido, atender(async (req, res, usuario) => {
    const [resultado] = await pool.execute(
        `INSERT INTO comentarios (id_tarea, id_usuario, contenido)
         SELECT t.id_tarea, ?, ? ${tareasVisibles} WHERE t.id_tarea = ? AND ${acceso}`,
        [usuario, req.contenido, req.taskId, usuario, usuario]
    );
    if (!resultado.affectedRows) return res.status(404).json({ mensaje: 'Tarea no encontrada.' });
    res.status(201).json({ id_comentario: resultado.insertId });
}));

const comentarioEditable = `WHERE c.id_comentario = ? AND t.id_tarea = ?
    AND c.id_usuario = ? AND ${acceso}`;
const unirComentario = 'JOIN comentarios c ON c.id_tarea = t.id_tarea';
const noEncontrado = { mensaje: 'Comentario no encontrado o sin permiso para modificarlo.' };

router.patch('/:comentario', validarContenido, atender(async (req, res, usuario) => {
    const [resultado] = await pool.execute(
        `UPDATE tareas t JOIN proyectos p ON p.id_proyecto = t.id_proyecto
         ${unirComentario} SET c.contenido = ? ${comentarioEditable}`,
        [req.contenido, req.comentarioId, req.taskId, usuario, usuario, usuario]
    );
    if (!resultado.affectedRows) return res.status(404).json(noEncontrado);
    res.status(204).end();
}));

router.delete('/:comentario', atender(async (req, res, usuario) => {
    const [resultado] = await pool.execute(
        `DELETE c ${tareasVisibles} ${unirComentario} ${comentarioEditable}`,
        [req.comentarioId, req.taskId, usuario, usuario, usuario]
    );
    if (!resultado.affectedRows) return res.status(404).json(noEncontrado);
    res.status(204).end();
}));

module.exports = { router, listaTareas };
