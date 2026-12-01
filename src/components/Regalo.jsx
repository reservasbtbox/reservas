import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import fotoTarjeta from '../assets/tarjeta-regalo.jpg';
import { MODO_DEMO } from '../config.js';
import { esUrlSegura, euros } from '../utils.js';
import Proximamente from './Proximamente.jsx';

const VACIO = {
  compradorNombre: '', compradorApellidos: '', emailComprador: '', telComprador: '',
  para: '', nombre: '', apellidos: '', telefono: '', email: '', dedicatoria: '', website: '',
};
const TELEFONO = { type: 'tel', maxLength: 30, pattern: '[^0-9]*([0-9][^0-9]*){9,}', title: 'Al menos 9 dígitos' };

function Campo({ id, etiqueta, opcional, ...props }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold mb-1.5">
        {etiqueta} {opcional && <span className="font-normal text-[#8fa4ba]">(opcional)</span>}
      </label>
      <input id={id} className="campo" required={!opcional} {...props} />
    </div>
  );
}

// Página "Tarjeta regalo" (#/regalo): tarjeta de clases del gimnasio que se paga online y llega por email.
export default function Regalo({ pagoCancelado }) {
  const [config, setConfig] = useState(null);
  const [errorCarga, setErrorCarga] = useState('');
  const [datos, setDatos] = useState(VACIO);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const errorRef = useRef(null);

  useEffect(() => {
    api.config().then((r) => setConfig(r.config)).catch((e) => setErrorCarga(e.message));
  }, []);

  // Al volver atrás desde Stripe el navegador puede restaurar la página con el botón bloqueado.
  useEffect(() => {
    const alMostrar = (e) => e.persisted && setEnviando(false);
    window.addEventListener('pageshow', alMostrar);
    return () => window.removeEventListener('pageshow', alMostrar);
  }, []);

  const set = (k) => (e) => setDatos((d) => ({ ...d, [k]: e.target.value }));
  const oferta = config?.tarjetaRegalo;

  async function comprar(e) {
    e.preventDefault();
    setError('');
    if (!e.currentTarget.reportValidity()) return;
    setEnviando(true);
    try {
      const d = Object.fromEntries(Object.entries(datos).map(([k, v]) => [k, v.trim()]));
      // "Para mí": la tarjeta lleva los datos de quien compra.
      const paraMi = d.para === 'mi';
      const r = await api.comprarRegalo({
        comprador: `${d.compradorNombre} ${d.compradorApellidos}`,
        emailComprador: d.emailComprador,
        telComprador: d.telComprador,
        nombre: paraMi ? d.compradorNombre : d.nombre,
        apellidos: paraMi ? d.compradorApellidos : d.apellidos,
        telefono: paraMi ? d.telComprador : d.telefono,
        email: paraMi ? d.emailComprador : d.email,
        dedicatoria: paraMi ? '' : d.dedicatoria,
        website: d.website,
      });
      // Solo se sale de la web hacia el pago de Stripe, nunca a otra dirección que devuelva el servidor.
      if (!MODO_DEMO && !esUrlSegura(r.url, ['checkout.stripe.com'])) throw new Error('No se pudo iniciar el pago. Inténtalo de nuevo en unos minutos.');
      window.location.assign(r.url);
    } catch (err) {
      setEnviando(false);
      setError(err.message);
      requestAnimationFrame(() => errorRef.current?.focus());
    }
  }

  if (errorCarga) return <p className="aviso-error max-w-xl mx-auto">{errorCarga}</p>;
  if (!config) {
    return (
      <div className="text-center py-16">
        <span className="spinner" aria-label="Cargando" />
      </div>
    );
  }
  if (config.reservasAbiertas === false) return <Proximamente />;
  if (!oferta) return <p className="aviso max-w-xl mx-auto">La tarjeta regalo no está disponible ahora mismo.</p>;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(340px,1.1fr)] gap-8 items-start">
      <div className="text-center lg:text-left">
        <h1 className="titular text-[34px] sm:text-[48px]">
          <span className="block text-white">Regala</span>
          <span className="block text-[#14b4ff]">entrenamiento</span>
        </h1>
        <div className="raya mt-5 mx-auto lg:mx-0" />
        <p className="text-[#d9e6f2] text-lg mt-5">
          <strong>{oferta.clases} clases</strong> del gimnasio por <strong>{euros(oferta.precio)}</strong>, válidas durante {oferta.validezMeses} meses desde la
          compra.
        </p>
        <img src={fotoTarjeta} alt={`Tarjeta regalo BTBOX de ${oferta.clases} clases, válida ${oferta.validezMeses} meses`} className="mt-6 w-full max-w-sm mx-auto lg:mx-0 rounded-3xl shadow-[0_0_48px_#1e90ff33]" />
      </div>

      <form className="glass rounded-3xl p-5 sm:p-7 space-y-4" onSubmit={comprar}>
        {pagoCancelado && (
          <p className="aviso text-sm" role="status">Has cancelado el pago y la tarjeta no se ha comprado. Puedes intentarlo de nuevo cuando quieras.</p>
        )}
        <h2 className="font-bold text-2xl">Tus datos</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <Campo id="compradorNombre" etiqueta="Nombre" autoComplete="given-name" maxLength={60} value={datos.compradorNombre} onChange={set('compradorNombre')} />
          <Campo id="compradorApellidos" etiqueta="Apellidos" autoComplete="family-name" maxLength={80} value={datos.compradorApellidos} onChange={set('compradorApellidos')} />
        </div>
        <Campo id="emailComprador" etiqueta="Correo electrónico" type="email" autoComplete="email" maxLength={150} value={datos.emailComprador} onChange={set('emailComprador')} />
        <Campo id="telComprador" etiqueta="Teléfono" autoComplete="tel" {...TELEFONO} value={datos.telComprador} onChange={set('telComprador')} />

        <fieldset className="pt-3">
          <legend className="font-bold text-2xl">¿Para quién es?</legend>
          <div className="grid grid-cols-2 gap-2 mt-3">
            {[
              ['mi', 'Para mí'],
              ['otra', 'Para otra persona'],
            ].map(([valor, texto]) => (
              <label key={valor} className={`opcion text-center cursor-pointer py-3 ${datos.para === valor ? 'activa' : ''}`}>
                <input type="radio" name="para" value={valor} required checked={datos.para === valor} onChange={set('para')} className="sr-only" />
                {texto}
              </label>
            ))}
          </div>
        </fieldset>

        {datos.para === 'mi' && <p className="text-sm text-[#adc8dd]">La tarjeta irá a tu nombre, con los datos que has puesto arriba.</p>}

        {datos.para === 'otra' && (
          <>
            <div className="grid sm:grid-cols-2 gap-4">
              <Campo id="nombre" etiqueta="Nombre" maxLength={60} value={datos.nombre} onChange={set('nombre')} />
              <Campo id="apellidos" etiqueta="Apellidos" maxLength={80} value={datos.apellidos} onChange={set('apellidos')} />
            </div>
            <Campo id="telefono" etiqueta="Teléfono" {...TELEFONO} value={datos.telefono} onChange={set('telefono')} />
            <Campo id="email" etiqueta="Correo electrónico" type="email" maxLength={150} value={datos.email} onChange={set('email')} />
            <div>
              <label htmlFor="dedicatoria" className="block text-sm font-semibold mb-1.5">
                Dedicatoria <span className="font-normal text-[#8fa4ba]">(opcional)</span>
              </label>
              <textarea id="dedicatoria" className="campo" rows={3} maxLength={300} value={datos.dedicatoria} onChange={set('dedicatoria')} placeholder="¡Feliz Navidad!" />
            </div>
          </>
        )}

        {/* Campo trampa anti-spam: las personas no lo ven; si llega relleno, el servidor lo descarta. */}
        <div className="trampa" aria-hidden="true">
          <label htmlFor="website-regalo">Web</label>
          <input id="website-regalo" tabIndex={-1} autoComplete="off" value={datos.website} onChange={set('website')} />
        </div>

        <div className="rounded-xl border border-[#2a5f8f] banner p-4 flex justify-between gap-3 font-bold text-lg">
          <span>{oferta.clases} clases</span>
          <span>{euros(oferta.precio)}</span>
        </div>

        {error && (
          <p ref={errorRef} className="aviso-error text-sm" role="alert" tabIndex={-1}>{error}</p>
        )}

        <button type="submit" className="boton w-full py-3.5 text-base flex items-center justify-center gap-2" disabled={enviando} aria-busy={enviando}>
          {enviando && <span className="spinner pequeno" aria-hidden="true" />}
          {enviando ? 'Preparando el pago…' : 'Comprar y pagar'}
        </button>
        <p className="text-xs text-[#8fa4ba] leading-relaxed">
          Pago seguro con Stripe. Al confirmarse, te enviaremos la tarjeta por email para que la imprimas o la reenvíes. Las clases se reservan
          contactando con el centro.
        </p>
      </form>
    </div>
  );
}

// Vuelta de Stripe tras comprar (?regalo=ok&tarjeta=…&session_id=…). El pago puede tardar unos segundos en confirmarse.
export function RegaloConfirmacion({ tarjetaId, sessionId }) {
  const [estado, setEstado] = useState({ fase: 'cargando' });

  useEffect(() => {
    let activo = true;
    let temporizador;
    async function consultar(intento) {
      try {
        const r = await api.estadoRegalo(tarjetaId, sessionId);
        if (!activo) return;
        if (r.estado === 'Pendiente de pago' && intento < 10) {
          temporizador = setTimeout(() => consultar(intento + 1), 3000);
        } else {
          setEstado({ fase: r.estado === 'Pagada' ? 'pagada' : 'pendiente', tarjeta: r.tarjeta });
        }
      } catch (e) {
        if (activo) setEstado({ fase: 'error', mensaje: e.message });
      }
    }
    consultar(1);
    return () => {
      activo = false;
      clearTimeout(temporizador);
    };
  }, [tarjetaId, sessionId]);

  const t = estado.tarjeta;
  return (
    <section className="glass rounded-2xl max-w-xl mx-auto p-6 sm:p-9" aria-live="polite">
      {estado.fase === 'cargando' && (
        <div className="text-center py-8">
          <span className="spinner" aria-hidden="true" />
          <h1 className="font-bold text-2xl mt-5">Confirmando tu pago…</h1>
        </div>
      )}
      {estado.fase === 'pagada' && (
        <>
          <p className="eyebrow text-[#00e0c6] text-xs">PAGO CONFIRMADO</p>
          <h1 className="font-bold text-2xl sm:text-3xl mt-2">¡Tarjeta regalo comprada!</h1>
          <p className="text-[#c7d6e5] mt-3">
            Tarjeta de <strong>{t.clases} clases</strong> para <strong>{t.nombre} {t.apellidos}</strong>, válida hasta el <strong>{t.validoHasta}</strong>.
          </p>
          <p className="text-[#c7d6e5] mt-3">Te la hemos enviado por email para que la imprimas o la reenvíes. Referencia: {t.id}.</p>
          <a href="#/" className="boton inline-block mt-7 px-5 py-3">Volver al inicio</a>
        </>
      )}
      {estado.fase === 'pendiente' && (
        <>
          <h1 className="font-bold text-2xl">Tu pago se está procesando</h1>
          <p className="text-[#c7d6e5] mt-3">En cuanto Stripe lo confirme te enviaremos la tarjeta por email. No hace falta que hagas nada más.</p>
        </>
      )}
      {estado.fase === 'error' && (
        <>
          <h1 className="font-bold text-2xl">No hemos podido comprobar tu compra</h1>
          <p className="aviso-error mt-4">{estado.mensaje}</p>
          <p className="text-[#c7d6e5] mt-4 text-sm">Si has pagado, recibirás la tarjeta por email cuando se confirme. Referencia: {tarjetaId}</p>
        </>
      )}
    </section>
  );
}
