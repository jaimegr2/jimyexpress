'use strict';
const express = require('express');
const config = require('../config');
const { requiereSesion } = require('../middleware/autenticacion');
const { crearPedido, obtenerPedido, cotizarCarrito } = require('../services/pedidos');
const router = express.Router();

router.get('/franjas', (req, res) => res.json(config.franjas));

router.post('/carrito/cotizar', async (req, res, next) => {
  try { res.json(await cotizarCarrito(req.body.items)); } catch (e) { next(e); }
});

router.post('/pedidos', requiereSesion, async (req, res, next) => {
  try { res.status(201).json(await crearPedido(req.usuario.id, req.body)); } catch (e) { next(e); }
});

router.get('/pedidos/:id', requiereSesion, async (req, res, next) => {
  try { res.json(await obtenerPedido(req.usuario.id, Number(req.params.id))); } catch (e) { next(e); }
});

module.exports = router;
