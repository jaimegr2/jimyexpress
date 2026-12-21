[README.md](https://github.com/user-attachments/files/36626042/README.md)
# JimyExpress — prototipo (núcleo)

Tienda en línea con entrega a domicilio el mismo día. Este prototipo implementa el **núcleo** del
caso de uso «Comprar productos»: catálogo, carrito y pedido con **reserva atómica de existencias**.
Pago en línea, rutas express, cancelaciones y devoluciones están diseñados (ver informe) pero no implementados.

| Capa | Tecnología |
|---|---|
| Interfaz | React 19 + Vite |
| Servidor | Node.js 22 + Express 5 |
| Base de datos | MySQL 8.0 (probado también en MariaDB 10.11) |
| Seguridad | bcrypt (costo 12) + JWT |
| Pruebas | Jest, Supertest, Puppeteer, Autocannon, ESLint |

## Estructura
```
database/   schema.sql (restricciones PK, FK, UNIQUE, CHECK) y seed.sql (datos ficticios)
server/     API REST (src/), pruebas unitarias, de integración, de sistema y de carga (tests/)
client/     interfaz React adaptable a celular
.github/    flujo de integración continua (GitHub Actions)
```

## Puesta en marcha
Requisitos: Node.js 22 y MySQL 8.0 (o MariaDB ≥ 10.4).

```bash
# 1. Base de datos y usuario
mysql -uroot -e "CREATE DATABASE jimyexpress; CREATE DATABASE jimyexpress_test;
  CREATE USER 'jimy'@'localhost' IDENTIFIED BY 'jimy_dev';
  GRANT ALL ON jimyexpress.* TO 'jimy'@'localhost'; GRANT ALL ON jimyexpress_test.* TO 'jimy'@'localhost';"

# 2. Servidor
cd server && npm install && npm run db:init

# 3. Interfaz
cd ../client && npm install && npm run build

# 4. Ejecutar (sirve la API y la interfaz en http://localhost:3000)
cd ../server && npm start
```
Variables opcionales: `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `JWT_SECRET`, `PORT`.
Códigos postales con cobertura en los datos de ejemplo: 83000, 83010, 83020 y 83040.

## Pruebas
```bash
cd server
npm test                     # unitarias + integración (usa la base jimyexpress_test)
npm run test:coverage        # con reporte de cobertura
npm run lint                 # análisis estático
NODE_ENV=test node tests/sistema/flujoCompra.js          # sistema (requiere Chrome y client/dist)
npm run perf                                              # carga: 200 conexiones, 20 s por escenario
NODE_ENV=test node tests/experimentos/condicionCarrera.js # experimento de concurrencia
```

## API
| Método | Ruta | Descripción |
|---|---|---|
| GET | /api/productos?q=&categoria= | Catálogo con existencias disponibles |
| GET | /api/categorias, /api/franjas | Catálogos auxiliares |
| POST | /api/carrito/cotizar | Totales y avisos de disponibilidad (no reserva) |
| POST | /api/auth/registro, /api/auth/login | Cuenta de cliente (devuelve JWT) |
| POST | /api/pedidos | Crea el pedido y reserva existencias (requiere sesión) |
| GET | /api/pedidos/:id | Consulta un pedido propio |
