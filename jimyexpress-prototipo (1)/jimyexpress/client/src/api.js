// Cliente HTTP mínimo para la API de JimyExpress.
async function peticion(ruta, { metodo = 'GET', cuerpo, token } = {}) {
  const res = await fetch(`/api${ruta}`, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const datos = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(datos.mensaje || 'Error de red'); e.codigo = datos.codigo; e.detalle = datos.detalle; throw e; }
  return datos;
}
export const api = {
  categorias: () => peticion('/categorias'),
  productos: (q, categoria) => {
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (categoria) p.set('categoria', categoria);
    return peticion(`/productos?${p}`);
  },
  franjas: () => peticion('/franjas'),
  cotizar: (items) => peticion('/carrito/cotizar', { metodo: 'POST', cuerpo: { items } }),
  registro: (datos) => peticion('/auth/registro', { metodo: 'POST', cuerpo: datos }),
  login: (datos) => peticion('/auth/login', { metodo: 'POST', cuerpo: datos }),
  crearPedido: (pedido, token) => peticion('/pedidos', { metodo: 'POST', cuerpo: pedido, token }),
};
export const moneda = (n) => Number(n).toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
