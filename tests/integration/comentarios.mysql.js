// Ejecutar con DB_NAME apuntando a una base exclusiva que termine en _test.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const request = require('supertest');

require('dotenv').config({ path: path.resolve(__dirname, '../../.env'), quiet: true });

async function main() {
    const database = process.env.DB_NAME;
    if (!database || !/^[a-zA-Z0-9_]+_test$/.test(database)) {
        throw new Error('Usa una base exclusiva de pruebas con nombre terminado en _test.');
    }
    const setup = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        port: Number(process.env.DB_PORT || 3306),
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        multipleStatements: true
    });
    try {
        const schema = readFileSync(path.resolve(__dirname, '../../database/schema.sql'), 'utf8');
        await setup.query(schema.replaceAll('myproyectodevops', database));
    } finally {
        await setup.end();
    }

    const pool = require('../../database/connection');
    const app = require('../../app');
    const usuarios = [];
    let proyecto;
    try {
        const password = 'ComentariosTest13!';
        const hash = await bcrypt.hash(password, 4);
        async function crearUsuario(nombre) {
            const correo = `${randomUUID()}@example.test`;
            const [res] = await pool.execute(
                'INSERT INTO usuarios (nombre, correo, password_hash) VALUES (?, ?, ?)',
                [nombre, correo, hash]
            );
            usuarios.push(res.insertId);
            const sesion = request.agent(app);
            await sesion.post('/api/auth/login').send({ correo, password }).expect(200);
            return { id: res.insertId, sesion };
        }

        const autor = await crearUsuario('Autor de prueba');
        const responsable = await crearUsuario('Responsable de prueba');
        const [proyectoCreado] = await pool.execute(
            'INSERT INTO proyectos (nombre, id_usuario) VALUES (?, ?)', ['Proyecto de prueba', autor.id]
        );
        proyecto = proyectoCreado.insertId;
        const [tarea] = await pool.execute(
            'INSERT INTO tareas (titulo, id_proyecto, id_creador) VALUES (?, ?, ?)',
            ['Tarea de prueba', proyecto, autor.id]
        );
        const ruta = `/api/tareas/${tarea.insertId}/comentarios`;
        await request(app).get(ruta).expect(401);
        await responsable.sesion.get(ruta).expect(404);
        await responsable.sesion.post(ruta).send({ contenido: 'Sin permiso' }).expect(404);
        await autor.sesion.get(ruta).expect(200, []);
        await autor.sesion.post(ruta).send({ contenido: '  ' }).expect(400);

        await pool.execute(
            'INSERT INTO responsables (id_tarea, id_usuario) VALUES (?, ?)',
            [tarea.insertId, responsable.id]
        );
        const tareas = await responsable.sesion.get('/api/tareas/comentarios/disponibles').expect(200);
        assert.ok(tareas.body.some(item => item.id_tarea === tarea.insertId));
        const primero = await autor.sesion.post(ruta).send({ contenido: 'Primero' }).expect(201);
        await responsable.sesion.post(ruta).send({ contenido: 'Segundo' }).expect(201);
        const historial = await responsable.sesion.get(ruta).expect(200);
        assert.deepEqual(historial.body.map(item => item.contenido), ['Segundo', 'Primero']);
        assert.equal(historial.body[1].autor, 'Autor de prueba');
        assert.ok(Number.isFinite(Date.parse(historial.body[1].fecha_publicacion)));
        assert.deepEqual(historial.body.map(item => item.propio), [1, 0]);

        const comentario = `${ruta}/${primero.body.id_comentario}`;
        await responsable.sesion.patch(comentario).send({ contenido: 'Ajeno' }).expect(404);
        await responsable.sesion.delete(comentario).expect(404);
        await autor.sesion.patch(comentario).send({ contenido: 'Editado' }).expect(204);
        const editado = await autor.sesion.get(ruta).expect(200);
        assert.equal(editado.body[1].contenido, 'Editado');
        assert.equal(editado.body[1].fecha_publicacion, historial.body[1].fecha_publicacion);
        await autor.sesion.delete(comentario).expect(204);
        const restante = await autor.sesion.get(ruta).expect(200);
        assert.deepEqual(restante.body.map(item => item.contenido), ['Segundo']);
        console.log('Comentarios: persistencia, orden y permisos verificados.');
    } finally {
        try {
            if (proyecto) await pool.execute('DELETE FROM proyectos WHERE id_proyecto = ?', [proyecto]);
            for (const id of usuarios) {
                await pool.execute('DELETE FROM registros_actividad WHERE id_usuario = ?', [id]);
                await pool.execute('DELETE FROM usuarios WHERE id_usuario = ?', [id]);
            }
        } finally {
            await pool.end();
        }
    }
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
