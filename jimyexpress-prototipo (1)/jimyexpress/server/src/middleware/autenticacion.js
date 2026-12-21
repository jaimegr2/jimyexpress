'use strict';
const jwt = require('jsonwebtoken');
const config = require('../config');

function requiereSesion(req, res, next) {
  const [tipo, token] = (req.headers.authorization || '').split(' ');
  if (tipo !== 'Bearer' || !token) {
    return res.status(401).json({ codigo: 'SIN_SESION', mensaje: 'Inicia sesión para continuar.' });
  }
  try {
    const datos = jwt.verify(token, config.jwtSecret);
    req.usuario = { id: datos.sub, rol: datos.rol };
    return next();
  } catch {
    return res.status(401).json({ codigo: 'SESION_INVALIDA', mensaje: 'La sesión expiró.' });
  }
}
module.exports = { requiereSesion };
