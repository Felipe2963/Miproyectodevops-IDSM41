const request = require('supertest');
const app = require('../app');
const { calcularTotales } = require('../frontend/Dashboard/dashboard.js');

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

    test('redirige al login si se abre el dashboard sin sesión', async () => {
        const respuesta = await request(app).get('/dashboard');

        expect(respuesta.status).toBe(302);
        expect(respuesta.headers.location).toBe('/login/');
    });
});