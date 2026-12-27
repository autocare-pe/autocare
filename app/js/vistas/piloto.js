// AUTOCARE · Piloto automático: lo que la app hace sola, cómo se conecta y qué le llega a cada uno
//
// La app y el piloto (SERVIDOR/Piloto.gs) se hablan por dos caminos que ya existen, sin publicar el servidor de nuevo:
//   · lo que ustedes eligen aquí (prendido, horas, textos, «mándame mi día») se guarda en ajustes › piloto;
//   · lo que el piloto hizo (última revisión, mensajes de hoy) lo deja el servidor junto a las tareas automáticas,
//     y la app lo lee con «integraciones».
// Un aviso, una acción, un botón: el recordatorio llega cuando se puede actuar (Fogg, Tiny Habits) y cada cosa
// tiene un dueño (Wickman, Traction). Lo que no se puede automatizar gratis (mandar WhatsApp sin tocar) se dice claro.
import { html, useState, useEffect } from "../../vendor/preact-htm.js";
import * as D from "../datos.js";
import * as N from "../negocio.js";
import { api } from "../api.js";
import { ir, usarTitulo } from "../app.js";
import { Boton, BotonAccion, Hoja, Area, Selector, Interruptor, Fila, Bloque, AvisoLinea, Icono, aviso, Esperando } from "../ui.js";
import { telBonito, telNorm, hace, hoy, nuevoId, primerNombre, clases, plural } from "../util.js";

export const WHATSAPP_NEGOCIO = "918091293";

// Lo que manda el piloto. Mismas claves y horas que Piloto.gs (si cambias una aquí, cámbiala allá).
export const AVISOS = [
  { k: "dia", n: "Tu día", h: 7, para: "Cada uno", i: "sun", d: "Citas y ruta, reservas por confirmar, cobros, compras y publicaciones: solo lo de sus áreas." },
  { k: "tareas", n: "Cada tarea, a su hora", para: "Su dueño", i: "list-checks", sinHora: true, d: "Con ✅ Hecho y 📅 Mañana. Si no tiene hora, a las 9." },
  { k: "atrasadas", n: "Lo que quedó pendiente", h: 9, para: "Su dueño", i: "hourglass", d: "Hasta 3 tareas atrasadas por persona: hacerlas o cortarlas." },
  { k: "resenas", n: "Pedir la reseña", h: 10, cliente: true, i: "star", d: "A los atendidos de ayer, con el WhatsApp ya escrito." },
  { k: "confirmar", n: "Confirmar citas", h: 17, cliente: true, i: "calendar-check", d: "Las de mañana: un toque abre el chat del cliente con la confirmación lista." },
  { k: "manana", n: "Mañana: citas, ruta y agua", h: 20, para: "Campo", i: "moon", d: "Las citas de mañana, la ruta en Google Maps y cuánta agua llevar." },
  { k: "semana", n: "Cómo nos fue", h: 8, lunes: true, para: "Cada uno", i: "chart-column", d: "Servicios, lo que nos quedó, lo que más dejó cada producto y las tareas de la semana. También guarda el respaldo." },
  { k: "volver", n: "Les toca volver", h: 9, lunes: true, cliente: true, i: "repeat", d: "Clientes que ya pasaron su fecha de lavado, con el WhatsApp ya escrito." }
];
const OTROS = { respuesta: { n: "Respuesta a un botón", i: "send" }, prueba: { n: "Tu día (lo pediste)", i: "send" }, bienvenida: { n: "Piloto encendido", i: "bot" } };
export const TEXTOS = {
  resena: { n: "Pedir la reseña", campos: ["nombre", "negocio", "link"],
    base: "Hola {nombre} 👋 Gracias por confiar en {negocio}. ¿Nos ayudas con tu reseña en Google? Te toma un minuto y nos ayuda muchísimo: {link}" },
  confirmar: { n: "Confirmar la cita de mañana", campos: ["nombre", "negocio", "servicio", "dia", "hora", "direccion"],
    base: "Hola {nombre} 👋 Te escribe {negocio}. Te confirmo tu {servicio} mañana {dia} a las {hora}{direccion}. ¿Seguimos en pie? 🚗" },
  volver: { n: "Le toca volver", campos: ["nombre", "negocio", "zona"],
    base: "Hola {nombre} 👋 Te escribe {negocio}. ¿Cómo está tu auto? Ya le toca su lavado{zona}. ¿Te separo una hora? 🚗" }
};
const CAMPOS = { nombre: "su nombre", negocio: "AUTOCARE", servicio: "el servicio", dia: "el día", hora: "la hora", direccion: "« en» + la dirección", link: "el enlace de Google", zona: "«: esta semana pasamos por…»" };
const EJEMPLO = { nombre: "María", negocio: "AUTOCARE", servicio: "lavado Completo", dia: "miércoles", hora: "10:00", direccion: " en Calle Los Arces 123, Cayma",
  link: "g.page/r/autocare/review", zona: ": esta semana pasamos por Cayma el martes y el viernes" };

export const cfgPiloto = () => Object.assign({ activo: true, avisos: {}, horas: {}, textos: {} }, D.ajuste("piloto", {}) || {});
function guardarCfg(cambios) { D.fijarAjuste("piloto", Object.assign({}, D.ajuste("piloto", {}) || {}, cambios)); }
export const textoDe = (cfg, k) => String((cfg.textos || {})[k] || "").trim() || TEXTOS[k].base;
export const llenar = (t, v) => String(t).replace(/\{(\w+)\}/g, (m, k) => (v[k] !== undefined ? v[k] : m));
const horaDe = (cfg, a) => { const h = Number((cfg.horas || {})[a.k]); return h >= 5 && h <= 23 ? h : a.h; };
const horaTexto = (cfg, a) => (a.sinHora ? "A su hora" : (a.lunes ? "Lun " : "") + horaDe(cfg, a) + ":00");
const prendido = (cfg, a) => cfg.activo !== false && (cfg.avisos || {})[a.k] !== false;
const nombreTipo = t => ((AVISOS.find(a => a.k === t) || OTROS[t] || {}).n) || "Aviso";
const iconoTipo = t => ((AVISOS.find(a => a.k === t) || OTROS[t] || {}).i) || "send";

// Lo que dejó el piloto en el servidor (lo escribe Piloto.gs v2 cada vez que revisa)
export const pilotoDe = info => (info && info.tareas && info.tareas.opciones && info.tareas.opciones.piloto) || null;
export function estadoPiloto(p, cfg, revisado) {
  if (!revisado) return { c: "", n: "Revisando…", d: "" };
  if (!p) return { c: "gris", n: "Falta encenderlo", d: "Es un solo paso en la Mac (abajo te digo cuál). Después corre solo, todos los días." };
  if (p.on === false) return { c: "ambar", n: "Apagado en Google", d: "Alguien ejecutó «apagarPiloto». Para prenderlo, ejecuta «instalarPiloto» en Apps Script." };
  if (Date.now() - Number(p.ult || 0) > 50 * 60000) return { c: "rojo", n: "Parece detenido", d: "Su última revisión fue " + hace(p.ult) + ". Ejecuta «instalarPiloto» otra vez en Apps Script." };
  if (cfg.activo === false) return { c: "ambar", n: "En pausa", d: "Lo pausaste aquí: no manda avisos hasta que lo vuelvas a prender. Los botones de Telegram siguen funcionando." };
  return { c: "verde", n: "Encendido", d: "Revisó todo " + hace(p.ult) + ". Corre solo en Google, aunque nadie abra la app." };
}

export default function Piloto() {
  D.useDatos();
  usarTitulo("Piloto automático");
  const admin = D.esAdmin(), puede = D.puedeAjuste("piloto"), cfg = cfgPiloto();
  const [info, setInfo] = useState(null), [err, setErr] = useState(""), [mem, setMem] = useState(null);
  const [ver, setVer] = useState(null), [texto, setTexto] = useState(null), [pedido, setPedido] = useState(null);
  const traer = () => api("integraciones").then(r => { setInfo(r); setErr(""); const p = pilotoDe(r); if (p) setMem(p); return r; })
    .catch(e => { setErr(e.message); return null; });
  useEffect(() => {
    if (!admin) return;
    traer();
    const t = setInterval(traer, 60000);
    return () => clearInterval(t);
  }, []);
  // «Mándame mi día»: el piloto revisa los pedidos cada minuto; aquí se espera su respuesta
  useEffect(() => {
    if (!pedido) return;
    let n = 0;
    const t = setInterval(async () => {
      n++;
      const p = pilotoDe(await traer());
      if (p && p.pedido === pedido) { clearInterval(t); setPedido(null); aviso("Listo: revisa tu Telegram.", { icono: "send" }); }
      else if (n >= 15) { clearInterval(t); setPedido(null); aviso("El piloto no respondió todavía. Revisa que esté encendido.", { error: true }); }
    }, 10000);
    return () => clearInterval(t);
  }, [pedido]);

  const p = pilotoDe(info) || mem, tg = (info && info.telegram) || null, ta = (info && info.tareas) || null;
  const est = admin ? estadoPiloto(p, cfg, !!info || !!err) : { c: "", n: "Lo ve un administrador", d: "Aquí ves qué te llega y cuándo." };
  const env = p && p.hoy === hoy() ? (p.env || {}) : {}, totalHoy = Object.keys(env).reduce((a, k) => a + (Number(env[k]) || 0), 0);
  const viejos = !!(ta && (ta.noche || ta.semanal));
  const pedirDia = () => {
    const id = nuevoId();
    guardarCfg({ pedido: { id, u: (D.yo() || {}).id, que: "dia", en: Date.now() } });
    setPedido(id);
    aviso("Pedido: te llega a tu Telegram en menos de un minuto.", { icono: "send" });
  };
  const apagarViejos = async () => {
    const r = await api("tareasGuardar", { noche: false, semanal: false, frecuente: !!ta.frecuente, redes: !!ta.redes });
    setInfo(r); aviso("Listo: ya no llegan repetidos.");
  };

  return html`<header class="pagina-cab"><div><h1>Piloto automático</h1>
      <p>Lo que la app hace sola: les avisa por Telegram lo que toca y les deja el WhatsApp del cliente listo para enviar.</p></div></header>
    ${err && html`<div style="margin-bottom:14px"><${AvisoLinea} c="rojo" icono="wifi-off">${err}<//></div>`}
    <section class=${clases("piloto-estado", est.c)} aria-live="polite">
      <span class="piloto-luz"></span>
      <div class="cuerpo"><b>${est.c ? est.n : html`<${Esperando}>${est.n}<//>`}</b>${est.d && html`<p>${est.d}</p>`}
        ${p && est.c !== "gris" && html`<p class="nota">${totalHoy ? "Hoy mandó " + plural(totalHoy, "mensaje") + "." : "Hoy todavía no le tocó mandar nada."}${p.err ? " Último problema: " + p.err : ""}</p>`}</div>
      ${puede && p && p.on !== false && html`<${Interruptor} etiqueta=${cfg.activo !== false ? "Avisos prendidos" : "Avisos en pausa"} valor=${cfg.activo !== false}
        cambiar=${v => { guardarCfg({ activo: v }); aviso(v ? "Piloto prendido." : "Piloto en pausa: no manda avisos."); }} />`}
    </section>
    ${est.c === "verde" && tg && tg.mio && html`<div class="btns piloto-prueba">
      <${Boton} tipo="primario" icono="send" cargando=${!!pedido} onClick=${pedirDia}>Mándame mi día ahora<//>
      <span class="nota piloto-espera">${pedido ? html`<span class="cg-punto cg-pulso" aria-hidden="true"></span>Esperando al piloto… (revisa cada minuto)` : "Para ver cómo llega a tu Telegram."}</span></div>`}
    ${viejos && html`<div style="margin-top:14px"><${AvisoLinea} c="ambar" icono="bell" accion=${html`<${BotonAccion} chico accion=${apagarViejos}>Apagarlos<//>`}>
      Siguen prendidos los avisos viejos de la noche y del lunes: llegarían repetidos. El piloto ya los manda, más completos.<//></div>`}
    <${Pasos} p=${p} tg=${tg} est=${est} admin=${admin} />
    <${ComoSeConecta} />
    <${QueLlega} cfg=${cfg} puede=${puede} abrir=${setVer} />
    <${Textos} cfg=${cfg} puede=${puede} abrir=${setTexto} />
    <${Anotar} tg=${tg} />
    <${Ultimos} p=${p} />
    ${ver && html`<${EditarAviso} a=${ver} cfg=${cfg} cerrar=${() => setVer(null)} />`}
    ${texto && html`<${EditarTexto} k=${texto} cfg=${cfg} cerrar=${() => setTexto(null)} />`}`;
}

// ---------------------------------------------------------------- para que funcione (4 cosas, cada una con su dueño)
function Pasos({ p, tg, est, admin }) {
  const equipo = D.equipo().filter(u => u.activo !== false), conTg = (tg && tg.personas) || [];
  const conectado = u => conTg.some(n => primerNombre({ nombre: n }).toLowerCase() === primerNombre(u).toLowerCase());
  const neg = N.negocio(), telOk = telNorm(neg.tel) === WHATSAPP_NEGOCIO;
  const encendido = !!p && p.on !== false && Date.now() - Number(p.ult || 0) < 50 * 60000;
  const viejo = encendido && Number(p.v || 1) < 2;
  const pasos = [
    { ok: !!(tg && tg.conectado), t: "El bot de Telegram", s: tg && tg.conectado ? "Listo: @" + tg.bot : "Se crea una sola vez en @BotFather y se pega en Configuración › Avisos y redes.",
      b: !(tg && tg.conectado) && admin ? { n: "Crear el bot", r: "config/integraciones" } : null },
    { ok: equipo.length > 0 && equipo.every(conectado), t: "El Telegram de cada uno",
      s: equipo.length ? equipo.map(u => primerNombre(u) + (conectado(u) ? " ✓" : ": falta")).join(" · ") : "Cada uno lo conecta desde su celular.",
      b: tg && tg.conectado && !tg.mio ? { n: "Conectar el mío", r: "config/integraciones" } : null },
    { ok: encendido && !viejo, t: "El piloto, encendido en Google", s: encendido ? (viejo ? "Hay una versión nueva: pega el Piloto.gs nuevo (abajo)." : "Corre solo cada minuto.") : "Lo hace Sebastián una sola vez en la Mac (abajo)." },
    { ok: telOk, t: "WhatsApp del negocio: " + telBonito(WHATSAPP_NEGOCIO),
      s: telOk ? "En la web y en los mensajes. Lo tiene " + N.nombreWhatsapp() + " en su celular." : "Se pone solo cuando un administrador abre la app nueva.",
      b: !telOk && D.puedeAjuste("negocio") ? { n: "Revisar", r: "config/negocio" } : null }
  ];
  const listos = pasos.filter(x => x.ok).length;
  return html`<${Bloque} titulo="Para que funcione" sub=${listos === pasos.length ? "Todo listo ✓" : listos + " de " + pasos.length + " listos"} clase="piloto-bloque">
    <div class="grupo">${pasos.map(x => html`<${Fila} icono=${x.ok ? "circle-check" : "circle"} colorIcono=${x.ok ? "verde" : null} titulo=${x.t} sub=${x.s} multi
      der=${x.b && html`<${Boton} chico onClick=${() => ir(x.b.r)}>${x.b.n}<//>`} />`)}</div>
    ${admin && (!encendido || viejo) && est.c !== "" && html`<div class="panel piloto-instalar">
      <h3>${viejo ? "Poner la versión nueva (2 minutos)" : "Encender el piloto (5 minutos, una sola vez)"}</h3>
      <ol>
        <li>En la Mac abre la hoja de AUTOCARE › <b>Extensiones › Apps Script</b>.</li>
        <li>${viejo ? html`Abre el archivo <b>Piloto</b>, borra todo` : html`Toca <b>＋ › Secuencia de comandos</b> y llámala <b>Piloto</b> (si ya existe, ábrela y borra todo)`}. Pega el archivo <b>SERVIDOR/Piloto.gs</b> entero y guarda (⌘S).</li>
        ${viejo ? html`<li>Listo: no hace falta ejecutar nada. En un minuto esta pantalla se pone en verde.</li>`
          : html`<li>Arriba elige <b>instalarPiloto</b> y toca <b>▶ Ejecutar</b>. Acepta los permisos. Les llega «Piloto automático encendido» a su Telegram.</li>`}
      </ol>
      <p class="nota">No hace falta «Implementar» ni cambiar nada más: el piloto usa el bot y los datos que ya tienen.</p>
    </div>`}<//>`;
}

// ---------------------------------------------------------------- cómo se conecta todo
function ComoSeConecta() {
  const quien = N.nombreWhatsapp();
  const pasos = [
    { i: "globe", t: "La web y el WhatsApp " + telBonito(WHATSAPP_NEGOCIO), d: "El cliente reserva en la web o les escribe." },
    { i: "database", t: "La app y la hoja de Google", d: "Ahí queda todo: citas, clientes, órdenes y tareas." },
    { i: "bot", t: "El piloto, en Google (gratis)", d: "Cada 15 minutos revisa qué toca. No necesita que nadie abra la app." },
    { i: "send", t: "El Telegram de cada uno", d: "Le llega solo lo suyo, con botones: ✅ Hecho · 📅 Mañana · ✅ Ya le confirmé." },
    { i: "message-circle", t: "El WhatsApp del cliente", d: "Tocas «💬 WhatsApp» y se abre su chat con el mensaje ya escrito: solo das Enviar. Sale del celular de " + quien + "." }
  ];
  return html`<${Bloque} titulo="Cómo se conecta todo" clase="piloto-bloque">
    <div class="panel"><ol class="piloto-flujo">${pasos.map(x => html`<li><span class="ico"><${Icono} n=${x.i} /></span><div><b>${x.t}</b><p>${x.d}</p></div></li>`)}</ol>
      <p class="nota piloto-vuelta"><${Icono} n="rotate-ccw" /> Lo que tocas en Telegram vuelve solo a la app: la tarea queda hecha y la cita, confirmada.</p>
      <p class="nota">Que WhatsApp se mande solo, sin tocar, es de pago (WhatsApp Business API). Lo vemos cuando lleguen a 40 servicios al mes.</p></div><//>`;
}

// ---------------------------------------------------------------- qué le llega a cada uno
function QueLlega({ cfg, puede, abrir }) {
  const quien = N.nombreWhatsapp();
  return html`<${Bloque} titulo="Qué le llega a cada uno" sub=${puede ? "Toca uno para cambiar la hora o apagarlo." : ""} clase="piloto-bloque">
    <div class="grupo">${AVISOS.map(a => {
      const on = prendido(cfg, a);
      return html`<${Fila} icono=${a.i} colorIcono=${on ? "oro" : null} titulo=${a.n} multi sub=${a.d + " Para: " + (a.cliente ? quien + " (tiene el WhatsApp)" : a.para.toLowerCase()) + "."}
        der=${html`<span class=${clases("piloto-hora", !on && "apagada")}>${on ? horaTexto(cfg, a) : "Apagado"}</span>`}
        onClick=${puede ? () => abrir(a) : null} flecha=${puede} />`;
    })}</div><//>`;
}
function EditarAviso({ a, cfg, cerrar }) {
  const [on, setOn] = useState((cfg.avisos || {})[a.k] !== false), [h, setH] = useState(String(horaDe(cfg, a)));
  const horas = Array.from({ length: 17 }, (_, i) => i + 6).map(x => ({ v: String(x), n: x + ":00" + (x === a.h ? " (la de siempre)" : "") }));
  const guardar = () => {
    guardarCfg({ avisos: Object.assign({}, cfg.avisos, { [a.k]: on }), horas: Object.assign({}, cfg.horas, a.sinHora ? {} : { [a.k]: Number(h) }) });
    aviso("Guardado. El piloto lo toma en su próxima revisión."); cerrar();
  };
  return html`<${Hoja} titulo=${a.n} sub=${a.lunes ? "Cada lunes" : "Todos los días"} cerrar=${cerrar} pie=${html`<${Boton} tipo="primario" onClick=${guardar}>Guardar<//>`}>
    <p class="tenue" style="margin-bottom:16px">${a.d}</p>
    <div class="form">
      <${Interruptor} etiqueta="Que llegue" valor=${on} cambiar=${setOn} />
      ${!a.sinHora && on && html`<${Selector} etiqueta="¿A qué hora?" valor=${h} cambiar=${setH} opciones=${horas} />`}
      ${a.sinHora && html`<p class="nota">Cada tarea llega a la hora que tiene en la app (la que no tiene hora, a las 9).</p>`}
    </div><//>`;
}

// ---------------------------------------------------------------- los mensajes para clientes
function Textos({ cfg, puede, abrir }) {
  const quien = N.nombreWhatsapp(), equipo = D.equipo().filter(u => u.activo !== false);
  const cambiarQuien = v => { D.fijarAjuste("negocio", Object.assign({}, N.negocio(), { waUsuario: v })); aviso("Guardado: los mensajes para clientes le llegan a " + primerNombre({ nombre: D.nombreUsuario(v) }) + "."); };
  return html`<${Bloque} titulo="Mensajes para los clientes" sub="Así salen por WhatsApp. Nombre, servicio y hora se ponen solos." clase="piloto-bloque">
    <div class="panel piloto-quien">
      <p>Le llegan a <b>${quien}</b>: al tocar «💬 WhatsApp», el mensaje sale del celular que tiene el WhatsApp del negocio (${telBonito(WHATSAPP_NEGOCIO)}).</p>
      ${D.somosVarios() && D.puedeAjuste("negocio") && html`<${Selector} etiqueta="¿Quién tiene ese WhatsApp en su celular?" valor=${N.idWhatsapp()} cambiar=${cambiarQuien}
        opciones=${equipo.map(u => ({ v: u.id, n: u.nombre }))} />`}
    </div>
    <div class="piloto-textos">${Object.keys(TEXTOS).map(k => html`<div class="panel">
      <h3>${TEXTOS[k].n}</h3>
      <div class="burbuja-wa">${llenar(textoDe(cfg, k), EJEMPLO)}</div>
      ${puede && html`<div class="btns" style="margin-top:12px"><${Boton} chico icono="pencil" onClick=${() => abrir(k)}>Cambiar el texto<//>${(cfg.textos || {})[k] && html`<span class="nota">Texto de ustedes</span>`}</div>`}
    </div>`)}</div><//>`;
}
function EditarTexto({ k, cfg, cerrar }) {
  const T = TEXTOS[k], [t, setT] = useState(textoDe(cfg, k));
  const falta = k === "resena" && !/\{link\}/.test(t);
  const guardar = () => {
    const limpio = String(t || "").trim(), propio = limpio && limpio !== T.base ? limpio : "";
    guardarCfg({ textos: Object.assign({}, cfg.textos, { [k]: propio }) });
    aviso("Guardado. Así saldrán desde hoy."); cerrar();
  };
  return html`<${Hoja} titulo=${T.n} sub="Mensaje de WhatsApp" cerrar=${cerrar} pie=${html`<${Boton} tipo="primario" onClick=${guardar} disabled=${!String(t || "").trim()}>Guardar<//>`}>
    <div class="form">
      <${Area} etiqueta="El mensaje" valor=${t} cambiar=${setT} filas=${5} />
      <div class="campo"><span class="etq">Toca para poner un dato que se llena solo</span>
        <div class="chips" style="margin-top:6px">${T.campos.map(c => html`<button type="button" class="chip" title=${CAMPOS[c]} onClick=${() => setT((t || "").replace(/\s*$/, "") + (c === "direccion" || c === "zona" ? "" : " ") + "{" + c + "}")}>{${c}}</button>`)}</div></div>
      ${falta && html`<${AvisoLinea} c="ambar" icono="link">Sin {link} el cliente no tiene dónde dejar la reseña: lo pondré al final.<//>`}
      <div class="campo"><span class="etq">Así le llega a María</span><div class="burbuja-wa" style="margin-top:6px">${llenar(t || "", EJEMPLO)}${falta ? " " + EJEMPLO.link : ""}</div></div>
      ${t !== T.base && html`<${Boton} tipo="fantasma" icono="rotate-ccw" onClick=${() => setT(T.base)}>Volver al texto original<//>`}
    </div><//>`;
}

// ---------------------------------------------------------------- anotar sin abrir la app
function Anotar({ tg }) {
  return html`<${Bloque} titulo="Anotar algo sin abrir la app" clase="piloto-bloque">
    <div class="panel"><p>Escríbele al bot${tg && tg.bot ? html` (<b>@${tg.bot}</b>)` : ""} o díctaselo a Siri:</p>
      <ul class="piloto-ejemplos"><li>«comprar shampoo mañana»</li><li>«llamar a Juan el jueves a las 4»</li><li>«pasado mañana revisar la batería»</li></ul>
      <p class="nota">Queda como tarea tuya en la app y te la recuerda a esa hora (sin hora, a las 9). También: <b>/hoy</b> tu día · <b>/semana</b> los números.</p>
      <p class="nota">Con Siri: «Oye Siri, envía un mensaje de Telegram a» y el nombre del bot; después dictas la tarea.</p></div><//>`;
}

// ---------------------------------------------------------------- lo último que mandó
function Ultimos({ p }) {
  const l = ((p && p.ultimos) || []).slice(0, 8);
  return html`<${Bloque} titulo="Lo último que mandó" clase="piloto-bloque">
    ${l.length ? html`<div class="grupo">${l.map(x => html`<${Fila} icono=${iconoTipo(x.t)} titulo=${nombreTipo(x.t)} sub=${(x.a ? "A " + x.a + " · " : "") + hace(x.en)} />`)}</div>`
      : html`<p class="nota" style="margin:0 4px">${p ? "Todavía no ha mandado nada." : "Cuando esté encendido, aquí ves cada mensaje que manda."}</p>`}<//>`;
}
