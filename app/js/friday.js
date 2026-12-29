// AUTOCARE · FRIDAY: la mesa de mando. Arriba, cómo va el día en cuatro datos; al medio, la conversación; abajo, tu voz o
// tu teclado. En la laptop se abre a un costado y la app sigue viva al lado: le pides algo y ves cómo cambia.
import { html, useState, useEffect, useRef } from "../vendor/preact-htm.js";
import * as D from "./datos.js";
import * as N from "./negocio.js";
import { ir, CREAR } from "./app.js";
import { Icono, Interruptor, Rodante } from "./ui.js";
import { trazar, despega } from "../../assets/movimiento.js";
import { enviarWa } from "./piezas.js";
import { hoy, soles, suma, minutos, duracion, primerNombre, esMovil, esIOS, instalada, clases } from "./util.js";
import { alOir, decir, gusto, gustos, jefe, saludoHora, ahoraMin, animoActual, METAS_MES, fechaDe } from "./friday-base.js";
import { habilidades } from "./friday-charla.js";
import { loQueToca, climaGuardado, dibujoClima, fraseClima, tiempos, queda, quitarTiempo } from "./friday-mas.js";
import { siguienteCita, enCurso } from "./friday-agente.js";
import { HILO, estado, enviar, tocar, elegir, conversar, terminarDeOir, pararTodo, limpiarHilo } from "./friday-hilo.js";
import { puedeOir, puedeHablar, hablar, callar, vocesEs, puedeNombre, activarNombre, apagarNombre } from "./friday-voz.js";
import { estadoCerebro, activarCerebro, avanceCerebro, hayNube } from "./friday-cerebro.js";
import { Orbe, avanceDia } from "./friday-cuerpo.js";
import { hechas, empezarClase } from "./friday-clases.js";
export { saludoCorto, resumenHoy } from "./friday-base.js";

// ---------------------------------------------------------------- una respuesta
const Mic = ({ t = 22 }) => html`<svg viewBox="0 0 24 24" width=${t} height=${t} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" /><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3" /></svg>`;
const Altavoz = ({ no, t = 19 }) => html`<svg viewBox="0 0 24 24" width=${t} height=${t} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z" />${no ? html`<path d="m16 9 6 6M22 9l-6 6" />` : html`<path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />`}</svg>`;
const Ventanita = ({ t = 19 }) => html`<svg viewBox="0 0 24 24" width=${t} height=${t} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h5" /><rect x="13" y="14" width="8" height="6" rx="1.5" /></svg>`;
const EST = { ok: "circle-check", falta: "circle-alert", mal: "wifi-off", espera: "hourglass" };   // «¿funciona todo?»: bien, falta algo, no contestó, espera su turno
export function Fila({ f, r }) {
  const [listo, setListo] = useState(false);
  return html`<div class=${clases("fp-fila", f.rojo && "rojo", listo && "listo", f.est && "est " + f.est)}>${(f.i || f.est) && html`<${Icono} n=${f.i || EST[f.est]} t=${f.est ? 20 : 18} />`}<div><b>${f.t}</b>${f.d && html`<small>${f.d}</small>`}</div>
    ${f.hecho && html`<button type="button" class="fp-b mini" aria-label=${listo ? "Hecho" : "Marcar como hecho"} onClick=${() => { if (!listo) { f.hecho(); setListo(true); } }}><${Icono} n=${listo ? "circle-check" : "check"} t=${17} /></button>`}
    ${f.wa && html`<button type="button" class="fp-b mini wa" aria-label="Enviar por WhatsApp" onClick=${() => enviarWa(f.wa[0], f.wa[1])}><${Icono} n="message-circle" t=${17} /></button>`}
    ${f.toca && html`<button type="button" class="fp-b mini" onClick=${() => tocar(r, { n: f.t, f: f.toca })}>${f.tocaN || "Elegir"}</button>`}
    ${f.ir && html`<button type="button" class="fp-b mini" aria-label=${"Abrir " + f.t} onClick=${() => { ir(f.ir); decir("toco", { ir: 1 }); }}>${f.est ? "Arreglar" : html`<${Icono} n="chevron-right" t=${17} />`}</button>`}</div>`;
}
export function Respuesta({ r, viva }) {
  const [abierto, setAbierto] = useState(0), acc = (r.acciones || []).filter(Boolean), tarj = useRef();
  // una línea recorre la tarjeta que espera tu sí, para que no se confunda con un aviso
  useEffect(() => { if (viva && r.tarjeta && acc.length && !r.usado) trazar(tarj.current, { color: "var(--oro-texto)", grosor: 2, ms: 1500, vuelta: true }); }, []);
  return html`<div class=${clases("fp-ella", r.ok && "ok", r.animo === "alerta" && "alerta")}>
    ${r.entendi && html`<p class="fp-entendi"><${Icono} n="sparkles" t=${14} />Entendí: «${r.entendi}»</p>`}
    ${r.texto && html`<p class="fp-t">${r.texto}</p>`}
    ${r.largo && html`<p class="fp-l">${r.largo}</p>`}
    ${r.tarjeta && html`<div class="fp-tarj" ref=${tarj}><div class="fp-tarj-c"><${Icono} n=${r.tarjeta.i || "info"} t=${18} /><b>${r.tarjeta.t}</b>${r.tarjeta.total && html`<span class="fp-total">${r.tarjeta.total}</span>`}</div>${r.tarjeta.l.map(([i, t]) => html`<p><${Icono} n=${i} t=${16} /><span>${t}</span></p>`)}</div>`}
    ${r.progreso > 0 && html`<div class="fp-barra"><i style=${{ width: Math.round(r.progreso * 100) + "%" }}></i></div>`}
    ${r.pasos && html`<ol class="fp-pasos">${r.pasos.map(x => html`<li>${x}</li>`)}</ol>`}
    ${r.no && html`<p class="fp-no"><i aria-hidden="true"><${Icono} n="x" t=${16} /></i><span><b>No:</b> ${r.no.charAt(0).toLowerCase() + r.no.slice(1)}</span></p>`}
    ${r.comp && html`<${r.comp} r=${r} viva=${viva} />`}
    ${r.lista && r.lista.length > 0 && html`<ul class="fp-lista">${r.lista.map(x => html`<li>${x}</li>`)}</ul>`}
    ${r.mensaje && html`<div class="burbuja-wa fp-wa">${r.mensaje}</div>`}
    ${r.filas && r.filas.length > 0 && html`<div class="fp-filas">${r.filas.map(f => html`<${Fila} f=${f} r=${r} key=${f.t + (f.d || "")} />`)}</div>`}
    ${r.grupos && html`<div class="fp-grupos">${r.grupos.map((g, i) => html`<div class=${clases("fp-grupo", abierto === i && "abierto")}><button type="button" onClick=${() => setAbierto(abierto === i ? -1 : i)} aria-expanded=${abierto === i}><${Icono} n=${g.i} t=${17} /><b>${g.t}</b><i class="mi-mas" aria-hidden="true"></i></button>${abierto === i && html`<div class="fp-chips">${g.l.map(x => html`<button type="button" class="fp-chip" onClick=${() => enviar(x)}>${x}</button>`)}</div>`}</div>`)}</div>`}
    ${r.sub && html`<p class="fp-s">${r.sub}</p>`}
    ${r.opciones && r.opciones.length > 0 && html`<div class="fp-chips">${r.opciones.map(o => html`<button type="button" class=${clases("fp-chip", r.usado === (o.n || o) && "usado")} disabled=${!viva && !!r.usado} onClick=${() => elegir(r, o)}>${o.n || o}</button>`)}</div>`}
    ${acc.length > 0 && html`<div class="fp-acc">${acc.map(a => html`<button type="button" class=${clases("fp-b", a.primario && "p", a.peligro && "r", r.usado === a.n && "usado")} disabled=${!!r.usado && (a.primario || a.peligro || a.n === "No") && !!a.f && !/WhatsApp|Copiar|Abrir|Llamar|mapa|ruta|Avisarle|Paso listo/i.test(a.n)} onClick=${() => tocar(r, a)}>${a.i && html`<${Icono} n=${a.i} t=${17} />`}<span>${a.n}</span></button>`)}</div>`}
    ${r.nota && html`<p class="fp-nota">${r.nota}</p>`}
  </div>`;
}

// ---------------------------------------------------------------- los cuatro datos del día
function Tablero() {
  const H = hoy(), s = siguienteCita(), o = enCurso(), falta = s && s.fecha === H && s.hora ? minutos(s.hora) - ahoraMin() : null, cs = D.lista("citas").filter(c => c.fecha === H && !["cancelada", "no_asistio"].includes(c.estado)), hechas = cs.filter(c => c.estado === "completada").length, c = climaGuardado(), dc = c && c.dias[H];
  const cobrado = D.puedeVer("pagos") ? suma(D.lista("pagos").filter(p => !p.prueba && p.fecha === H), "monto") : null, mes = H.slice(0, 7), meta = METAS_MES[mes], van = D.lista("ordenes").filter(x => !x.prueba && x.estado === "entregado" && String(x.fecha || "").slice(0, 7) === mes).length;
  const T = [
    o ? { k: "En curso", v: primerNombre({ nombre: o._cliente }), d: `${(o.pasos || []).filter(p => p.ok).length} de ${(o.pasos || []).length} pasos`, q: "¿cómo va el servicio?", vivo: true }
      : { k: "Sigue", v: s ? (s.fecha === H ? s.hora : primerNombre({ nombre: s._cliente })) : "Libre", d: s ? (falta !== null ? `${primerNombre({ nombre: s._cliente })}${falta > 0 ? ", en " + duracion(falta) : ", ya es hora"}` : new Date(s.fecha + "T12:00").toLocaleDateString("es-PE", { weekday: "short", day: "numeric" }) + " · " + s.hora) : "Sin citas por venir", q: "siguiente cita", vivo: falta !== null && falta <= 60 },
    cobrado !== null ? { k: "Hoy", v: soles(cobrado), d: cs.length ? `${hechas} de ${cs.length} citas` : "sin citas", q: "¿cuánto cobré hoy?" } : { k: "Hoy", v: `${hechas}/${cs.length}`, d: "citas entregadas", q: "¿qué tengo hoy?" },
    { k: "Este mes", v: meta ? `${van}/${meta}` : String(van), d: "servicios", q: "¿cómo vamos?", b: meta ? Math.min(1, van / meta) : 0 },
    { k: "Clima", v: c ? c.ahora + "°" : "—", d: dc ? (dc.mm + dc.mm6 >= .3 ? "puede llover" : dibujoClima(c)[1]) : "toca para ver", q: "clima", t: c ? fraseClima(c, H) + " · MET Norway" : "" }
  ];
  return html`<div class="fp-datos">${T.map(x => html`<button type="button" class=${x.vivo ? "fp-ya" : ""} title=${x.t || ""} onClick=${() => enviar(x.q)}><small>${x.k}</small><b>${x.v}</b><span>${x.d}</span>${x.b !== undefined && html`<i style=${{ width: Math.round(x.b * 100) + "%" }}></i>`}</button>`)}</div>`;
}
function Tiempos() { const T = tiempos(); return T.length ? html`<div class="fp-tiempos">${T.map(x => html`<div><${Icono} n="timer" t=${17} /><b>${queda(x)}</b><span>${x.n || duracion(x.min)}</span><button type="button" aria-label="Apagar el temporizador" onClick=${() => quitarTiempo(x.id)}><${Icono} n="x" t=${15} /></button></div>`)}</div>` : null; }
/** Tres propuestas según el momento: lo que toca, lo que va con la hora y lo que va con la pantalla donde estás */
function propuestas() {
  const h = new Date().getHours(), out = [], usa = t => { if (t && !out.includes(t) && out.length < 4) out.push(t); }, donde = (location.hash.match(/^#\/(\w+)/) || [])[1] || "";
  let l = []; try { l = loQueToca(); } catch (e) { } const o = enCurso(); if (o) { usa("¿Cómo va el servicio?"); usa("Paso listo"); } l.slice(0, 3).forEach(x => { const a = (x.a || []).find(y => y && y.di); if (a) usa(a.di.replace(/^([¿¡]?)(.)/, (m, s, c) => s + c.toUpperCase())); });
  usa(({ agenda: "¿A qué hora estoy libre?", clientes: "¿A quién le toca volver?", finanzas: "¿Quién me debe?", ventas: "Me dicen que está caro", contenido: "Ideas para publicar", inventario: "¿Qué falta comprar?", tablero: "¿Cómo vamos?" })[donde]);
  usa(h < 11 ? "Empecemos el día" : h >= 18 ? "Cierra el día" : "¿Qué hago ahora?"); usa(h >= 16 ? "Prepara mañana" : "¿Qué tengo hoy?"); usa("Agenda una cita"); return out;
}

// ---------------------------------------------------------------- sus ajustes
function Ajustes({ volver }) {
  const [nom, setNom] = useState("…"), [cer, setCer] = useState("…"), [nube, setNube] = useState(false), [, rep] = useState(0), g = gustos(), voces = vocesEs(), lap = !esMovil();
  const ver = () => estadoCerebro().then(setCer); useEffect(() => { puedeNombre().then(setNom); ver(); hayNube().then(setNube); return alOir(k => { if (k === "cerebro") { ver(); rep(x => x + 1); } if (k === "gusto") rep(x => x + 1); }); }, []);
  const op = (v, n, d) => html`<button type="button" class=${clases("fp-chip", g.voz === v && "usado")} onClick=${() => { gusto("voz", v); if (v) hablar(v === true ? "Así sueno. Te contesto siempre hablando." : "Así sueno. Te contesto hablando cuando tú me hablas.", { meHablaste: true }); else callar(); }}>${n}</button>`;
  return html`<div class="fp-ajustes"><button type="button" class="fp-volver" onClick=${volver}><${Icono} n="arrow-left" t=${18} />Volver a la conversación</button>
    ${puedeHablar && html`<section><h3>Mi voz</h3><p>¿Cuándo te contesto hablando?</p><div class="fp-chips">${op("auto", "Cuando me hablas")}${op(true, "Siempre")}${op(false, "Nunca")}</div>
      ${g.voz !== false && voces.length > 1 && html`<label class="fp-campo"><span>Voz</span><select value=${g.nombreVoz || (voces[0] || {}).name} onChange=${e => { gusto("nombreVoz", e.currentTarget.value); hablar("Hola, " + jefe() + ". Así sueno.", { meHablaste: true }); }}>${voces.slice(0, 14).map(v => html`<option value=${v.name}>${v.name.replace(/\s*\(.*\)/, "")} · ${v.lang}</option>`)}</select></label>`}
      ${g.voz !== false && html`<div class="fp-chips">${[[.95, "Pausada"], [1.05, "Normal"], [1.2, "Rápida"]].map(([v, n]) => html`<button type="button" class=${clases("fp-chip", Math.abs(g.velocidad - v) < .02 && "usado")} onClick=${() => { gusto("velocidad", v); hablar("A esta velocidad.", { meHablaste: true }); }}>${n}</button>`)}</div>`}</section>`}
    <section><h3>Cómo me porto</h3>
      <${Interruptor} etiqueta="Avisarte de lo que pasa" ayuda="Reservas nuevas, citas cerca, mensajes por enviar. Una cosa a la vez." valor=${g.avisa} cambiar=${v => gusto("avisa", v)} />
      ${lap && html`<${Interruptor} etiqueta="Seguirte por la pantalla" ayuda="Voy detrás de tu mouse. Si me arrastras, me quedo donde me dejes." valor=${g.sigue} cambiar=${v => gusto("sigue", v)} />`}
      ${nom !== "no" && nom !== "…" && html`<${Interruptor} etiqueta="Atender cuando digas «Friday»" ayuda=${nom === "bajar" ? "La primera vez tu laptop descarga el reconocimiento de voz. Después todo corre ahí: no se envía audio a internet." : "Corre en tu laptop: no se envía audio a internet mientras espero."} valor=${g.siempre} cambiar=${async v => { if (!v) return apagarNombre(); const ok = await activarNombre(); if (!ok) { gusto("siempre", false); decir("gusto"); } puedeNombre().then(setNom); }} />`}
    </section>
    ${(lap || nube) && html`<section><h3>Mi IA</h3><p>Citas, cobros y mensajes los hago con reglas: al instante y sin internet. Para escribir textos, dar ideas, aconsejarte o mirar una foto uso una IA. Es gratis y ya viene prendida.</p>
      ${nube && html`<${Interruptor} etiqueta="IA por internet" ayuda="En el celular y en la laptop. Antes de preguntarle tapo nombres, teléfonos, placas y direcciones." valor=${g.nube} cambiar=${v => gusto("nube", v)} />`}
      ${cer === "no" || cer === "…" ? (lap && !nube ? html`<p class="fp-nota">Este navegador no trae la IA gratis. En la laptop funciona con Chrome actualizado.</p>` : null) : html`<div class="fp-cerebro"><${Icono} n=${cer === "listo" ? "circle-check" : "sparkles"} t=${20} /><div><b>La IA de tu laptop</b><small>${cer === "listo" ? (g.cerebro === false ? "Lista, pero apagada." : "Prendida. Funciona sin internet y nada sale de tu laptop.") : cer === "bajando" ? html`Se está descargando. Puedes seguir trabajando.<span class="cg-pct" role="progressbar" aria-label="Descarga de la IA" aria-valuemin="0" aria-valuemax="100" aria-valuenow=${avanceCerebro()} style=${{ "--p": avanceCerebro() / 100 }}><i></i><span>${avanceCerebro() ? "Descargando" : "Empezando"}</span><b>${avanceCerebro()} %</b></span>` : `${nube ? "Opcional: funciona sin internet." : "Funciona sin internet."} Se descarga una sola vez (unos 4 GB, mejor con wifi).`}</small></div>${cer === "bajable" && html`<button type="button" class=${clases("fp-b", !nube && "p")} onClick=${() => { activarCerebro(); ver(); }}>${nube ? "Descargar" : "Activar"}</button>`}${cer === "listo" && html`<button type="button" class="fp-b" onClick=${() => gusto("cerebro", g.cerebro === false)}>${g.cerebro === false ? "Prender" : "Apagar"}</button>`}</div>`}</section>`}
    <section><h3>Más</h3><div class="fp-chips"><button type="button" class="fp-chip" onClick=${() => { gusto("alto", null); gusto("lado", "der"); location.reload(); }}>Devolverme a mi esquina</button><button type="button" class="fp-chip" onClick=${() => { limpiarHilo(); volver(); }}>Borrar esta conversación</button></div>
      <p class="fp-nota">La conversación vive solo en esta pantalla: se borra al cerrar la app. Tus citas, notas y cobros sí se guardan.${lap ? " Atajo: ⌘J o Ctrl J." : esIOS() && !instalada() ? " Para hablarme mejor en el iPhone, usa la app desde el ícono de tu pantalla de inicio." : ""}</p></section></div>`;
}

// ---------------------------------------------------------------- el panel
export default function Friday({ cerrar, pedido = {} }) {
  D.useDatos(); const [, rep] = useState(0), [v, setV] = useState(""), [aj, setAj] = useState(!!pedido.ajustes), hilo = useRef(), inp = useRef(), movil = esMovil(), g = gustos();
  useEffect(() => { document.documentElement.dataset.friday = "abierta"; return () => document.documentElement.removeAttribute("data-friday"); }, []);
  useEffect(() => alOir((k, x) => { if (["hilo", "parcial", "tiempo", "tictac", "gusto", "animo", "clima"].includes(k)) rep(n => n + 1); if (k === "ajustes") setAj(true); if (k === "respuesta" && movil && x.rs.some(r => r.cerrar)) setTimeout(cerrar, 500); if (k === "toco" && movil && x.ir) cerrar(); }), []);
  useEffect(() => { const e = hilo.current; if (!e) return; if (aj || !HILO.length) { e.scrollTop = 0; return; } requestAnimationFrame(() => { const l = e.querySelectorAll(".fp-yo"), u = l[l.length - 1], desde = u ? u.offsetTop - e.offsetTop - 14 : 0, fin = e.scrollHeight - e.clientHeight; e.scrollTo({ top: u && HILO.slice(-3).some(m => m.de === "yo") ? Math.min(fin, desde) : fin, behavior: document.documentElement.dataset.mov === "suave" ? "auto" : "smooth" }); }); }, [HILO.length, estado.pensando, aj]);
  useEffect(() => { if (!movil && inp.current) inp.current.focus(); const f = e => { if (e.key === "Escape" && !document.querySelector(".velo, .dialogo")) { if (estado.oyendo) terminarDeOir(); else cerrar(); } }; addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);
  useEffect(() => { if (movil) { const a = document.documentElement.style.overflow; document.documentElement.style.overflow = "hidden"; return () => { document.documentElement.style.overflow = a; }; } }, []);
  const env = useRef(), mandar = e => { e && e.preventDefault(); const t = v.trim(); if (!t) return; despega(env.current && env.current.querySelector("svg")); setV(""); setAj(false); enviar(t); };
  const oye = estado.oyendo, A = { oye: "Te escucho", piensa: "Pensando", habla: "Hablando", feliz: "Listo", alerta: "Ojo con esto", duerme: "Descansando" }[animoActual], ultima = HILO.length - 1, voz = g.voz !== false, pip = !movil && "documentPictureInPicture" in window;
  return html`<div class=${clases("fp-velo", movil && "si")} onClick=${cerrar}></div><section class="fp" role="dialog" aria-label="FRIDAY, tu asistente">
    <header class="fp-cab"><${Orbe} t=${movil ? 52 : 56} progreso=${avanceDia()} />
      <div class="fp-id"><h2>FRIDAY</h2><p>${["oye", "habla"].includes(animoActual) && html`<span class="cg-eco" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>`}<${Rodante} izq t=${A || (g.libre ? "Manos libres" : `${saludoHora()}, ${jefe()}`)} /></p></div>
      ${puedeHablar && html`<button type="button" class=${clases("fp-ic", voz && "si")} title=${voz ? "Voz activada: toca para silenciarme" : "En silencio: toca para que te hable"} aria-pressed=${voz} onClick=${() => { if (voz) { callar(); gusto("voz", false); gusto("libre", false); } else { gusto("voz", "auto"); hablar("Aquí estoy.", { meHablaste: true }); } }}><${Altavoz} no=${!voz} /></button>`}
      ${pip && html`<button type="button" class="fp-ic" title="Salir a la pantalla: me quedo encima de todas tus ventanas" onClick=${() => decir("fuera")}><${Ventanita} /></button>`}
      <button type="button" class=${clases("fp-ic", aj && "si")} title="Mis ajustes" onClick=${() => setAj(!aj)}><${Icono} n="sliders-horizontal" t=${19} /></button>
      <button type="button" class="fp-ic" title="Cerrar" onClick=${cerrar}><${Icono} n=${movil ? "chevron-down" : "x"} t=${20} /></button></header>
    ${!aj && html`<${Tablero} />`}
    <div class="fp-hilo" ref=${hilo} aria-live="polite">${aj ? html`<${Ajustes} volver=${() => setAj(false)} />` : html`
      ${!HILO.length && html`<${Bienvenida} />`}
      ${HILO.map((m, i) => m.de === "yo" ? html`<div class="fp-yo" key=${i + "y" + m.en}>${m.voz && html`<${Mic} t=${14} />`}<span>${m.t}</span></div>` : html`<${Respuesta} r=${m.r} viva=${i >= ultima - 1} key=${i + "e" + m.en} />`)}
      ${estado.pensando && (estado.escribiendo ? html`<div class="fp-ella fp-espera" role="status"><span class="cg-escribe" aria-hidden="true"><i></i><i></i><i></i></span><span>Escribiendo…</span></div>`
        : html`<div class="fp-ella fp-espera" role="status"><span class="cg-orbita" aria-hidden="true"><i></i><i></i></span><span class="cg-texto">Pensando…</span></div>`)}`}</div>
    ${!aj && html`<${Tiempos} /><footer class="fp-pie">
      ${!oye && html`<div class="fp-sug">${propuestas().map(t => html`<button type="button" class="fp-chip" onClick=${() => enviar(t)}>${t}</button>`)}</div>`}
      <form class="fp-entrada" onSubmit=${mandar}>
        ${puedeOir && html`<button type="button" class=${clases("fp-mic", oye && "oye cg-pulso")} aria-label=${oye ? "Dejar de escuchar" : "Hablarle a FRIDAY"} onClick=${() => (oye ? terminarDeOir() : conversar())}><${Mic} /></button>`}
        ${oye ? html`<div class="fp-oido" aria-live="off"><span class="cg-eco" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><b>${estado.parcial || "Te escucho…"}</b></div>` : html`<input ref=${inp} value=${v} onInput=${e => setV(e.currentTarget.value)} placeholder="Pídeme algo…" aria-label="Escríbele a FRIDAY" autocomplete="off" enterkeyhint="send" />`}
        ${oye || g.libre ? html`<button type="button" class="fp-env" aria-label="Terminar" onClick=${pararTodo}><${Icono} n="x" /></button>` : html`<button type="submit" class="fp-env" ref=${env} aria-label="Enviar" disabled=${!v.trim()}><${Icono} n="send" /></button>`}
      </form></footer>`}
  </section>`;
}
/** Lo primero que se ve: lo que toca ahora y seis botones grandes. El resto está guardado en «Todo lo que hago». */
function Bienvenida() {
  const [todo, setTodo] = useState(false), h = new Date().getHours(); let l = []; try { l = loQueToca(); } catch (e) { }
  const nueva = !gusto("clase1") && !hechas().length, x = l[0], crear = n => CREAR.find(c => c.n === n && D.puede(c.mod, 2)), abre = c => { decir("cerrar"); setTimeout(c.f, 200); };
  const cita = crear("Nueva cita"), cobro = crear("Registrar cobro");
  const T = [h >= 18 ? { n: "Cerrar el día", d3: "luna", i: "moon", di: "Cierra el día" } : { n: "Empezar el día", d3: "sol", i: "sun", di: "Empecemos el día" }, cita && { n: "Nueva cita", d3: "calendario", i: "calendar-plus", f: () => abre(cita) }, cobro && { n: "Cobrar", d3: "pago", i: "banknote", f: () => abre(cobro) },
    { n: "Precio con una foto", d3: "precio", i: "camera", di: "Precio con una foto" }, { n: "Sacar una mancha", d3: "spray", i: "spray-can", di: "Trucos" }, { n: "Historia con mis horas libres", d3: "camara", i: "instagram", di: "Historia con mis horas libres" }].filter(Boolean);
  return html`<div class="fp-hola">
    ${nueva ? html`<div class="fp-nueva"><b>¿Primera vez aquí?</b><p>En un minuto te señalo lo que vas a usar todos los días.</p><div class="fp-acc"><button type="button" class="fp-b p" onClick=${() => { decir("cerrar"); setTimeout(() => empezarClase("inicio"), 260); }}><${Icono} n="play" t=${16} />Empezar</button><button type="button" class="fp-b" onClick=${() => gusto("clase1", true)}>Ahora no</button></div></div>`
      : html`<p class="fp-lema">${x ? "Esto es lo primero:" : `Todo al día, ${jefe()}.`}</p>${x && html`<${Respuesta} viva r=${{ texto: x.t, sub: x.d, acciones: x.a }} />`}`}
    <div class="fp-losas">${T.map(t => html`<button type="button" onClick=${() => (t.f ? t.f() : enviar(t.di))}><img src=${`../assets/medios/i-${t.d3}.webp`} alt="" width="68" height="68" decoding="async" /><span>${t.n}</span></button>`)}</div>
    <p class="fp-s">${puedeOir ? "También puedes hablarme o escribirme, como a una persona." : "También puedes escribirme, como a una persona."}</p>
    <div class="fp-acc fp-links"><button type="button" class="fp-chip" onClick=${() => enviar("Enséñame a usar la app")}>Enséñame a usar la app</button><button type="button" class="fp-chip" onClick=${() => enviar("¿Funciona todo?")}>¿Funciona todo?</button><button type="button" class="fp-chip" aria-expanded=${todo} onClick=${() => setTodo(!todo)}>${todo ? "Ver menos" : "Todo lo que hago"}</button></div>
    ${todo && html`<${Respuesta} viva r=${{ grupos: habilidades() }} />`}</div>`;
}
export { fechaDe, N };
