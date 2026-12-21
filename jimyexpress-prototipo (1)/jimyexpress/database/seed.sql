-- Datos de demostración (ficticios)
INSERT INTO zona_cobertura (codigo_postal, colonia) VALUES
 ('83000','Centro'), ('83010','San Benito'), ('83020','Pitic'), ('83040','Modelo');

INSERT INTO categoria (nombre) VALUES ('Abarrotes'), ('Bebidas'), ('Limpieza'), ('Cuidado personal');

INSERT INTO producto (categoria_id, nombre, descripcion, precio, existencias, stock_minimo) VALUES
 (1,'Arroz blanco 1 kg','Arroz de grano largo',32.50,40,8),
 (1,'Frijol negro 1 kg','Frijol seleccionado',41.00,25,6),
 (1,'Aceite vegetal 900 ml','Aceite comestible',46.90,18,5),
 (1,'Azúcar estándar 1 kg','Azúcar de caña',34.00,30,6),
 (1,'Pasta para sopa 200 g','Fideo delgado',12.50,60,10),
 (1,'Atún en agua 140 g','Lata de atún',24.90,3,5),
 (2,'Agua natural 1.5 L','Agua purificada',15.00,48,12),
 (2,'Leche entera 1 L','Leche pasteurizada',28.50,20,8),
 (2,'Jugo de naranja 1 L','Néctar de naranja',27.00,12,4),
 (2,'Café soluble 120 g','Café instantáneo',89.00,1,3),
 (3,'Detergente en polvo 1 kg','Para ropa blanca y de color',52.00,15,4),
 (3,'Cloro 950 ml','Blanqueador desinfectante',19.50,22,5),
 (3,'Jabón lavatrastes 750 ml','Aroma limón',36.00,0,4),
 (4,'Papel higiénico 4 rollos','Doble hoja',38.00,30,6),
 (4,'Pasta dental 100 ml','Protección anticaries',33.00,16,4),
 (4,'Jabón de tocador 3 piezas','Jabón neutro',42.00,14,4);
