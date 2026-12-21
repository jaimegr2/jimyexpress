'use strict';
// Pruebas de sistema (extremo a extremo) en un navegador real: flujo «Comprar productos».
// Requiere la interfaz compilada (client/dist) y Chrome. Uso: node tests/sistema/flujoCompra.js
const path = require('path');
const fs = require('fs');
const puppeteer = require('puppeteer-core');
const app = require('../../src/app');
const { pool } = require('../../src/db');
const { initDb } = require('../../scripts/initDb');
const config = require('../../src/config');

const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const CAPTURAS = path.join(__dirname, 'capturas');
fs.mkdirSync(CAPTURAS, { recursive: true });
const resultados = [];

async function caso(id, nombre, fn) {
  const t0 = Date.now();
  try { const nota = await fn(); resultados.push({ id, nombre, resultado: 'Aprobado', nota: nota || '', ms: Date.now() - t0 }); }
  catch (e) { resultados.push({ id, nombre, resultado: 'Fallido', nota: e.message, ms: Date.now() - t0 }); }
}
const afirmar = (cond, msg) => { if (!cond) throw new Error(msg); };
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function clicTexto(page, selector, texto) {
  await page.waitForFunction((s, t) => [...document.querySelectorAll(s)].some((e) => e.textContent.includes(t)), {}, selector, texto);
  await page.evaluate((s, t) => [...document.querySelectorAll(s)].find((e) => e.textContent.includes(t)).click(), selector, texto);
}
async function agregar(page, id, veces = 1) {
  await page.waitForSelector(`[data-testid="producto-${id}"] .agregar:not([disabled])`);
  for (let i = 0; i < veces; i += 1) {
    await page.click(`[data-testid="producto-${id}"] .agregar`);
    await espera(80);
  }
}
async function registrar(page, correo) {
  await page.type('input[type=email]', correo);
  const inputs = await page.$$('.tarjeta-form input');
  await inputs[0].type('Cliente Demo');
  await page.type('input[type=password]', 'Segura#2026');
  await clicTexto(page, 'button', 'Crear cuenta');
  await page.waitForSelector('input[inputmode=numeric]');
}
async function capturar(page, nombre) { await page.screenshot({ path: path.join(CAPTURAS, `${nombre}.png`) }); }

(async () => {
  await initDb(config.db);
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });

  await caso('CS-01', 'El catálogo carga y muestra productos en menos de 3 s (RNF-01)', async () => {
    const t0 = Date.now();
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid^=producto-]');
    const ms = Date.now() - t0;
    const n = await page.$$eval('[data-testid^=producto-]', (e) => e.length);
    afirmar(n === 16 && ms < 3000, `productos=${n}, ${ms} ms`);
    await espera(300); await capturar(page, '01_catalogo_escritorio');
    return `16 productos visibles en ${ms} ms`;
  });

  await caso('CS-02', 'Buscar «leche» filtra el catálogo', async () => {
    await page.type('.buscador input', 'leche');
    await page.waitForFunction(() => document.querySelectorAll('[data-testid^=producto-]').length === 1);
    const t = await page.$eval('[data-testid^=producto-] h3', (e) => e.textContent);
    afirmar(t === 'Leche entera 1 L', t);
    await page.focus('.buscador input');
    for (let i = 0; i < 'leche'.length; i += 1) await page.keyboard.press('Backspace');
    await page.waitForFunction(() => document.querySelectorAll('[data-testid^=producto-]').length === 16);
    return 'Un resultado: Leche entera 1 L';
  });

  await caso('CS-03', 'Un producto agotado no se puede agregar', async () => {
    const off = await page.$eval('[data-testid="producto-13"] .agregar', (b) => b.disabled);
    afirmar(off, 'botón habilitado');
    return 'Botón «Sin existencias» deshabilitado';
  });

  await caso('CS-04', 'Agregar productos y ver el total en el carrito', async () => {
    await agregar(page, 1, 2); await agregar(page, 8, 1);
    await page.click('.btn-carrito');
    await page.waitForFunction(() => document.querySelector('.panel .total strong')?.textContent.includes('93.50'));
    await capturar(page, '02_carrito');
    return '2 × Arroz + 1 × Leche = $93.50';
  });

  await caso('CS-05', 'Comprar: registro, dirección, franja y confirmación con reserva', async () => {
    await clicTexto(page, '.panel button', 'Continuar');
    await registrar(page, 'demo1@prueba.mx');
    await page.type('.tarjeta-form input', 'Av. Reforma 120');
    await page.type('input[inputmode=numeric]', '83000');
    await clicTexto(page, '.franja', '13:00-15:00');
    await capturar(page, '03_checkout');
    await clicTexto(page, 'button', 'Confirmar pedido');
    await page.waitForSelector('[data-testid=confirmacion]');
    await espera(200); await capturar(page, '04_confirmacion');
    const [[p]] = await pool.query('SELECT existencias, existencias_reservadas FROM producto WHERE id = 1');
    afirmar(p.existencias === 40 && p.existencias_reservadas === 2, JSON.stringify(p));
    return 'Pedido #1 en «Pendiente de pago»; arroz: 2 reservadas, 40 físicas';
  });

  await caso('CS-06', 'Dirección fuera de cobertura muestra un aviso y no crea pedido', async () => {
    await clicTexto(page, 'button', 'Volver a la tienda');
    await agregar(page, 7, 1);
    await page.click('.btn-carrito');
    await page.waitForSelector('.panel .primario:not([disabled])');
    await clicTexto(page, '.panel button', 'Continuar');
    await page.waitForSelector('input[inputmode=numeric]');
    await page.type('.tarjeta-form input', 'Calle Lejana 9');
    await page.type('input[inputmode=numeric]', '99999');
    await clicTexto(page, 'button', 'Confirmar pedido');
    await page.waitForSelector('.error');
    const msg = await page.$eval('.error', (e) => e.textContent);
    await capturar(page, '05_fuera_cobertura');
    const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM pedido');
    afirmar(/no entregamos/.test(msg) && n === 1, `${msg} / pedidos=${n}`);
    return `Mensaje: «${msg}»`;
  });

  await caso('CS-07', 'Si otro cliente aparta el último artículo, se avisa al confirmar', async () => {
    const p2 = await browser.newPage(); await p2.setViewport({ width: 1280, height: 800 });
    await p2.goto(base); await p2.waitForSelector('[data-testid="producto-10"]');
    await agregar(p2, 10, 1);
    await p2.click('.btn-carrito');
    await p2.waitForSelector('.panel .primario:not([disabled])');
    await clicTexto(p2, '.panel button', 'Continuar');
    await registrar(p2, 'demo2@prueba.mx');
    await p2.type('.tarjeta-form input', 'Pitic 45'); await p2.type('input[inputmode=numeric]', '83020');
    // Otro cliente compra el último café a través de la API antes de que se confirme.
    const otro = await (await fetch(`${base}/api/auth/registro`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre: 'Rápido', correo: 'rapido@prueba.mx', password: 'Segura#2026' }) })).json();
    const r = await fetch(`${base}/api/pedidos`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${otro.token}` },
      body: JSON.stringify({ items: [{ producto_id: 10, cantidad: 1 }], franja_entrega: '09:00-11:00', direccion: { calle_numero: 'X 1', codigo_postal: '83000' } }) });
    afirmar(r.status === 201, `pedido rival ${r.status}`);
    await clicTexto(p2, 'button', 'Confirmar pedido');
    await p2.waitForSelector('.error');
    const msg = await p2.$eval('.error', (e) => e.textContent);
    await capturar(p2, '06_agotado_al_confirmar');
    afirmar(/se agotó/.test(msg), msg);
    await p2.close();
    return `Mensaje: «${msg}»`;
  });

  await caso('CS-08', 'Vista móvil (390 × 844) sin desplazamiento horizontal (RNF-05)', async () => {
    const m = await browser.newPage();
    await m.setViewport({ width: 390, height: 844, isMobile: true, deviceScaleFactor: 2 });
    await m.goto(base); await m.waitForSelector('[data-testid^=producto-]'); await espera(300);
    const desborde = await m.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    await capturar(m, '07_catalogo_movil');
    afirmar(!desborde, 'hay desplazamiento horizontal');
    await m.close();
    return 'Sin desbordamiento horizontal';
  });

  console.table(resultados);
  fs.writeFileSync(path.join(__dirname, 'resultados.json'), JSON.stringify(resultados, null, 2));
  await browser.close();
  await new Promise((ok) => server.close(ok));
  await pool.end();
  process.exit(resultados.some((r) => r.resultado === 'Fallido') ? 1 : 0);
})();
