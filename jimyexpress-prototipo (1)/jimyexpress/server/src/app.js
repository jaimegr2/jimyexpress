'use strict';
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const { ErrorNegocio } = require('./errores');

const app = express();
app.disable('x-powered-by');
app.use(cors());
app.use(express.json({ limit: '50kb' }));

app.get('/api/salud', (req, res) => res.json({ estado: 'ok' }));
app.use('/api', require('./routes/catalogo'));
app.use('/api', require('./routes/auth'));
app.use('/api', require('./routes/pedidos'));

// Sirve la interfaz compilada (client/dist) en el mismo puerto.
const dist = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((req, res) => res.status(404).json({ codigo: 'NO_ENCONTRADO', mensaje: 'Recurso no encontrado.' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof ErrorNegocio) {
    return res.status(err.status).json({ codigo: err.codigo, mensaje: err.message, detalle: err.detalle });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ codigo: 'JSON_INVALIDO', mensaje: 'El cuerpo de la petición no es JSON válido.' });
  }
  console.error(err);
  return res.status(500).json({ codigo: 'ERROR_INTERNO', mensaje: 'Ocurrió un error inesperado.' });
});

module.exports = app;
