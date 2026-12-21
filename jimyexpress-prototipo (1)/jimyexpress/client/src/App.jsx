import { useState } from 'react';
import Catalogo from './components/Catalogo.jsx';
import Carrito from './components/Carrito.jsx';
import Checkout, { Confirmacion } from './components/Checkout.jsx';

export default function App() {
  const [carrito, setCarrito] = useState({});
  const [vista, setVista] = useState('catalogo');
  const [panel, setPanel] = useState(false);
  const [sesion, setSesion] = useState(null);
  const [pedido, setPedido] = useState(null);
  const unidades = Object.values(carrito).reduce((a, b) => a + b, 0);

  const agregar = (p) => setCarrito((c) => ({ ...c, [p.id]: (c[p.id] || 0) + 1 }));
  const cambiar = (id, cantidad) => setCarrito((c) => {
    const nuevo = { ...c };
    if (cantidad <= 0) delete nuevo[id]; else nuevo[id] = cantidad;
    return nuevo;
  });

  return (
    <>
      <header className="barra">
        <div className="marca" onClick={() => setVista('catalogo')}><span className="logo">J</span><div><b>JimyExpress</b><small>Tu tienda de barrio, hoy mismo en casa</small></div></div>
        <button className="btn-carrito" onClick={() => setPanel(true)} aria-label="Abrir carrito">Carrito{unidades > 0 && <span className="contador">{unidades}</span>}</button>
      </header>
      <main>
        {vista === 'catalogo' && <Catalogo carrito={carrito} onAgregar={agregar} />}
        {vista === 'checkout' && <Checkout carrito={carrito} sesion={sesion} onSesion={setSesion}
          onVolver={() => setVista('catalogo')}
          onConfirmado={(p) => { setPedido(p); setCarrito({}); setVista('confirmacion'); }} />}
        {vista === 'confirmacion' && pedido && <Confirmacion pedido={pedido} onNuevo={() => setVista('catalogo')} />}
      </main>
      {panel && <div className="velo" onClick={() => setPanel(false)} />}
      {panel && <Carrito carrito={carrito} onCambiar={cambiar} onCerrar={() => setPanel(false)}
        onPagar={() => { setPanel(false); setVista('checkout'); }} />}
    </>
  );
}
