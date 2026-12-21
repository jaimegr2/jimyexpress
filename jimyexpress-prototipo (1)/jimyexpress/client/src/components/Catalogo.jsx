import { useEffect, useState } from 'react';
import { api, moneda } from '../api.js';

const iniciales = (nombre) => nombre.split(' ').filter((p) => p.length > 2 && /^\D/.test(p))
  .slice(0, 2).map((p) => p[0]).join('').toUpperCase();

export default function Catalogo({ carrito, onAgregar }) {
  const [categorias, setCategorias] = useState([]);
  const [productos, setProductos] = useState([]);
  const [q, setQ] = useState('');
  const [categoria, setCategoria] = useState('');
  const [cargando, setCargando] = useState(true);

  useEffect(() => { api.categorias().then(setCategorias); }, []);
  useEffect(() => {
    setCargando(true);
    const t = setTimeout(() => api.productos(q, categoria).then(setProductos).finally(() => setCargando(false)), 200);
    return () => clearTimeout(t);
  }, [q, categoria]);

  return (
    <section>
      <div className="buscador">
        <input aria-label="Buscar productos" placeholder="Buscar arroz, leche, jabón…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="chips" role="tablist" aria-label="Categorías">
        <button className={!categoria ? 'chip activo' : 'chip'} onClick={() => setCategoria('')}>Todo</button>
        {categorias.map((c) => (
          <button key={c.id} className={String(categoria) === String(c.id) ? 'chip activo' : 'chip'} onClick={() => setCategoria(c.id)}>{c.nombre}</button>
        ))}
      </div>
      {!cargando && productos.length === 0 && <p className="vacio">No encontramos productos con esa búsqueda.</p>}
      <div className="rejilla">
        {productos.map((p) => {
          const enCarrito = carrito[p.id] || 0;
          const sinMas = p.agotado || enCarrito >= p.disponibles;
          return (
            <article key={p.id} className={p.agotado ? 'tarjeta agotada' : 'tarjeta'} data-testid={`producto-${p.id}`}>
              <div className={`miniatura cat${p.categoria_id}`}>{iniciales(p.nombre)}</div>
              <div className="info">
                <span className="categoria">{p.categoria}</span>
                <h3>{p.nombre}</h3>
                <div className="pie">
                  <strong>{moneda(p.precio)}</strong>
                  {p.agotado ? <span className="badge rojo">Agotado</span>
                    : p.disponibles <= 3 ? <span className="badge ambar">Quedan {p.disponibles}</span> : null}
                </div>
                <button className="agregar" disabled={sinMas} onClick={() => onAgregar(p)}>
                  {p.agotado ? 'Sin existencias' : enCarrito ? `Agregar otro (${enCarrito})` : 'Agregar'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
