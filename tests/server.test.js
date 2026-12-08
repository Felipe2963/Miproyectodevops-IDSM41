const request = require('supertest');
const app = require('../app');

describe('Pruebas del servidor Backend', () => {
    test('La ruta principal redirige al inicio de sesión', async () => {
        const response = await request(app).get('/');
        expect(response.statusCode).toBe(302);
        expect(response.headers.location).toBe('/login/');
    });

    test('El servidor muestra correctamente la página de inicio de sesión', async () => {
        const response = await request(app).get('/').redirects(1);
        expect(response.statusCode).toBe(200);
        expect(response.headers['content-type']).toMatch(/text\/html/);
        expect(response.text).toContain('<title>Iniciar sesión | MyProyectoDevOps</title>');
    });
});
