'use strict';
const jwt = require('jsonwebtoken');
const { request, app, pool, reiniciarBase } = require('./helpers');
const config = require('../../src/config');

beforeAll(reiniciarBase);
afterAll(() => pool.end());

describe('Contrato general de la API', () => {
  test('CI-14 lista categorías y franjas de entrega', async () => {
    expect((await request(app).get('/api/categorias')).body).toHaveLength(4);
    expect((await request(app).get('/api/franjas')).body).toEqual(config.franjas);
  });
  test('CI-15 un token vencido o alterado responde 401', async () => {
    const vencido = jwt.sign({ sub: 1, rol: 'cliente' }, config.jwtSecret, { expiresIn: -10 });
    const r1 = await request(app).get('/api/pedidos/1').set('Authorization', `Bearer ${vencido}`);
    const r2 = await request(app).get('/api/pedidos/1').set('Authorization', 'Bearer abc.def.ghi');
    expect([r1.status, r2.status]).toEqual([401, 401]);
  });
  test('CI-16 un JSON mal formado responde 400 sin exponer detalles internos', async () => {
    const res = await request(app).post('/api/carrito/cotizar').set('Content-Type', 'application/json').send('{"items": [');
    expect(res.status).toBe(400);
    expect(res.body.codigo).toBe('JSON_INVALIDO');
  });
  test('CI-17 una ruta inexistente responde 404', async () => {
    expect((await request(app).get('/api/no-existe')).status).toBe(404);
  });
  test('CI-18 el endpoint de salud responde ok', async () => {
    expect((await request(app).get('/api/salud')).body).toEqual({ estado: 'ok' });
  });
  test('CI-19 no se anuncia la tecnología del servidor', async () => {
    expect((await request(app).get('/api/salud')).headers['x-powered-by']).toBeUndefined();
  });
});
