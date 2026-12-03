jest.mock('../database/connection', () => ({ execute: jest.fn() }));

const request = require('supertest');
const bcrypt = require('bcryptjs');
const pool = require('../database/connection');
const app = require('../app');
let passwordHash;

beforeAll(async () => { passwordHash = await bcrypt.hash('Prueba123!', 4); });
beforeEach(() => pool.execute.mockReset());

async function iniciarSesion() {
    const agent = request.agent(app);
    pool.execute.mockResolvedValueOnce([[{
        id_usuario: 7, nombre: 'Angel', correo: 'prueba@correo.com',
        password_hash: passwordHash, rol: 'usuario'
    }]]);
    await agent.post('/api/auth/login')
        .send({ correo: 'prueba@correo.com', password: 'Prueba123!' }).expect(200);
    pool.execute.mockClear();
    return agent;
}

test('Cambiar de Pendiente a En proceso y de En proceso a Finalizada', async () => {
    const agent = await iniciarSesion();
    const tarea = { id_tarea: 25, estado: 'pendiente', titulo: 'Entregar proyecto', descripcion: 'Conservar' };
    let estadoSolicitado;
    pool.execute.mockImplementation(async (sql, parametros) => {
        if (sql.includes('UPDATE tareas')) {
            expect(parametros).toEqual([estadoSolicitado, 25, 7]);
            tarea.estado = parametros[0];
            return [{ affectedRows: 1 }];
        }
        if (sql.includes('SELECT id_usuario') && sql.includes('responsables')) {
            return [[{ id_usuario: 8 }]];
        }
        if (sql.includes('INSERT INTO notificaciones')) {
            return [{ affectedRows: 1 }];
        }
        if (sql.includes('INSERT INTO registros_actividad')) {
            return [{ insertId: 90 }];
        }
        return [[{ ...tarea }]];
    });
    for (const estado of ['en_proceso', 'completada']) {
        estadoSolicitado = estado;
        const respuesta = await agent.patch('/api/tareas/25/estado').send({ estado }).expect(200);
        expect(respuesta.body).toMatchObject({ id_tarea: 25, estado });
        const consulta = await agent.get('/api/tareas/25').expect(200);
        expect(consulta.body).toMatchObject({ estado, titulo: 'Entregar proyecto', descripcion: 'Conservar' });
    }
});

test.each(['cancelada', 'finalizada', '', null, 1, {}, ['pendiente']])('Rechazar estado inválido: %j', async estado => {
    const agent = await iniciarSesion();
    await agent.patch('/api/tareas/25/estado').send({ estado }).expect(400);
    expect(pool.execute).not.toHaveBeenCalled();
});

test('Rechazar cuerpo sin estado', async () => {
    const agent = await iniciarSesion();
    await agent.patch('/api/tareas/25/estado').send({}).expect(400);
    await agent.patch('/api/tareas/25/estado').expect(400);
    expect(pool.execute).not.toHaveBeenCalled();
});

test('Exigir sesión para cambiar estado y abrir pantalla', async () => {
    await request(app).patch('/api/tareas/25/estado').send({ estado: 'en_proceso' }).expect(401);
    await request(app).get('/estados').expect('Location', '/login/').expect(302);
    expect(pool.execute).not.toHaveBeenCalled();
});

test.each(['0', '-1', 'abc', '1.5'])('Rechazar ID inválido: %s', async id => {
    const agent = await iniciarSesion();
    await agent.patch(`/api/tareas/${id}/estado`).send({ estado: 'en_proceso' }).expect(400);
    expect(pool.execute).not.toHaveBeenCalled();
});

test('No modificar tareas inexistentes o de otro propietario', async () => {
    const agent = await iniciarSesion();
    pool.execute.mockResolvedValueOnce([[]]);
    await agent.patch('/api/tareas/99/estado').send({ estado: 'completada' }).expect(404);
    expect(pool.execute).toHaveBeenCalledWith(
        expect.stringMatching(/WHERE t\.id_tarea = \? AND p\.id_usuario = \?/), [99, 7]
    );
});

test('Informar error de base de datos', async () => {
    const agent = await iniciarSesion();
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
        pool.execute.mockRejectedValueOnce(new Error('Base de datos no disponible'));
        const respuesta = await agent.patch('/api/tareas/25/estado').send({ estado: 'pendiente' }).expect(500);
        expect(respuesta.body.mensaje).toBe('No se pudo actualizar el estado de la tarea.');
    } finally { log.mockRestore(); }
});

test('Mostrar pantalla con los tres estados requeridos', async () => {
    const agent = await iniciarSesion();
    const respuesta = await agent.get('/estados').expect(200);
    for (const etiqueta of ['Pendiente', 'En proceso', 'Finalizada']) {
        expect(respuesta.text).toContain(etiqueta);
    }
});
