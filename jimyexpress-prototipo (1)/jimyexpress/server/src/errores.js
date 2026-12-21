'use strict';
/** Error de negocio con código HTTP y detalle opcional para el cliente. */
class ErrorNegocio extends Error {
  constructor(status, codigo, mensaje, detalle) {
    super(mensaje);
    this.status = status;
    this.codigo = codigo;
    this.detalle = detalle;
  }
}
module.exports = { ErrorNegocio };
