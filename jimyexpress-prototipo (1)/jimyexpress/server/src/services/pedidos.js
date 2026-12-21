'use strict';
const { pool, transaccion } = require('../db');
const config = require('../config');
const { ErrorNegocio } = require('../errores');
const { normalizarItems, calcularTotales, validarFranja } = require('./carrito');

/**
 * Crea un pedido en estado «pendiente_pago» y reserva las existencias de forma atómica.
 * - La reserva usa un UPDATE condicional: solo procede si hay unidades disponibles.
 * - Si cualquier producto no alcanza, se hace ROLLBACK y no queda ninguna reserva parcial.
 * - El precio unitario se copia al detalle (instantánea del precio al momento de la compra).
 */
async function crearPedido(clienteId, { items, direccion, franja_entrega }) {
  const renglones = normalizarItems(items);
  validarFranja(franja_entrega, config.franjas);
  if (!direccion || !direccion.calle_numero || !direccion.codigo_postal) {
    throw new ErrorNegocio(400, 'DIRECCION_INCOMPLETA', 'Captura la calle, número y código postal.');
  }

  return transaccion(async (conn) => {
    const [zona] = await conn.query(
      'SELECT colonia FROM zona_cobertura WHERE codigo_postal = ?', [direccion.codigo_postal]);
    if (zona.length === 0) {
      throw new ErrorNegocio(422, 'FUERA_DE_COBERTURA',
        'Por ahora no entregamos en ese código postal.');
    }

    const agotados = [];
    const conPrecio = [];
    for (const r of renglones) {           // orden ascendente por id: evita interbloqueos
      const [res] = await conn.query(
        `UPDATE producto
            SET existencias_reservadas = existencias_reservadas + ?
          WHERE id = ? AND activo = TRUE
            AND existencias - existencias_reservadas >= ?`,
        [r.cantidad, r.producto_id, r.cantidad]);
      const [[prod]] = await conn.query(
        'SELECT nombre, precio, existencias - existencias_reservadas AS disponibles FROM producto WHERE id = ?',
        [r.producto_id]);
      if (!prod) {
        throw new ErrorNegocio(404, 'PRODUCTO_NO_ENCONTRADO', 'Un producto del carrito ya no existe.',
          { producto_id: r.producto_id });
      }
      if (res.affectedRows === 0) {
        agotados.push({ producto_id: r.producto_id, nombre: prod.nombre,
          solicitadas: r.cantidad, disponibles: Math.max(prod.disponibles, 0) });
      } else {
        conPrecio.push({ ...r, nombre: prod.nombre, precio_unitario: Number(prod.precio) });
      }
    }
    if (agotados.length > 0) {
      throw new ErrorNegocio(409, 'SIN_EXISTENCIAS',
        'Algunos productos ya no tienen existencias suficientes.', agotados);
    }

    const { detalle, total } = calcularTotales(conPrecio);
    const [dir] = await conn.query(
      `INSERT INTO direccion (usuario_id, calle_numero, colonia, codigo_postal, referencias)
       VALUES (?, ?, ?, ?, ?)`,
      [clienteId, direccion.calle_numero, zona[0].colonia, direccion.codigo_postal,
        direccion.referencias || null]);
    const [ped] = await conn.query(
      `INSERT INTO pedido (cliente_id, direccion_id, franja_entrega, total, reserva_expira)
       VALUES (?, ?, ?, ?, NOW() + INTERVAL ? MINUTE)`,
      [clienteId, dir.insertId, franja_entrega, total, config.minutosReserva]);
    for (const d of detalle) {
      await conn.query(
        `INSERT INTO detalle_pedido (pedido_id, producto_id, cantidad, precio_unitario)
         VALUES (?, ?, ?, ?)`,
        [ped.insertId, d.producto_id, d.cantidad, d.precio_unitario]);
    }
    return { id: ped.insertId, estado: 'pendiente_pago', total, franja_entrega,
      minutos_reserva: config.minutosReserva, detalle };
  });
}

async function obtenerPedido(clienteId, pedidoId) {
  const [[pedido]] = await pool.query(
    `SELECT p.id, p.estado, p.franja_entrega, p.total, p.reserva_expira, p.fecha_creacion,
            d.calle_numero, d.colonia, d.codigo_postal
       FROM pedido p JOIN direccion d ON d.id = p.direccion_id
      WHERE p.id = ? AND p.cliente_id = ?`, [pedidoId, clienteId]);
  if (!pedido) throw new ErrorNegocio(404, 'PEDIDO_NO_ENCONTRADO', 'Pedido no encontrado.');
  const [detalle] = await pool.query(
    `SELECT dp.producto_id, pr.nombre, dp.cantidad, dp.precio_unitario,
            dp.cantidad * dp.precio_unitario AS subtotal
       FROM detalle_pedido dp JOIN producto pr ON pr.id = dp.producto_id
      WHERE dp.pedido_id = ? ORDER BY dp.id`, [pedidoId]);
  return { ...pedido, detalle };
}

/** Valida el carrito contra las existencias actuales sin reservar (vista previa). */
async function cotizarCarrito(items) {
  const renglones = normalizarItems(items);
  const ids = renglones.map((r) => r.producto_id);
  const [productos] = await pool.query(
    `SELECT id, nombre, precio, existencias - existencias_reservadas AS disponibles
       FROM producto WHERE activo = TRUE AND id IN (?)`, [ids]);
  const porId = new Map(productos.map((p) => [p.id, p]));
  const avisos = [];
  const validos = [];
  for (const r of renglones) {
    const p = porId.get(r.producto_id);
    if (!p || p.disponibles < r.cantidad) {
      avisos.push({ producto_id: r.producto_id, nombre: p ? p.nombre : null,
        solicitadas: r.cantidad, disponibles: p ? Math.max(p.disponibles, 0) : 0 });
    } else {
      validos.push({ ...r, nombre: p.nombre, precio_unitario: Number(p.precio) });
    }
  }
  return { ...calcularTotales(validos), avisos };
}

module.exports = { crearPedido, obtenerPedido, cotizarCarrito };
