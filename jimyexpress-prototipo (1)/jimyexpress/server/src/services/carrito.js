'use strict';
// Reglas puras del carrito: sin acceso a base de datos, por eso se prueban con pruebas unitarias.
const { ErrorNegocio } = require('../errores');

const MAX_UNIDADES_POR_PRODUCTO = 50;

/** Valida un renglón del carrito y devuelve sus valores numéricos. */
function validarRenglon(item) {
  const id = Number(item && item.producto_id);
  const cantidad = Number(item && item.cantidad);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ErrorNegocio(400, 'PRODUCTO_INVALIDO', 'Identificador de producto inválido.');
  }
  if (!Number.isInteger(cantidad) || cantidad <= 0) {
    throw new ErrorNegocio(400, 'CANTIDAD_INVALIDA', 'La cantidad debe ser un entero mayor que cero.');
  }
  return { id, cantidad };
}

/**
 * Valida y normaliza los renglones del carrito: cantidades enteras positivas,
 * productos repetidos fusionados y ordenados por id (orden fijo de bloqueo).
 */
function normalizarItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new ErrorNegocio(400, 'CARRITO_VACIO', 'El carrito está vacío.');
  }
  const mapa = new Map();
  for (const item of items) {
    const { id, cantidad } = validarRenglon(item);
    mapa.set(id, (mapa.get(id) || 0) + cantidad);
  }
  const excedido = [...mapa].find(([, cantidad]) => cantidad > MAX_UNIDADES_POR_PRODUCTO);
  if (excedido) {
    throw new ErrorNegocio(400, 'CANTIDAD_EXCEDIDA',
      `Máximo ${MAX_UNIDADES_POR_PRODUCTO} unidades por producto.`, { producto_id: excedido[0] });
  }
  return [...mapa.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([producto_id, cantidad]) => ({ producto_id, cantidad }));
}

/** Redondeo monetario a centavos evitando errores de punto flotante. */
function redondear(valor) {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

/** Calcula subtotales y total a partir de renglones con precio. */
function calcularTotales(renglones) {
  const detalle = renglones.map((r) => ({
    ...r,
    subtotal: redondear(r.precio_unitario * r.cantidad),
  }));
  const total = redondear(detalle.reduce((acc, r) => acc + r.subtotal, 0));
  return { detalle, total };
}

function validarFranja(franja, franjasValidas) {
  if (!franjasValidas.includes(franja)) {
    throw new ErrorNegocio(400, 'FRANJA_INVALIDA', 'La franja de entrega no es válida.');
  }
}

module.exports = { normalizarItems, calcularTotales, validarFranja, redondear, MAX_UNIDADES_POR_PRODUCTO };
