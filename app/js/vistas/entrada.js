// AUTOCARE · conectar el servidor, crear el administrador, entrar y recuperar la clave
import { html, useState, useEffect, useRef } from "../../vendor/preact-htm.js";
import * as D from "../datos.js";
import { api, urlServidor, fijarServidor, urlValida, aparato, equipoConocido } from "../api.js";
import { Logo, Boton, Entrada as Campo, Interruptor, AvisoLinea, Capas, useFicha, b } from "../ui.js";

export default function Entrada({ listo }) {
  const [paso, setPaso] = useState(urlServidor() ? "revisando" : "servidor");
  const [info, setInfo] = useState(null), [error, setError] = useState(""), [dos, setDos] = useState(null);   // dos: lo que falta para el segundo paso
  const revisar = async () => {
    setError(""); setPaso("revisando");
    try { const j = await api("estado", {}, { sinSesion: true, espera: 25000 }); setInfo(j); setPaso(j.configurado ? "entrar" : "crear"); }
    catch (e) { setError(e.message); setPaso("servidor"); }
  };
  useEffect(() => { if (paso === "revisando") revisar(); }, []);
  const P = { servidor: Servidor, revisando: Revisando, crear: Crear, entrar: Entrar, codigo: Codigo, recuperar: Recuperar }[paso];
  return html`<div class="entrada-pantalla"><div class="entrada-caja">
    <div class="entrada-marca"><img class="solo-oscuro" src="../assets/logo-vertical-claro.svg" alt="AUTOCARE" /><img class="solo-claro" src="../assets/logo-vertical.svg" alt="AUTOCARE" /></div>
    ${error && html`<${AvisoLinea} c="rojo" icono="circle-alert">${error}<//>`}
    <${P} revisar=${revisar} ir=${setPaso} listo=${listo} setError=${setError} dos=${dos} setDos=${setDos} />
  </div><${Capas} /></div>`;
}
function Revisando() { return html`<div class="conectando cg-tarde" role="status"><span class="cg-anillo" aria-hidden="true"></span><p class="tenue">Conectando con tu servidor…</p></div>`; }

function Servidor({ revisar }) {
  const [u, setU] = useState(urlServidor());
  const ok = urlValida(u);
  return html`<h1>Conecta tu servidor</h1>
    <p>Pega la dirección de tu servidor de Google. Termina en <b>/exec</b> y la ves en Apps Script → Implementar → Gestionar implementaciones.</p>
    <${Campo} etiqueta="Dirección del servidor" valor=${u} cambiar=${setU} placeholder="https://script.google.com/macros/s/…/exec" autocapitalize="off" spellcheck="false" />
    <${Boton} tipo="primario" grande bloque disabled=${!ok} onClick=${() => { fijarServidor(u); revisar(); }}>Conectar<//>
    <p class="nota">Si tu web ya tiene la dirección en config.js, no necesitas pegarla aquí.</p>`;
}

function Crear({ listo, setError }) {
  const [f, set] = useFicha({ codigo: "", nombre: "", usuario: "", clave: "", clave2: "" });
  const [c, setC] = useState(false);
  const enviar = async e => {
    e.preventDefault(); setError("");
    if (f.clave !== f.clave2) return setError("Las dos claves no coinciden.");
    setC(true);
    try { const r = await api("configurar", { codigo: f.codigo, nombre: f.nombre, usuario: f.usuario, clave: f.clave, aparato: aparato() }, { sinSesion: true }); await D.alEntrar(r, true); listo(); }
    catch (err) { setError(err.message); } finally { setC(false); }
  };
  return html`<h1>Crea tu usuario de administrador</h1>
    <p>Es la primera vez. Necesitas el código de instalación: lo ves en el registro de Apps Script cuando ejecutas «instalar».</p>
    <form class="form" onSubmit=${enviar}>
      <${Campo} etiqueta="Código de instalación" ...${b(f, set, "codigo")} placeholder="ABC-123" autocapitalize="characters" />
      <${Campo} etiqueta="Tu nombre" ...${b(f, set, "nombre")} placeholder="Sebastián" />
      <${Campo} etiqueta="Usuario para entrar" ...${b(f, set, "usuario")} autocapitalize="off" ayuda="Sin espacios. Ejemplo: sebastian" />
      <${Campo} etiqueta="Clave" tipo="password" ...${b(f, set, "clave")} autocomplete="new-password" ayuda="Mínimo 8 caracteres. Tres o cuatro palabras que solo tú juntarías son más seguras y fáciles de recordar." />
      <${Campo} etiqueta="Repite la clave" tipo="password" ...${b(f, set, "clave2")} autocomplete="new-password" />
      <${Boton} enviar tipo="primario" grande bloque cargando=${c}>Crear y entrar<//>
    </form>`;
}

function Entrar({ listo, ir, setError, setDos }) {
  const [f, set] = useFicha({ usuario: "", clave: "", recordar: true });
  const [c, setC] = useState(false);
  const enviar = async e => {
    e.preventDefault(); setError(""); setC(true);
    try {
      const r = await api("entrar", { usuario: f.usuario, clave: f.clave, recordar: f.recordar, aparato: aparato(), equipo: equipoConocido(), paso2: true }, { sinSesion: true });
      if (r.paso2) { setDos({ ticket: r.ticket, por: r.por, minutos: r.minutos, recordar: f.recordar, correos: 0 }); return ir("codigo"); }      // equipo nuevo: falta el código
      await D.alEntrar(r, f.recordar); listo();
    } catch (err) { setError(err.message); } finally { setC(false); }
  };
  return html`<h1>Entra a tu negocio</h1>
    <form class="form" onSubmit=${enviar}>
      <${Campo} etiqueta="Usuario" ...${b(f, set, "usuario")} autocapitalize="off" autocomplete="username" />
      <${Campo} etiqueta="Clave" tipo="password" ...${b(f, set, "clave")} autocomplete="current-password" />
      <${Interruptor} etiqueta="Recordar este equipo" ayuda="No te pedirá la clave por 90 días." ...${b(f, set, "recordar")} />
      <${Boton} enviar tipo="primario" grande bloque cargando=${c}>Entrar<//>
    </form>
    <div class="btns" style="justify-content:space-between">
      <button class="enlace" onClick=${() => ir("recuperar")}>Olvidé mi clave</button>
      <button class="enlace" onClick=${() => ir("servidor")}>Cambiar servidor</button>
    </div>`;
}

// El segundo paso. Solo sale la primera vez en cada equipo; de ahí en adelante basta la clave.
const LLEGO = {
  telegram: ["Te lo mandé por Telegram", "Busca el mensaje de FRIDAY y escribe aquí los 6 números."],
  dueno: ["Se lo mandé a quien administra la app", "Le llegó a su Telegram con tu nombre. Pídeselo y escríbelo aquí."],
  correo: ["Lo mandé al correo del negocio", "Si no lo ves en un minuto, mira en Spam."]
};
function Codigo({ listo, ir, setError, dos, setDos }) {
  const [v, setV] = useState(""), [c, setC] = useState(false), [m, setM] = useState(false), caja = useRef();
  const foco = () => { const i = caja.current && caja.current.querySelector("input"); if (i) i.focus(); };
  useEffect(foco, []);
  if (!dos) { ir("entrar"); return null; }
  const enviar = async cod => {
    if (c || cod.length !== 6) return;
    setError(""); setC(true);
    try { const r = await api("entrarCodigo", { ticket: dos.ticket, codigo: cod }, { sinSesion: true }); await D.alEntrar(r, dos.recordar); listo(); }
    catch (err) { setV(""); setError(err.message); if (err.codigo === "CODIGO_VENCIDO") { setDos(null); ir("entrar"); } else setTimeout(foco, 60); }
    finally { setC(false); }
  };
  const correo = async () => {
    setError(""); setM(true);
    try { await api("codigoCorreo", { ticket: dos.ticket }, { sinSesion: true }); setDos(Object.assign({}, dos, { por: "correo", correos: dos.correos + 1 })); setV(""); foco(); }
    catch (err) { setError(err.message); if (err.codigo === "CODIGO_VENCIDO") { setDos(null); ir("entrar"); } } finally { setM(false); }
  };
  const [titulo, sub] = LLEGO[dos.por] || LLEGO.telegram;
  return html`<h1>Escribe tu código</h1>
    <p><b>${titulo}.</b> ${sub}</p>
    <form class="form" ref=${caja} onSubmit=${e => { e.preventDefault(); enviar(v); }}>
      <${Campo} etiqueta="Código de 6 números" clase="codigo-seis" valor=${v} cambiar=${x => { const n = x.replace(/\D/g, "").slice(0, 6); setV(n); if (n.length === 6) enviar(n); }} inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="000000" />
      <${Boton} enviar tipo="primario" grande bloque cargando=${c} disabled=${v.length !== 6}>Entrar<//>
    </form>
    <p class="nota">Vale ${dos.minutos || 10} minutos. Se pide solo la primera vez en cada equipo: si alguien adivina tu clave, igual no entra.</p>
    <div class="btns" style="justify-content:space-between">
      <button class="enlace" onClick=${() => { setDos(null); setError(""); ir("entrar"); }}>Volver</button>
      ${dos.correos < 2 && html`<button class="enlace" disabled=${m} onClick=${correo}>${m ? "Mandando…" : dos.por === "correo" ? "Mandarlo otra vez" : "No me llega: mandarlo al correo"}</button>`}
    </div>`;
}

function Recuperar({ listo, ir, setError }) {
  const [f, set] = useFicha({ codigo: "", clave: "", clave2: "" });
  const [c, setC] = useState(false);
  const enviar = async e => {
    e.preventDefault(); setError("");
    if (f.clave !== f.clave2) return setError("Las dos claves no coinciden.");
    setC(true);
    try { const r = await api("recuperar", { codigo: f.codigo, clave: f.clave, aparato: aparato() }, { sinSesion: true }); await D.alEntrar(r, true); listo(); }
    catch (err) { setError(err.message); } finally { setC(false); }
  };
  return html`<h1>Cambia tu clave</h1>
    <div class="paso-guia"><b>1</b><span>En tu hoja de Google abre Extensiones → Apps Script.</span></div>
    <div class="paso-guia"><b>2</b><span>Elige la función «reiniciarAcceso» y toca Ejecutar.</span></div>
    <div class="paso-guia"><b>3</b><span>Copia el código que aparece abajo, en el registro. Vale una hora.</span></div>
    <form class="form" onSubmit=${enviar}>
      <${Campo} etiqueta="Código" ...${b(f, set, "codigo")} autocapitalize="characters" />
      <${Campo} etiqueta="Clave nueva" tipo="password" ...${b(f, set, "clave")} autocomplete="new-password" />
      <${Campo} etiqueta="Repite la clave" tipo="password" ...${b(f, set, "clave2")} autocomplete="new-password" />
      <${Boton} enviar tipo="primario" grande bloque cargando=${c}>Guardar y entrar<//>
    </form>
    <button class="enlace" onClick=${() => ir("entrar")}>Volver</button>`;
}
