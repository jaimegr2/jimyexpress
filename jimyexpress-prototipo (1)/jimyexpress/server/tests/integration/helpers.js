'use strict';
process.env.NODE_ENV = 'test';
process.env.BCRYPT_COST = process.env.BCRYPT_COST || '12';
const request = require('supertest');
const app = require('../../src/app');
const { pool } = require('../../src/db');
const config = require('../../src/config');
const { initDb } = require('../../scripts/initDb');

const reiniciarBase = () => initDb(config.db);

let contador = 0;
async function registrarCliente() {
  contador += 1;
  const res = await request(app).post('/api/auth/registro').send({
    nombre: `Cliente ${contador}`, correo: `cliente${contador}_${Date.now()}@prueba.mx`, password: 'Segura#2026' });
  return res.body.token;
}

const pedidoValido = (items) => ({
  items, franja_entrega: '11:00-13:00',
  direccion: { calle_numero: 'Reforma 120', codigo_postal: '83000' } });

async function producto(id) {
  const [[p]] = await pool.query('SELECT * FROM producto WHERE id = ?', [id]);
  return p;
}

module.exports = { request, app, pool, reiniciarBase, registrarCliente, pedidoValido, producto };
