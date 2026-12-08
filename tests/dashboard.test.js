const request = require('supertest');
const app = require('../app');
const { calcularTotales, combinarTareas, resumirProyectos } = require('../frontend/dashboard/dashboard.js');

describe('Dashboard de seguimiento - issue #8', () => {
    test('cuenta los proyectos y las tareas según su estado', () => {
        const proyectos = [
            { nombre: 'Portal escolar' },
            { nombre: 'Inventario de laboratorio' }
        ];

        const tareas = [
            { estado: 'pendiente' },
            { estado: 'en_proceso' },
            { estado: 'completada' }
        ];

        expect(calcularTotales(proyectos, tareas)).toEqual({
            proyectos: 2,
            tareas: 3,
            pendientes: 1,
            finalizadas: 1
        });
    });

    test('muestra totales en cero cuando la cuenta está vacía', () => {
        expect(calcularTotales([], [])).toEqual({
            proyectos: 0,
            tareas: 0,
            pendientes: 0,
            finalizadas: 0
        });
    });

    test('cuenta las asignaciones externas y evita duplicar tareas propias asignadas', () => {
        const proyectos = [{ id_proyecto: 1, nombre: 'Proyecto propio' }];
        const propia = { id_tarea: 5, id_proyecto: 1, estado: 'completada' };
        const externa = {
            id_tarea: 6,
            id_proyecto: 2,
            nombre_proyecto: 'Proyecto compartido',
            estado: 'pendiente'
        };
        const tareas = combinarTareas([propia], [{ ...propia, id_tarea: '5' }, externa]);
        expect(calcularTotales(proyectos, tareas)).toEqual({
            proyectos: 1,
            tareas: 2,
            pendientes: 1,
            finalizadas: 1
        });
        expect(resumirProyectos(proyectos, tareas).get('2')).toMatchObject({
            nombre: 'Proyecto compartido',
            total: 1,
            porEstado: { pendiente: 1 }
        });
    });

    test('redirige al login si se abre el dashboard sin sesión', async () => {
        const respuesta = await request(app).get('/dashboard');

        expect(respuesta.status).toBe(302);
        expect(respuesta.headers.location).toBe('/login/');
    });
});