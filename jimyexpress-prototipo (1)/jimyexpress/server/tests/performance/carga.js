'use strict';
// Prueba de carga (RNF-01): 200 usuarios concurrentes sobre el catálogo durante 20 s.
const autocannon = require('autocannon');
const app = require('../../src/app');
const { pool } = require('../../src/db');

const escenarios = [
  { nombre: 'Catálogo completo', path: '/api/productos' },
  { nombre: 'Búsqueda por nombre', path: '/api/productos?q=leche' },
  { nombre: 'Filtro por categoría', path: '/api/productos?categoria=1' },
];

async function main() {
  const server = app.listen(0);
  const { port } = server.address();
  const resultados = [];
  for (const e of escenarios) {
    const r = await autocannon({ url: `http://127.0.0.1:${port}${e.path}`, connections: 200, duration: 20 });
    server.closeIdleConnections?.();
    resultados.push({ escenario: e.nombre, conexiones: 200, solicitudes: r.requests.total,
      por_segundo: Math.round(r.requests.average), p50_ms: r.latency.p50, p90_ms: r.latency.p90,
      p99_ms: r.latency.p99, max_ms: r.latency.max, errores: r.errors + r.non2xx, timeouts: r.timeouts });
  }
  console.table(resultados);
  require('fs').writeFileSync(require('path').join(__dirname, 'resultados.json'), JSON.stringify(resultados, null, 2));
  await new Promise((ok) => server.close(ok));   // espera a que terminen las solicitudes en curso
  await new Promise((ok) => setTimeout(ok, 2000));  // deja concluir las consultas abandonadas por el cliente de carga
  await pool.end();
}
main();
