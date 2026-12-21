'use strict';
const express = require('express');
const { registrar, iniciarSesion } = require('../services/auth');
const router = express.Router();

router.post('/auth/registro', async (req, res, next) => {
  try { res.status(201).json(await registrar(req.body)); } catch (e) { next(e); }
});
router.post('/auth/login', async (req, res, next) => {
  try { res.json(await iniciarSesion(req.body)); } catch (e) { next(e); }
});
module.exports = router;
