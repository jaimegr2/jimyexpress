'use strict';
const express = require('express');
const { pool } = require('../db');
const router = express.Router();

router.get('/categorias', async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT id, nombre FROM categoria ORDER BY nombre');
    res.json(rows);
  } catch (e) { next(e); }
});

// RF-02: catálogo con buscador y filtro por categoría; existencias disponibles en tiempo real.
router.get('/productos', async (req, res, next) => {
  try {
    const filtros = ['p.activo = TRUE'];
    const params = [];
    if (req.query.q) { filtros.push('p.nombre LIKE ?'); params.push(`%${String(req.query.q).slice(0, 60)}%`); }
    if (req.query.categoria) { filtros.push('p.categoria_id = ?'); params.push(Number(req.query.categoria)); }
    const [rows] = await pool.query(
      `SELECT p.id, p.nombre, p.descripcion, p.precio, c.nombre AS categoria, p.categoria_id,
              p.existencias - p.existencias_reservadas AS disponibles
         FROM producto p JOIN categoria c ON c.id = p.categoria_id
        WHERE ${filtros.join(' AND ')}
        ORDER BY c.nombre, p.nombre`, params);
    res.json(rows.map((r) => ({ ...r, agotado: r.disponibles <= 0 })));
  } catch (e) { next(e); }
});

router.get('/productos/:id', async (req, res, next) => {
  try {
    const [[row]] = await pool.query(
      `SELECT id, nombre, descripcion, precio, existencias - existencias_reservadas AS disponibles
         FROM producto WHERE id = ? AND activo = TRUE`, [Number(req.params.id)]);
    if (!row) return res.status(404).json({ codigo: 'PRODUCTO_NO_ENCONTRADO', mensaje: 'Producto no encontrado.' });
    return res.json({ ...row, agotado: row.disponibles <= 0 });
  } catch (e) { return next(e); }
});

module.exports = router;
