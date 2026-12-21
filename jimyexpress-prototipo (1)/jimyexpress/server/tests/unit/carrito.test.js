'use strict';
const { normalizarItems, calcularTotales, validarFranja, redondear } = require('../../src/services/carrito');

describe('Carrito · normalizarItems (RF-03)', () => {
  test('CU-01 fusiona productos repetidos y ordena por id', () => {
    const r = normalizarItems([
      { producto_id: 5, cantidad: 1 }, { producto_id: 2, cantidad: 3 }, { producto_id: 5, cantidad: 2 }]);
    expect(r).toEqual([{ producto_id: 2, cantidad: 3 }, { producto_id: 5, cantidad: 3 }]);
  });
  test('CU-02 rechaza un carrito vacío', () => {
    expect(() => normalizarItems([])).toThrow('El carrito está vacío.');
    expect(() => normalizarItems(undefined)).toThrow('El carrito está vacío.');
  });
  test.each([0, -1, 1.5, 'dos', null])('CU-03 rechaza la cantidad inválida %p', (cantidad) => {
    expect(() => normalizarItems([{ producto_id: 1, cantidad }])).toThrow(/entero mayor que cero/);
  });
  test('CU-04 rechaza un identificador de producto inválido', () => {
    expect(() => normalizarItems([{ producto_id: 'x', cantidad: 1 }])).toThrow(/producto inválido/);
  });
  test('CU-05 limita a 50 unidades por producto, aun repartidas en varios renglones', () => {
    expect(() => normalizarItems([{ producto_id: 1, cantidad: 30 }, { producto_id: 1, cantidad: 21 }]))
      .toThrow(/Máximo 50/);
    expect(normalizarItems([{ producto_id: 1, cantidad: 50 }])).toHaveLength(1);
  });
});

describe('Carrito · calcularTotales', () => {
  test('CU-06 calcula subtotales y total en centavos exactos', () => {
    const { detalle, total } = calcularTotales([
      { producto_id: 1, cantidad: 3, precio_unitario: 0.1 },
      { producto_id: 2, cantidad: 2, precio_unitario: 32.5 }]);
    expect(detalle[0].subtotal).toBe(0.3);
    expect(total).toBe(65.3);
  });
  test('CU-07 un carrito sin renglones válidos suma cero', () => {
    expect(calcularTotales([]).total).toBe(0);
  });
  test('CU-08 redondea a dos decimales', () => {
    expect(redondear(1.005)).toBe(1.01);
    expect(redondear(46.899999)).toBe(46.9);
  });
});

describe('Entrega · validarFranja (RF-05)', () => {
  const franjas = ['09:00-11:00', '11:00-13:00'];
  test('CU-09 acepta una franja existente', () => {
    expect(() => validarFranja('09:00-11:00', franjas)).not.toThrow();
  });
  test('CU-10 rechaza una franja inexistente', () => {
    expect(() => validarFranja('23:00-01:00', franjas)).toThrow(/franja/);
  });
});
