-- JimyExpress · Esquema relacional (MySQL 8.0 / MariaDB 10.11)
-- Núcleo del prototipo: catálogo, carrito y pedido con reserva de existencias.
-- Las tablas pago, ruta y devolucion forman parte del diseño (sección 4.3 del informe)
-- y se incluyen para conservar la integridad referencial del modelo completo.

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS devolucion, pago, detalle_pedido, pedido, ruta, direccion,
                     producto, categoria, zona_cobertura, usuario;
SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE usuario (
  id             INT PRIMARY KEY AUTO_INCREMENT,
  nombre         VARCHAR(80)  NOT NULL,
  correo         VARCHAR(120) NOT NULL,
  telefono       VARCHAR(15)  NULL,
  password_hash  CHAR(60)     NOT NULL,              -- bcrypt, costo 12; nunca texto plano
  rol            VARCHAR(15)  NOT NULL DEFAULT 'cliente',
  fecha_registro DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_usuario_correo   UNIQUE (correo),
  CONSTRAINT uq_usuario_telefono UNIQUE (telefono),
  CONSTRAINT chk_usuario_rol CHECK (rol IN ('cliente','administrador','repartidor'))
) ENGINE=InnoDB;

CREATE TABLE zona_cobertura (
  codigo_postal CHAR(5) PRIMARY KEY,
  colonia       VARCHAR(80) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE direccion (
  id            INT PRIMARY KEY AUTO_INCREMENT,
  usuario_id    INT NOT NULL,
  calle_numero  VARCHAR(120) NOT NULL,
  colonia       VARCHAR(80)  NOT NULL,
  codigo_postal CHAR(5)      NOT NULL,
  referencias   VARCHAR(200) NULL,
  FOREIGN KEY (usuario_id)    REFERENCES usuario(id)                  ON DELETE RESTRICT,
  FOREIGN KEY (codigo_postal) REFERENCES zona_cobertura(codigo_postal) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE categoria (
  id     INT PRIMARY KEY AUTO_INCREMENT,
  nombre VARCHAR(60) NOT NULL,
  CONSTRAINT uq_categoria_nombre UNIQUE (nombre)
) ENGINE=InnoDB;

CREATE TABLE producto (
  id                     INT PRIMARY KEY AUTO_INCREMENT,
  categoria_id           INT NOT NULL,
  nombre                 VARCHAR(120) NOT NULL,
  descripcion            VARCHAR(255) NULL,
  precio                 DECIMAL(10,2) NOT NULL,
  existencias            INT NOT NULL DEFAULT 0,
  existencias_reservadas INT NOT NULL DEFAULT 0,
  stock_minimo           INT NOT NULL DEFAULT 5,
  activo                 BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT chk_producto_precio      CHECK (precio >= 0),
  CONSTRAINT chk_producto_existencias CHECK (existencias >= 0),
  CONSTRAINT chk_producto_reserva     CHECK (existencias_reservadas BETWEEN 0 AND existencias),
  FOREIGN KEY (categoria_id) REFERENCES categoria(id) ON DELETE RESTRICT,
  INDEX idx_producto_nombre (nombre)
) ENGINE=InnoDB;

CREATE TABLE ruta (
  id             INT PRIMARY KEY AUTO_INCREMENT,
  repartidor_id  INT NOT NULL,
  fecha          DATE NOT NULL,
  franja_horaria VARCHAR(20) NOT NULL,
  estado         VARCHAR(15) NOT NULL DEFAULT 'planeada',
  CONSTRAINT chk_ruta_estado CHECK (estado IN ('planeada','en_curso','concluida')),
  FOREIGN KEY (repartidor_id) REFERENCES usuario(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE pedido (
  id              INT PRIMARY KEY AUTO_INCREMENT,
  cliente_id      INT NOT NULL,
  direccion_id    INT NOT NULL,
  ruta_id         INT NULL,
  estado          VARCHAR(20) NOT NULL DEFAULT 'pendiente_pago',
  franja_entrega  VARCHAR(20) NOT NULL,
  total           DECIMAL(10,2) NOT NULL,
  reserva_expira  DATETIME NOT NULL,
  fecha_creacion  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_pedido_estado CHECK (estado IN
    ('pendiente_pago','confirmado','preparando','en_camino','entregado','cancelado','devuelto')),
  CONSTRAINT chk_pedido_total CHECK (total >= 0),
  FOREIGN KEY (cliente_id)   REFERENCES usuario(id)   ON DELETE RESTRICT,
  FOREIGN KEY (direccion_id) REFERENCES direccion(id) ON DELETE RESTRICT,
  FOREIGN KEY (ruta_id)      REFERENCES ruta(id)      ON DELETE SET NULL,
  INDEX idx_pedido_cliente (cliente_id)
) ENGINE=InnoDB;

CREATE TABLE detalle_pedido (
  id              INT PRIMARY KEY AUTO_INCREMENT,
  pedido_id       INT NOT NULL,
  producto_id     INT NOT NULL,
  cantidad        INT NOT NULL,
  precio_unitario DECIMAL(10,2) NOT NULL,          -- precio vigente al momento de la compra
  CONSTRAINT chk_detalle_cantidad CHECK (cantidad > 0),
  CONSTRAINT chk_detalle_precio   CHECK (precio_unitario >= 0),
  CONSTRAINT uq_pedido_producto UNIQUE (pedido_id, producto_id),
  FOREIGN KEY (pedido_id)   REFERENCES pedido(id)   ON DELETE CASCADE,
  FOREIGN KEY (producto_id) REFERENCES producto(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE pago (
  id                   INT PRIMARY KEY AUTO_INCREMENT,
  pedido_id            INT NOT NULL,
  metodo               VARCHAR(20) NOT NULL,
  estado               VARCHAR(20) NOT NULL DEFAULT 'pendiente',
  monto                DECIMAL(10,2) NOT NULL,
  referencia_proveedor VARCHAR(80) NULL,
  fecha                DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_pago_metodo CHECK (metodo IN ('en_linea','contra_entrega')),
  CONSTRAINT chk_pago_estado CHECK (estado IN ('pendiente','autorizado','rechazado','reembolsado')),
  CONSTRAINT chk_pago_monto  CHECK (monto > 0),
  CONSTRAINT uq_pago_referencia UNIQUE (referencia_proveedor),
  FOREIGN KEY (pedido_id) REFERENCES pedido(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE devolucion (
  id              INT PRIMARY KEY AUTO_INCREMENT,
  pedido_id       INT NOT NULL,
  motivo          VARCHAR(200) NOT NULL,
  estado          VARCHAR(15) NOT NULL DEFAULT 'solicitada',
  monto_reembolso DECIMAL(10,2) NULL,
  fecha_solicitud DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_devolucion_estado CHECK (estado IN ('solicitada','aprobada','rechazada')),
  FOREIGN KEY (pedido_id) REFERENCES pedido(id) ON DELETE RESTRICT
) ENGINE=InnoDB;
