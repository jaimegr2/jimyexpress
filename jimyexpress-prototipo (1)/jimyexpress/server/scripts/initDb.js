'use strict';
// Crea el esquema y carga los datos de demostración: npm run db:init
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const config = require('../src/config');

async function initDb(dbConfig = config.db) {
  const conn = await mysql.createConnection({ ...dbConfig, multipleStatements: true });
  const dir = path.join(__dirname, '..', '..', 'database');
  await conn.query(fs.readFileSync(path.join(dir, 'schema.sql'), 'utf8'));
  await conn.query(fs.readFileSync(path.join(dir, 'seed.sql'), 'utf8'));
  await conn.end();
}

if (require.main === module) {
  initDb().then(() => console.log(`Base ${config.db.database} lista.`))
    .catch((e) => { console.error(e); process.exit(1); });
}
module.exports = { initDb };
