'use strict';
const { request, app, pool, reiniciarBase } = require('./helpers');

beforeAll(reiniciarBase);
afterAll(() => pool.end());

describe('Autenticación y almacenamiento de contraseñas (RF-01, RNF-03)', () => {
  const datos = { nombre: 'Ana López', correo: 'Ana@Prueba.mx', password: 'Segura#2026' };

  test('CI-07 el registro guarda un hash bcrypt, nunca la contraseña', async () => {
    const res = await request(app).post('/api/auth/registro').send(datos);
    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    const [[u]] = await pool.query('SELECT password_hash FROM usuario WHERE correo = ?', ['ana@prueba.mx']);
    expect(u.password_hash).toMatch(/^\$2[aby]\$12\$/);
    expect(u.password_hash).not.toContain(datos.password);
  });
  test('CI-08 dos usuarios con la misma contraseña obtienen hashes distintos (sal única)', async () => {
    await request(app).post('/api/auth/registro').send({ ...datos, correo: 'otro@prueba.mx' });
    const [rows] = await pool.query('SELECT password_hash FROM usuario');
    expect(new Set(rows.map((r) => r.password_hash)).size).toBe(rows.length);
  });
  test('CI-09 no permite registrar dos veces el mismo correo', async () => {
    const res = await request(app).post('/api/auth/registro').send(datos);
    expect(res.status).toBe(409);
  });
  test('CI-10 rechaza contraseñas de menos de 8 caracteres', async () => {
    const res = await request(app).post('/api/auth/registro').send({ ...datos, correo: 'x@prueba.mx', password: '1234' });
    expect(res.status).toBe(400);
  });
  test('CI-11 inicia sesión con la contraseña correcta', async () => {
    const res = await request(app).post('/api/auth/login').send({ correo: 'ana@prueba.mx', password: datos.password });
    expect(res.status).toBe(200);
  });
  test('CI-12 rechaza una contraseña incorrecta con mensaje genérico', async () => {
    const res = await request(app).post('/api/auth/login').send({ correo: 'ana@prueba.mx', password: 'otra-cosa' });
    expect(res.status).toBe(401);
    expect(res.body.mensaje).toBe('Correo o contraseña incorrectos.');
  });
  test('CI-13 crear un pedido sin sesión responde 401', async () => {
    expect((await request(app).post('/api/pedidos').send({})).status).toBe(401);
  });
});
