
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

const datosProyecto = {
    nombre: 'Proyecto DevOps',
    descripcion: 'Proyecto de prueba',
    estado: 'activo',
    fecha_inicio: '2026-11-26',
    fecha_fin: '2026-12-26'
};

describe('CRUD de proyectos', () => {

    test('La pantalla de proyectos se limita a la gestión de proyectos', async () => {
        const agent = await iniciarSesion();
        const respuesta = await agent.get('/projects').expect(200);

        expect(respuesta.text).toContain('id="project-form"');
        expect(respuesta.text).toContain('id="projects-table"');
        expect(respuesta.text).not.toContain('id="task-form"');
        expect(respuesta.text).not.toContain('id="assigned-tasks-table"');
        expect(respuesta.text).not.toContain('id="notification-list"');
    });

    test('Sirve páginas separadas de tareas y notificaciones bajo sesión', async () => {
        const agent = await iniciarSesion();

        await agent.get('/tareas')
            .expect(200)
            .expect(response => {
                expect(response.text).toContain('id="task-form"');
                expect(response.text).toContain('id="assigned-tasks-table"');
            });
        await agent.get('/notificaciones')
            .expect(200)
            .expect(response => {
                expect(response.text).toContain('id="notification-list"');
            });
    });

    test.each(['/tareas', '/notificaciones'])(
        'Protege la página %s sin sesión',
        async ruta => {
            await request(app)
                .get(ruta)
                .expect(302)
                .expect('Location', '/login/');
        }
    );

    test.each(['get', 'post', 'put', 'delete'])('Rechaza %s sin sesión', async (metodo) => {
        const ruta = ['get', 'post'].includes(metodo) ? '/api/proyectos' : '/api/proyectos/15';

        await request(app)[metodo](ruta).expect(401);

        expect(pool.execute).not.toHaveBeenCalled();
    });

    test('Rechaza un proyecto sin nombre', async () => {
        const agent = await iniciarSesion();
        pool.execute.mockClear();

        await agent.post('/api/proyectos').send({ descripcion: 'Sin nombre' }).expect(400);

        expect(pool.execute).not.toHaveBeenCalled();
    });

    test('Consultar un proyecto por ID devuelve sus datos', async () => {
        const agent = await iniciarSesion();
        const proyecto = { id_proyecto: 15, ...datosProyecto, id_usuario: 7 };
        pool.execute.mockResolvedValueOnce([[proyecto]]);

        const respuesta = await agent.get('/api/proyectos/15').expect(200);

        expect(respuesta.body).toEqual(proyecto);
        expect(pool.execute).toHaveBeenLastCalledWith(
            expect.stringContaining('WHERE id_proyecto = ? AND id_usuario = ?'),
            [15, 7]
        );
    });

    test('Consultar un proyecto no disponible devuelve 404', async () => {
        const agent = await iniciarSesion();
        pool.execute.mockResolvedValueOnce([[]]);

        await agent.get('/api/proyectos/15').expect(404);
    });

    test('Crear proyecto', async () => {
        const agent = await iniciarSesion();

        pool.execute.mockResolvedValueOnce([
            { insertId: 15 }
        ]);

        const respuesta = await agent
            .post('/api/proyectos')
            .send(datosProyecto)
            .expect(201);

        expect(respuesta.body.id_proyecto).toBe(15);
        expect(pool.execute).toHaveBeenCalledWith(
            expect.stringContaining('INSERT INTO proyectos'),
            [
                'Proyecto DevOps',
                'Proyecto de prueba',
                'activo',
                '2026-11-26',
                '2026-12-26',
                7
            ]
        );
        expect(pool.execute).toHaveBeenCalledWith(
            expect.stringContaining('INSERT INTO registros_actividad'),
            expect.arrayContaining([7, 'CREAR_PROYECTO', 'proyecto', 15])
        );
    });

    test('Editar proyecto', async () => {
        const agent = await iniciarSesion();

        pool.execute
            .mockResolvedValueOnce([
                [{ id_proyecto: 15 }]
            ])
            .mockResolvedValueOnce([
                { affectedRows: 1 }
            ]);

        const respuesta = await agent
            .put('/api/proyectos/15')
            .send({
                ...datosProyecto,
                nombre: 'Proyecto DevOps Modificado'
            })
            .expect(200);

        expect(respuesta.body.mensaje)
            .toBe('Proyecto actualizado correctamente.');
    });

    test('Eliminar proyecto', async () => {
        const agent = await iniciarSesion();

        pool.execute.mockResolvedValueOnce([
            { affectedRows: 1 }
        ]);

        const respuesta = await agent
            .delete('/api/proyectos/15')
            .expect(200);

        expect(respuesta.body.mensaje)
            .toBe('Proyecto eliminado correctamente.');
    });

    test('Listar proyectos', async () => {
        const agent = await iniciarSesion();

        pool.execute.mockResolvedValueOnce([
            [{
                id_proyecto: 15,
                nombre: 'Proyecto DevOps',
                descripcion: 'Proyecto de prueba',
                estado: 'activo',
                id_usuario: 7
            }]
        ]);

        const respuesta = await agent
            .get('/api/proyectos')
            .expect(200);

        expect(respuesta.body).toHaveLength(1);
        expect(respuesta.body[0].nombre)
            .toBe('Proyecto DevOps');
    });

});
