jest.mock('../database/connection', () => ({
    execute: jest.fn()
}));

const request = require('supertest');
const bcrypt = require('bcryptjs');
const pool = require('../database/connection');
const app = require('../app');

let passwordHash;

const usuario = {
    id_usuario: 7,
    nombre: 'Usuario Prueba',
    correo: 'prueba@correo.com',
    password_hash: '',
    rol: 'usuario'
};

async function iniciarSesion() {
    const agent = request.agent(app);

    pool.execute.mockResolvedValueOnce([
        [{ ...usuario, password_hash: passwordHash }]
    ]);

    await agent.post('/api/auth/login')
        .send({
            correo: usuario.correo,
            password: 'Prueba123!'
        })
        .expect(200);

    return agent;
}

beforeAll(async () => {
    passwordHash = await bcrypt.hash('Prueba123!', 10);
});

beforeEach(() => {
    pool.execute.mockReset();
});

const datosTarea = {
    titulo: 'Tarea de prueba',
    descripcion: 'Descripción inicial',
    estado: 'pendiente',
    prioridad: 'media',
    fecha_inicio: '2026-11-26',
    fecha_vencimiento: '2026-12-26',
    id_proyecto: 15
};

describe('CRUD de tareas', () => {

    test('Lista los nombres de responsables en las tareas de proyectos propios', async () => {
        const agent = await iniciarSesion();
        pool.execute.mockClear();

        pool.execute
            .mockResolvedValueOnce([[{ id_tarea: 25 }, { id_tarea: 26 }, { id_tarea: 27 }]])
            .mockResolvedValueOnce([[
                { id_tarea: 25, nombre: 'Ana' },
                { id_tarea: 27, nombre: 'Sof?a' },
                { id_tarea: 25, nombre: 'Luis' }
            ]]);

        await agent.get('/api/tareas').expect(200, [
            { id_tarea: 25, responsables: ['Ana', 'Luis'] },
            { id_tarea: 26, responsables: [] },
            { id_tarea: 27, responsables: ['Sof?a'] }
        ]);

        const [consulta, parametros] = pool.execute.mock.lastCall;
        expect(consulta).toContain('ON t.id_tarea = r.id_tarea');
        expect(consulta).toContain('WHERE p.id_usuario = ?');
        expect(parametros).toEqual([7]);
    });

    test('Actualizar prioridad y fechas de planificación', async () => {
        const agent = await iniciarSesion();
        pool.execute.mockClear();

        pool.execute
            .mockResolvedValueOnce([[{ id_tarea: 25 }]])
            .mockResolvedValueOnce([{ affectedRows: 1 }]);

        const respuesta = await agent
            .patch('/api/tareas/25/planificacion')
            .send({
                prioridad: 'alta',
                fecha_inicio: '2026-12-05',
                fecha_vencimiento: '2026-12-20'
            })
            .expect(200);

        expect(respuesta.body).toEqual({
            mensaje: 'Planificación actualizada correctamente.',
            id_tarea: 25,
            prioridad: 'alta',
            fecha_inicio: '2026-12-05',
            fecha_vencimiento: '2026-12-20'
        });

        expect(pool.execute).toHaveBeenLastCalledWith(
            expect.stringContaining('SET t.prioridad = ?'),
            ['alta', '2026-12-05', '2026-12-20', 25, 7]
        );
    });

    test('Rechazar una prioridad no válida al actualizar planificación', async () => {
        const agent = await iniciarSesion();
        pool.execute.mockClear();

        const respuesta = await agent
            .patch('/api/tareas/25/planificacion')
            .send({
                prioridad: 'urgente',
                fecha_inicio: '2026-12-05',
                fecha_vencimiento: '2026-12-20'
            })
            .expect(400);

        expect(respuesta.body.mensaje)
            .toBe('La prioridad de la tarea no es válida.');
        expect(pool.execute).not.toHaveBeenCalled();
    });

    test('Rechazar fechas inválidas al actualizar planificación', async () => {
        const agent = await iniciarSesion();
        pool.execute.mockClear();

        const respuesta = await agent
            .patch('/api/tareas/25/planificacion')
            .send({
                prioridad: 'alta',
                fecha_inicio: '2026-02-30',
                fecha_vencimiento: '2026-03-20'
            })
            .expect(400);

        expect(respuesta.body.mensaje)
            .toBe('Las fechas deben tener formato YYYY-MM-DD.');
        expect(pool.execute).not.toHaveBeenCalled();
    });

    test('Rechazar vencimiento anterior a la fecha de inicio', async () => {
        const agent = await iniciarSesion();
        pool.execute.mockClear();

        const respuesta = await agent
            .patch('/api/tareas/25/planificacion')
            .send({
                prioridad: 'media',
                fecha_inicio: '2026-12-20',
                fecha_vencimiento: '2026-12-10'
            })
            .expect(400);

        expect(respuesta.body.mensaje)
            .toBe('La fecha de vencimiento no puede ser anterior a la fecha de inicio.');
        expect(pool.execute).not.toHaveBeenCalled();
    });

    test('No actualizar planificación de una tarea que no pertenece al usuario', async () => {
        const agent = await iniciarSesion();
        pool.execute.mockClear();

        pool.execute.mockResolvedValueOnce([[]]);

        const respuesta = await agent
            .patch('/api/tareas/25/planificacion')
            .send({
                prioridad: 'alta',
                fecha_inicio: '2026-12-05',
                fecha_vencimiento: '2026-12-20'
            })
            .expect(404);

        expect(respuesta.body.mensaje).toBe('Tarea no encontrada.');
        expect(pool.execute).toHaveBeenCalledTimes(1);
    });

    test('Crear tarea', async () => {
        const agent = await iniciarSesion();
        pool.execute.mockClear();

        pool.execute
            .mockResolvedValueOnce([
                [{ id_proyecto: 15 }]
            ])
            .mockResolvedValueOnce([
                { insertId: 25 }
            ]);

        const respuesta = await agent
            .post('/api/tareas')
            .send(datosTarea)
            .expect(201);

        expect(respuesta.body.id_tarea).toBe(25);
    });

    test('Cambiar estado registra el estado anterior y el nuevo', async () => {
        const agent = await iniciarSesion();
        pool.execute.mockClear();

        pool.execute
            .mockResolvedValueOnce([[{ estado: 'pendiente', titulo: 'Tarea de prueba' }]])
            .mockResolvedValueOnce([{ affectedRows: 1 }])
            .mockResolvedValueOnce([[{ id_usuario: 8 }]])
            .mockResolvedValueOnce([{ affectedRows: 1 }])
            .mockResolvedValueOnce([{ insertId: 90 }]);

        const respuesta = await agent
            .patch('/api/tareas/25/estado')
            .send({ estado: 'en_proceso' })
            .expect(200);

        expect(respuesta.body.estado_anterior).toBe('pendiente');
        expect(respuesta.body.estado).toBe('en_proceso');
        expect(pool.execute).toHaveBeenCalledWith(
            expect.stringContaining('INSERT INTO registros_actividad'),
            expect.arrayContaining([
                7, 'CAMBIAR_ESTADO', 'tarea', 25,
                expect.any(String), 'pendiente', 'en_proceso'
            ])
        );
        expect(pool.execute).toHaveBeenCalledWith(
            expect.stringContaining('INSERT INTO notificaciones'),
            [
                8, 25, 'cambio_estado',
                'La tarea "Tarea de prueba" cambió de estado de pendiente a en_proceso.'
            ]
        );
    });

    test('Cambiar descripción de una tarea', async () => {
        const agent = await iniciarSesion();
        pool.execute.mockClear();

        pool.execute
            .mockResolvedValueOnce([
                [{ id_tarea: 25, estado: 'pendiente', titulo: 'Tarea de prueba' }]
            ])
            .mockResolvedValueOnce([
                [{ id_proyecto: 15 }]
            ])
            .mockResolvedValueOnce([
                { affectedRows: 1 }
            ]);

        const respuesta = await agent
            .put('/api/tareas/25')
            .send({
                ...datosTarea,
                descripcion: 'Descripción modificada'
            })
            .expect(200);

        expect(respuesta.body.mensaje)
            .toBe('Tarea actualizada correctamente.');
    });

    test('Notificar responsables cuando se cambia el estado al editar la tarea', async () => {
        const agent = await iniciarSesion();
        pool.execute.mockClear();

        pool.execute
            .mockResolvedValueOnce([[
                { id_tarea: 25, estado: 'pendiente', titulo: 'Tarea de prueba' }
            ]])
            .mockResolvedValueOnce([[{ id_proyecto: 15 }]])
            .mockResolvedValueOnce([{ affectedRows: 1 }])
            .mockResolvedValueOnce([[{ id_usuario: 8 }]])
            .mockResolvedValueOnce([{ affectedRows: 1 }]);

        await agent.put('/api/tareas/25')
            .send({ ...datosTarea, estado: 'en_proceso' })
            .expect(200);

        expect(pool.execute).toHaveBeenCalledWith(
            expect.stringContaining('INSERT INTO notificaciones'),
            [
                8, 25, 'cambio_estado',
                'La tarea "Tarea de prueba" cambió de estado de pendiente a en_proceso.'
            ]
        );
    });

    test('Eliminar tarea', async () => {
        const agent = await iniciarSesion();
        pool.execute.mockClear();

        pool.execute.mockResolvedValueOnce([
            { affectedRows: 1 }
        ]);

        const respuesta = await agent
            .delete('/api/tareas/25')
            .expect(200);

        expect(respuesta.body.mensaje)
            .toBe('Tarea eliminada correctamente.');
    });

    test('Consultar tareas', async () => {
        const agent = await iniciarSesion();
        pool.execute.mockClear();

        pool.execute.mockResolvedValueOnce([
            [{
                id_tarea: 25,
                titulo: 'Tarea de prueba',
                descripcion: 'Descripción inicial',
                estado: 'pendiente',
                prioridad: 'media',
                id_proyecto: 15,
                id_creador: 7
            }]
        ]).mockResolvedValueOnce([[]]);

        const respuesta = await agent
            .get('/api/tareas')
            .expect(200);

        expect(respuesta.body).toHaveLength(1);
        expect(respuesta.body[0].titulo)
            .toBe('Tarea de prueba');
    });

    test('Listar tareas asignadas al usuario autenticado', async () => {
        const agent = await iniciarSesion();
        pool.execute.mockClear();

        const tareas = [{
            id_tarea: 25,
            titulo: 'Tarea asignada',
            estado: 'pendiente',
            prioridad: 'media',
            id_proyecto: 15,
            nombre_proyecto: 'Proyecto compartido'
        }];
        pool.execute.mockResolvedValueOnce([tareas]);

        const respuesta = await agent.get('/api/tareas/asignadas').expect(200);

        expect(respuesta.body).toEqual(tareas);
        expect(pool.execute).toHaveBeenCalledWith(
            expect.stringContaining('WHERE r.id_usuario = ?'),
            [7]
        );
    });

});