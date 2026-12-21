'use strict';
// Experimento de contraste: reserva «leer y luego escribir» frente a reserva atómica.
// 20 compras simultáneas de 1 unidad sobre un producto con 3 existencias.
process.env.NODE_ENV = 'test';
const { pool } = require('../../src/db');
const config = require('../../src/config');
const { initDb } = require('../../scripts/initDb');

const ID = 6;         // Atún en agua: 3 existencias en los datos de prueba
const COMPRAS = 20;
const espera = () => new Promise((ok) => setTimeout(ok, Math.random() * 5));

async function reservaIngenua() {
  const conn = await pool.getConnection();
  try {
    const [[p]] = await conn.query('SELECT existencias, existencias_reservadas FROM producto WHERE id = ?', [ID]);
    await espera(); // tiempo de procesamiento entre la lectura y la escritura
    if (p.existencias - p.existencias_reservadas < 1) return false;
    await conn.query('UPDATE producto SET existencias_reservadas = ? WHERE id = ?', [p.existencias_reservadas + 1, ID]);
    return true;
  } finally { conn.release(); }
}

async function reservaAtomica() {
  await espera();
  const [r] = await pool.query(
    `UPDATE producto SET existencias_reservadas = existencias_reservadas + 1
      WHERE id = ? AND existencias - existencias_reservadas >= 1`, [ID]);
  return r.affectedRows === 1;
}

async function correr(nombre, fn) {
  await initDb(config.db);
  const res = await Promise.all(Array.from({ length: COMPRAS }, fn));
  const [[p]] = await pool.query('SELECT existencias_reservadas FROM producto WHERE id = ?', [ID]);
  return { estrategia: nombre, compras_aceptadas: res.filter(Boolean).length, reservadas_en_bd: p.existencias_reservadas, existencias: 3 };
}

(async () => {
  const filas = [];
  for (let i = 0; i < 5; i += 1) {
    filas.push({ corrida: i + 1, ...(await correr('Leer y luego escribir', reservaIngenua)) });
    filas.push({ corrida: i + 1, ...(await correr('UPDATE condicional (atómica)', reservaAtomica)) });
  }
  console.table(filas);
  require('fs').writeFileSync(require('path').join(__dirname, 'resultados.json'), JSON.stringify(filas, null, 2));
  await pool.end();
})();
