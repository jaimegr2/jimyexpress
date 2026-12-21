import { useEffect, useState } from 'react';
import { api, moneda } from '../api.js';

export default function Checkout({ carrito, sesion, onSesion, onConfirmado, onVolver }) {
  const [modo, setModo] = useState('registro');
  const [cuenta, setCuenta] = useState({ nombre: '', correo: '', password: '' });
  const [dir, setDir] = useState({ calle_numero: '', codigo_postal: '', referencias: '' });
  const [franjas, setFranjas] = useState([]);
  const [franja, setFranja] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => { api.franjas().then((f) => { setFranjas(f); setFranja(f[0]); }); }, []);

  async function entrar(e) {
    e.preventDefault(); setError('');
    try { onSesion(modo === 'registro' ? await api.registro(cuenta) : await api.login(cuenta)); }
    catch (err) { setError(err.message); }
  }

  async function confirmar(e) {
    e.preventDefault(); setError(''); setEnviando(true);
    const items = Object.entries(carrito).map(([producto_id, cantidad]) => ({ producto_id: Number(producto_id), cantidad }));
    try { onConfirmado(await api.crearPedido({ items, direccion: dir, franja_entrega: franja }, sesion.token)); }
    catch (err) {
      setError(err.codigo === 'SIN_EXISTENCIAS'
        ? `Mientras comprabas se agotó: ${err.detalle.map((d) => d.nombre).join(', ')}. Revisa tu carrito.`
        : err.message);
    } finally { setEnviando(false); }
  }

  return (
    <section className="checkout">
      <button className="enlace" onClick={onVolver}>← Seguir comprando</button>
      {!sesion ? (
        <form onSubmit={entrar} className="tarjeta-form">
          <h2>{modo === 'registro' ? 'Crea tu cuenta' : 'Inicia sesión'}</h2>
          {modo === 'registro' && <label>Nombre<input required value={cuenta.nombre} onChange={(e) => setCuenta({ ...cuenta, nombre: e.target.value })} /></label>}
          <label>Correo<input type="email" required value={cuenta.correo} onChange={(e) => setCuenta({ ...cuenta, correo: e.target.value })} /></label>
          <label>Contraseña<input type="password" required minLength={8} value={cuenta.password} onChange={(e) => setCuenta({ ...cuenta, password: e.target.value })} /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="primario">{modo === 'registro' ? 'Crear cuenta' : 'Entrar'}</button>
          <button type="button" className="enlace" onClick={() => setModo(modo === 'registro' ? 'login' : 'registro')}>
            {modo === 'registro' ? '¿Ya tienes cuenta? Inicia sesión' : '¿Eres nuevo? Crea tu cuenta'}</button>
        </form>
      ) : (
        <form onSubmit={confirmar} className="tarjeta-form">
          <h2>¿A dónde lo llevamos?</h2>
          <label>Calle y número<input required value={dir.calle_numero} onChange={(e) => setDir({ ...dir, calle_numero: e.target.value })} /></label>
          <label>Código postal<input required pattern="\d{5}" inputMode="numeric" maxLength={5} value={dir.codigo_postal} onChange={(e) => setDir({ ...dir, codigo_postal: e.target.value })} /></label>
          <label>Referencias (opcional)<input value={dir.referencias} onChange={(e) => setDir({ ...dir, referencias: e.target.value })} /></label>
          <fieldset><legend>Horario de entrega (hoy)</legend>
            <div className="franjas">{franjas.map((f) => (
              <label key={f} className={f === franja ? 'franja activa' : 'franja'}>
                <input type="radio" name="franja" value={f} checked={f === franja} onChange={() => setFranja(f)} />{f}</label>))}</div>
          </fieldset>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="primario" disabled={enviando}>{enviando ? 'Apartando tus productos…' : 'Confirmar pedido'}</button>
        </form>
      )}
    </section>
  );
}

export function Confirmacion({ pedido, onNuevo }) {
  return (
    <section className="confirmacion tarjeta-form" data-testid="confirmacion">
      <div className="check">✓</div>
      <h2>¡Pedido #{pedido.id} recibido!</h2>
      <p>Apartamos tus productos por <b>{pedido.minutos_reserva} minutos</b> mientras completas el pago. Entrega hoy entre <b>{pedido.franja_entrega}</b>.</p>
      <ul className="lista">{pedido.detalle.map((d) => (
        <li key={d.producto_id}><div><b>{d.nombre}</b><small>{d.cantidad} × {moneda(d.precio_unitario)}</small></div><b>{moneda(d.subtotal)}</b></li>))}</ul>
      <div className="total"><span>Total</span><strong>{moneda(pedido.total)}</strong></div>
      <p className="estado">Estado: <span className="badge ambar">Pendiente de pago</span></p>
      <button className="primario" onClick={onNuevo}>Volver a la tienda</button>
    </section>
  );
}
