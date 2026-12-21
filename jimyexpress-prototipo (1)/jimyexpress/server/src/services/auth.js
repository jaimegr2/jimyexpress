'use strict';
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../db');
const config = require('../config');
const { ErrorNegocio } = require('../errores');

const CORREO_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function registrar({ nombre, correo, password, telefono }) {
  if (!nombre || !CORREO_RE.test(correo || '')) {
    throw new ErrorNegocio(400, 'DATOS_INVALIDOS', 'Nombre y correo válido son obligatorios.');
  }
  if (typeof password !== 'string' || password.length < 8) {
    throw new ErrorNegocio(400, 'PASSWORD_DEBIL', 'La contraseña debe tener al menos 8 caracteres.');
  }
  // Hash adaptativo con sal única incluida en el resultado: no es reversible.
  const hash = await bcrypt.hash(password, config.bcryptCost);
  try {
    const [r] = await pool.query(
      'INSERT INTO usuario (nombre, correo, telefono, password_hash) VALUES (?, ?, ?, ?)',
      [nombre.trim(), correo.toLowerCase().trim(), telefono || null, hash]);
    return emitirToken({ id: r.insertId, nombre: nombre.trim(), rol: 'cliente' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      throw new ErrorNegocio(409, 'USUARIO_EXISTENTE', 'Ya existe una cuenta con ese correo o teléfono.');
    }
    throw err;
  }
}

async function iniciarSesion({ correo, password }) {
  const [[u]] = await pool.query(
    'SELECT id, nombre, rol, password_hash FROM usuario WHERE correo = ?',
    [String(correo || '').toLowerCase().trim()]);
  const ok = u ? await bcrypt.compare(String(password || ''), u.password_hash) : false;
  if (!ok) throw new ErrorNegocio(401, 'CREDENCIALES_INVALIDAS', 'Correo o contraseña incorrectos.');
  return emitirToken(u);
}

function emitirToken(u) {
  const token = jwt.sign({ sub: u.id, rol: u.rol }, config.jwtSecret, { expiresIn: '8h' });
  return { token, usuario: { id: u.id, nombre: u.nombre, rol: u.rol } };
}

module.exports = { registrar, iniciarSesion };
