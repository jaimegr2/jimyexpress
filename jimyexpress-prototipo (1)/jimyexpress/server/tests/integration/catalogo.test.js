'use strict';
const { request, app, pool, reiniciarBase } = require('./helpers');

beforeAll(reiniciarBase);
afterAll(() => pool.end());

describe('Catálogo (RF-02)', () => {
  test('CI-01 lista los productos activos con sus existencias disponibles', async () => {
    const res = await request(app).get('/api/productos');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(16);
    expect(res.body[0]).toHaveProperty('disponibles');
  });
  test('CI-02 busca por nombre', async () => {
    const res = await request(app).get('/api/productos?q=arroz');
    expect(res.body.map((p) => p.nombre)).toEqual(['Arroz blanco 1 kg']);
  });
  test('CI-03 filtra por categoría', async () => {
    const res = await request(app).get('/api/productos?categoria=3');
    expect(res.body).toHaveLength(3);
    expect(new Set(res.body.map((p) => p.categoria))).toEqual(new Set(['Limpieza']));
  });
  test('CI-04 un producto sin existencias aparece como agotado', async () => {
    const res = await request(app).get('/api/productos?q=lavatrastes');
    expect(res.body[0]).toMatchObject({ disponibles: 0, agotado: true });
  });
  test('CI-05 la búsqueda trata la entrada como dato, no como SQL', async () => {
    const res = await request(app).get(`/api/productos?q=${encodeURIComponent("' OR 1=1 -- ")}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(0);
  });
  test('CI-06 un producto inexistente responde 404', async () => {
    expect((await request(app).get('/api/productos/9999')).status).toBe(404);
  });
});
