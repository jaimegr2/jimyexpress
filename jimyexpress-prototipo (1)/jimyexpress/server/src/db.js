'use strict';
const mysql = require('mysql2/promise');
const config = require('./config');

const pool = mysql.createPool({ ...config.db, waitForConnections: true, decimalNumbers: true });

/** Ejecuta fn dentro de una transacción; hace ROLLBACK ante cualquier error. */
async function transaccion(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const resultado = await fn(conn);
    await conn.commit();
    return resultado;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = { pool, transaccion };
