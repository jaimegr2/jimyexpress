import { useEffect, useState } from 'react';
import { api, moneda } from '../api.js';

export default function Carrito({ carrito, onCambiar, onCerrar, onPagar }) {
  const [cotizacion, setCotizacion] = useState(null);
  const items = Object.entries(carrito).map(([producto_id, cantidad]) => ({ producto_id: Number(producto_id), cantidad }));

  useEffect(() => {
    if (items.length === 0) { setCotizacion(null); return; }
    api.cotizar(items).then(setCotizacion).catch(() => setCotizacion(null));
  }, [JSON.stringify(carrito)]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <aside className="panel" aria-label="Carrito">
      <header><h2>Tu carrito</h2><button className="cerrar" onClick={onCerrar} aria-label="Cerrar">×</button></header>
      {items.length === 0 ? <p className="vacio">Tu carrito está vacío.</p> : (
        <>
          <ul className="lista">
            {cotizacion?.detalle.map((d) => (
              <li key={d.producto_id}>
                <div><b>{d.nombre}</b><small>{moneda(d.precio_unitario)} c/u</small></div>
                <div className="cantidad">
                  <button aria-label="Quitar uno" onClick={() => onCambiar(d.producto_id, d.cantidad - 1)}>−</button>
                  <span>{d.cantidad}</span>
                  <button aria-label="Agregar uno" onClick={() => onCambiar(d.producto_id, d.cantidad + 1)}>+</button>
                </div>
                <b>{moneda(d.subtotal)}</b>
              </li>
            ))}
          </ul>
          {cotizacion?.avisos.length > 0 && (
            <div className="aviso">{cotizacion.avisos.map((a) => (
              <p key={a.producto_id}>«{a.nombre}»: solo quedan {a.disponibles}. Ajusta la cantidad.</p>))}</div>
          )}
          <footer>
            <div className="total"><span>Total</span><strong>{moneda(cotizacion?.total || 0)}</strong></div>
            <button className="primario" disabled={!cotizacion || cotizacion.avisos.length > 0} onClick={onPagar}>Continuar</button>
          </footer>
        </>
      )}
    </aside>
  );
}
