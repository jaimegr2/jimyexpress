'use strict';
const { request, app, pool, reiniciarBase, registrarCliente, pedidoValido, producto } = require('./helpers');

let token;
beforeEach(async () => { await reiniciarBase(); token = await registrarCliente(); });
afterAll(() => pool.end());

const crear = (cuerpo, t = token) =>
  request(app).post('/api/pedidos').set('Authorization', `Bearer ${t}`).send(cuerpo);

describe('Pedido con reserva de existencias (RF-03, RF-04, RF-05)', () => {
  test('CP-01 confirmar un pedido reserva las unidades sin descontar las existencias físicas', async () => {
    const res = await crear(pedidoValido([{ producto_id: 1, cantidad: 3 }]));
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ estado: 'pendiente_pago', total: 97.5 });
    const p = await producto(1);
    expect(p.existencias).toBe(40);
    expect(p.existencias_reservadas).toBe(3);
  });

  test('CP-02 dos clientes compiten por la última unidad: solo uno la obtiene', async () => {
    const otro = await registrarCliente();
    const [a, b] = await Promise.all([
      crear(pedidoValido([{ producto_id: 10, cantidad: 1 }])),
      crear(pedidoValido([{ producto_id: 10, cantidad: 1 }]), otro)]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    const p = await producto(10);
    expect(p.existencias_reservadas).toBe(1);
  });

  test('CP-02b veinte pedidos simultáneos sobre 3 unidades: exactamente 3 se confirman', async () => {
    const tokens = await Promise.all(Array.from({ length: 4 }, registrarCliente));
    const respuestas = await Promise.all(Array.from({ length: 20 }, (_, i) =>
      crear(pedidoValido([{ producto_id: 6, cantidad: 1 }]), tokens[i % 4])));
    expect(respuestas.filter((r) => r.status === 201)).toHaveLength(3);
    expect(respuestas.filter((r) => r.status === 409)).toHaveLength(17);
    expect((await producto(6)).existencias_reservadas).toBe(3);
  });

  test('CP-03 si un producto no alcanza, no queda ninguna reserva parcial (rollback)', async () => {
    const res = await crear(pedidoValido([
      { producto_id: 1, cantidad: 2 }, { producto_id: 13, cantidad: 1 }]));
    expect(res.status).toBe(409);
    expect(res.body.codigo).toBe('SIN_EXISTENCIAS');
    expect(res.body.detalle[0]).toMatchObject({ producto_id: 13, disponibles: 0 });
    expect((await producto(1)).existencias_reservadas).toBe(0);
    const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM pedido');
    expect(n).toBe(0);
  });

  test('CP-04 una dirección fuera de cobertura se rechaza antes de cualquier cobro', async () => {
    const cuerpo = pedidoValido([{ producto_id: 1, cantidad: 1 }]);
    cuerpo.direccion.codigo_postal = '99999';
    const res = await crear(cuerpo);
    expect(res.status).toBe(422);
    expect((await producto(1)).existencias_reservadas).toBe(0);
  });

  test('CP-05 el detalle conserva el precio vigente al momento de la compra', async () => {
    const res = await crear(pedidoValido([{ producto_id: 2, cantidad: 2 }]));
    await pool.query('UPDATE producto SET precio = 99.99 WHERE id = 2');
    const consulta = await request(app).get(`/api/pedidos/${res.body.id}`).set('Authorization', `Bearer ${token}`);
    expect(consulta.body.detalle[0].precio_unitario).toBe(41);
    expect(consulta.body.total).toBe(82);
  });

  test('CP-06 un cliente no puede consultar el pedido de otro', async () => {
    const res = await crear(pedidoValido([{ producto_id: 1, cantidad: 1 }]));
    const ajeno = await registrarCliente();
    const consulta = await request(app).get(`/api/pedidos/${res.body.id}`).set('Authorization', `Bearer ${ajeno}`);
    expect(consulta.status).toBe(404);
  });

  test('CP-07 rechaza franjas de entrega inexistentes', async () => {
    const cuerpo = pedidoValido([{ producto_id: 1, cantidad: 1 }]);
    cuerpo.franja_entrega = '02:00-04:00';
    expect((await crear(cuerpo)).status).toBe(400);
  });

  test('CP-08 la cotización avisa de productos agotados sin reservar nada', async () => {
    const res = await request(app).post('/api/carrito/cotizar')
      .send({ items: [{ producto_id: 1, cantidad: 2 }, { producto_id: 13, cantidad: 1 }] });
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(65);
    expect(res.body.avisos).toHaveLength(1);
    expect((await producto(1)).existencias_reservadas).toBe(0);
  });
});

describe('Restricciones de integridad en la base de datos', () => {
  test('BD-01 CHECK impide reservar más de lo existente aunque se omita la aplicación', async () => {
    await expect(pool.query('UPDATE producto SET existencias_reservadas = 41 WHERE id = 1'))
      .rejects.toThrow(/CONSTRAINT/i);
  });
  test('BD-02 CHECK impide cantidades nulas o negativas en el detalle', async () => {
    const res = await crear(pedidoValido([{ producto_id: 1, cantidad: 1 }]));
    await expect(pool.query(
      'INSERT INTO detalle_pedido (pedido_id, producto_id, cantidad, precio_unitario) VALUES (?, 2, 0, 10)',
      [res.body.id])).rejects.toThrow(/CONSTRAINT/i);
  });
  test('BD-03 UNIQUE impide repetir el mismo producto en un pedido', async () => {
    const res = await crear(pedidoValido([{ producto_id: 1, cantidad: 1 }]));
    await expect(pool.query(
      'INSERT INTO detalle_pedido (pedido_id, producto_id, cantidad, precio_unitario) VALUES (?, 1, 1, 10)',
      [res.body.id])).rejects.toThrow(/Duplicate/i);
  });
  test('BD-04 FOREIGN KEY impide eliminar un producto con pedidos', async () => {
    await crear(pedidoValido([{ producto_id: 1, cantidad: 1 }]));
    await expect(pool.query('DELETE FROM producto WHERE id = 1')).rejects.toThrow(/foreign key/i);
  });
  test('BD-05 CHECK impide estados de pedido no definidos', async () => {
    const res = await crear(pedidoValido([{ producto_id: 1, cantidad: 1 }]));
    await expect(pool.query("UPDATE pedido SET estado = 'perdido' WHERE id = ?", [res.body.id]))
      .rejects.toThrow(/CONSTRAINT/i);
  });
});
