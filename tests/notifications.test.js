jest.mock('../database/connection', () => ({
    execute: jest.fn()
}));

const request = require('supertest');
const bcrypt = require('bcryptjs');
const pool = require('../database/connection');
const app = require('../app');

const usuario = {
    id_usuario: 7,
    nombre: 'Usuario de prueba',
    correo: 'prueba@correo.com',
    rol: 'usuario'
};

let passwordHash;

beforeAll(async () => {
    passwordHash = await bcrypt.hash('Prueba123!', 4);
});

beforeEach(() => {
    pool.execute.mockReset();
});

async function iniciarSesion() {
    const agent = request.agent(app);
    pool.execute.mockResolvedValueOnce([[
        { ...usuario, password_hash: passwordHash }
    ]]);
    await agent.post('/api/auth/login')
        .send({ correo: usuario.correo, password: 'Prueba123!' })
        .expect(200);
    pool.execute.mockClear();
    return agent;
}

describe('Comentarios y notificaciones', () => {
    test('Mencionar a un usuario guarda comentario y notifica al destinatario', async () => {
        const agent = await iniciarSesion();
        const comentario = 'Revisa este avance @ana@ejemplo.com';
        pool.execute
            .mockResolvedValueOnce([[{ id_tarea: 25, titulo: 'Tarea de prueba' }]])
            .mockResolvedValueOnce([{ insertId: 51 }])
            .mockResolvedValueOnce([[{ id_usuario: 8 }]])
            .mockResolvedValueOnce([{ affectedRows: 1 }]);

        const respuesta = await agent
            .post('/api/tareas/25/comentarios')
            .send({ contenido: comentario })
            .expect(201);

        expect(respuesta.body.id_comentario).toBe(51);
        expect(pool.execute).toHaveBeenCalledWith(
            expect.stringContaining('LOWER(correo) IN'),
            ['ana@ejemplo.com']
        );
        expect(pool.execute).toHaveBeenLastCalledWith(
            expect.stringContaining('INSERT INTO notificaciones'),
            [
                8, 25, 'mencion',
                `Te mencionaron en un comentario de la tarea "Tarea de prueba": ${comentario}`
            ]
        );
    });

    test('No crea comentario si la tarea no pertenece al usuario ni está asignada', async () => {
        const agent = await iniciarSesion();
        pool.execute.mockResolvedValueOnce([[]]);

        await agent.post('/api/tareas/25/comentarios')
            .send({ contenido: 'Comentario privado' })
            .expect(404);
        expect(pool.execute).toHaveBeenCalledTimes(1);
    });

    test('Devuelve notificaciones y el contador solo del usuario autenticado', async () => {
        const agent = await iniciarSesion();
        const notificaciones = [{
            id_notificacion: 4,
            id_tarea: 25,
            tipo: 'asignacion',
            contenido: 'Tienes una tarea asignada: "Tarea de prueba".',
            leida: 0
        }];
        pool.execute
            .mockResolvedValueOnce([[]])
            .mockResolvedValueOnce([[{ contador_no_leidas: 1 }]])
            .mockResolvedValueOnce([notificaciones]);

        const respuesta = await agent.get('/api/notificaciones').expect(200);

        expect(respuesta.body).toEqual({
            contador_no_leidas: 1,
            notificaciones
        });
        expect(pool.execute).toHaveBeenNthCalledWith(
            1,
            expect.stringContaining("DATE_ADD(CURDATE(), INTERVAL 1 DAY)"),
            [7, 'vencimiento']
        );
        expect(pool.execute).toHaveBeenNthCalledWith(
            2,
            expect.stringContaining('WHERE id_usuario = ? AND leida = 0'),
            [7]
        );
        expect(pool.execute).toHaveBeenNthCalledWith(
            3,
            expect.stringContaining('WHERE id_usuario = ?'),
            [7]
        );
    });

    test('Crea un recordatorio único para mañana de tareas asignadas no completadas', async () => {
        const agent = await iniciarSesion();
        const fechaVencimiento = '2026-12-03';
        const contenido = `La tarea "Entregar reporte" vence mañana (${fechaVencimiento}) y aún no está completada.`;
        pool.execute
            .mockResolvedValueOnce([[
                {
                    id_tarea: 25,
                    titulo: 'Entregar reporte',
                    fecha_vencimiento: fechaVencimiento,
                    dias_para_vencer: 1
                }
            ]])
            .mockResolvedValueOnce([{ affectedRows: 1 }])
            .mockResolvedValueOnce([[{ contador_no_leidas: 1 }]])
            .mockResolvedValueOnce([[
                {
                    id_notificacion: 6,
                    id_tarea: 25,
                    tipo: 'vencimiento',
                    contenido,
                    leida: 0
                }
            ]]);

        const respuesta = await agent.get('/api/notificaciones').expect(200);

        expect(respuesta.body.contador_no_leidas).toBe(1);
        expect(respuesta.body.notificaciones[0]).toMatchObject({
            id_tarea: 25,
            tipo: 'vencimiento',
            contenido
        });
        expect(pool.execute).toHaveBeenNthCalledWith(
            1,
            expect.stringContaining("t.estado <> 'completada'"),
            [7, 'vencimiento']
        );
        expect(pool.execute.mock.calls[0][0]).toContain(
            'n.fecha_creacion >= CURDATE()'
        );
        expect(pool.execute).toHaveBeenNthCalledWith(
            2,
            expect.stringContaining('INSERT INTO notificaciones'),
            [
                7,
                25,
                'vencimiento',
                contenido
            ]
        );
    });

    test('Vuelve a recordar una tarea vencida al día siguiente si sigue incompleta', async () => {
        const agent = await iniciarSesion();
        const fechaVencimiento = '2026-12-01';
        const contenido = `La tarea "Entregar reporte" venció el ${fechaVencimiento} y aún no está completada.`;
        pool.execute
            .mockResolvedValueOnce([[
                {
                    id_tarea: 25,
                    titulo: 'Entregar reporte',
                    fecha_vencimiento: fechaVencimiento,
                    dias_para_vencer: -1
                }
            ]])
            .mockResolvedValueOnce([{ affectedRows: 1 }])
            .mockResolvedValueOnce([[{ contador_no_leidas: 1 }]])
            .mockResolvedValueOnce([[
                {
                    id_notificacion: 7,
                    id_tarea: 25,
                    tipo: 'vencimiento',
                    contenido,
                    leida: 0
                }
            ]]);

        const respuesta = await agent.get('/api/notificaciones').expect(200);

        expect(respuesta.body.notificaciones[0].contenido).toBe(contenido);
        expect(pool.execute.mock.calls[0][0]).toContain(
            'n.fecha_creacion < DATE_ADD(CURDATE(), INTERVAL 1 DAY)'
        );
        expect(pool.execute).toHaveBeenNthCalledWith(
            2,
            expect.stringContaining('INSERT INTO notificaciones'),
            [7, 25, 'vencimiento', contenido]
        );
    });

    test('Indica cómo aplicar la migración si faltan las tablas', async () => {
        const agent = await iniciarSesion();
        const log = jest.spyOn(console, 'error').mockImplementation(() => {});
        pool.execute.mockRejectedValueOnce({ code: 'ER_NO_SUCH_TABLE' });

        try {
            const respuesta = await agent.get('/api/notificaciones').expect(503);
            expect(respuesta.body.mensaje).toContain('migration_notificaciones.sql');
        } finally {
            log.mockRestore();
        }
    });

    test('Marca como leída únicamente una notificación del propio usuario y actualiza contador', async () => {
        const agent = await iniciarSesion();
        pool.execute
            .mockResolvedValueOnce([[{ id_notificacion: 4 }]])
            .mockResolvedValueOnce([{ affectedRows: 1 }])
            .mockResolvedValueOnce([[{ contador_no_leidas: 0 }]]);

        const respuesta = await agent
            .patch('/api/notificaciones/4/leida')
            .expect(200);

        expect(respuesta.body.contador_no_leidas).toBe(0);
        expect(pool.execute).toHaveBeenNthCalledWith(
            1,
            expect.stringContaining('WHERE id_notificacion = ? AND id_usuario = ?'),
            [4, 7]
        );
        expect(pool.execute).toHaveBeenNthCalledWith(
            2,
            expect.stringContaining('UPDATE notificaciones'),
            [4, 7]
        );
    });
});
