'use strict';
// Configuración por variables de entorno (valores por defecto solo para desarrollo local).
const env = process.env;
module.exports = {
  port: Number(env.PORT || 3000),
  db: {
    host: env.DB_HOST || 'localhost',
    user: env.DB_USER || 'jimy',
    password: env.DB_PASSWORD || 'jimy_dev',
    database: env.DB_NAME || (env.NODE_ENV === 'test' ? 'jimyexpress_test' : 'jimyexpress'),
    connectionLimit: Number(env.DB_POOL || 20),
  },
  jwtSecret: env.JWT_SECRET || 'solo-para-desarrollo-cambiar-en-produccion',
  bcryptCost: Number(env.BCRYPT_COST || 12),
  minutosReserva: 15,
  franjas: ['09:00-11:00', '11:00-13:00', '13:00-15:00', '15:00-17:00', '17:00-19:00'],
};
