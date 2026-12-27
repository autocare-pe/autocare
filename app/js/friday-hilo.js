// AUTOCARE · FRIDAY: la conversación. Una sola para todos lados: el logo flotante, el panel y la ventanita de la laptop
// muestran el mismo hilo, así puedes empezar hablándole al logo y terminar en el panel.
import * as D from "./datos.js";
import { uno, jefe, gusto, decir, animo } from "./friday-base.js";
import { procesar, procesarSync, guardarComoNota, CTX } from "./friday-agente.js";
import { responderCharla } from "./friday-charla.js";
import { hablar, escuchar, callar, dejarDeOir, MOTIVOS, puedeOir } from "./friday-voz.js";
import { pensar, conQue, estadoCerebro } from "./friday-cerebro.js";

export const HILO = [];
export const estado = { pensando: false, escribiendo: false, oyendo: false, parcial: "", ocupada: 0 };   // escribiendo: la IA está redactando la respuesta
const pausa = ms => new Promise(r => setTimeout(r, ms)), quieto = () => document.documentElement.dataset.mov === "suave";
const pon = x => { HILO.push(x); if (HILO.length > 80) HILO.splice(0, HILO.length - 60); };
export const ultima = () => { for (let i = HILO.length - 1; i >= 0; i--) if (HILO[i].de === "ella") return HILO[i].r; return null; };

/** Lo que dice en voz alta: la idea completa en una o dos frases. El detalle se queda en la pantalla. */
export function paraVoz(r) {
  if (!r) return ""; if (r.voz) return r.voz; const p = [];
  if (r.tarjeta) { p.push([r.tarjeta.t, ...r.tarjeta.l.filter(x => ["clock", "droplets", "arrow-right", "wallet"].includes(x[0])).map(x => x[1]), r.tarjeta.total].filter(Boolean).join(", ") + "."); p.push(r.texto); if (/^Ojo/.test(r.sub || "")) p.push(r.sub); }
  else { p.push(r.texto); if (r.lista && r.lista.length) p.push(r.lista.slice(0, 4).join(" ")); else if (r.sub && r.sub.length < 130) p.push(r.sub); }
  if (r.filas && r.filas.length) p.push(r.filas.slice(0, 3).map(f => f.t).join(". ") + (r.filas.length > 3 ? `. Y ${r.filas.length - 3} más en la pantalla.` : "."));
  if (r.opciones && r.opciones.length && !r.tarjeta) p.push(r.opciones.slice(0, 4).map(o => String(o.n || o).replace(/ · .*/, "")).join(", ") + "."); return p.filter(Boolean).join(" ");
}
const noEntendi = texto => responderCharla({ tipo: "nose", texto });
/** Cuando las reglas no alcanzan: si tiene cerebro, lo usa; si no, lo dice y ofrece guardarlo. */
async function pensarlo(texto) {
  if (await conQue()) {
    estado.escribiendo = true; decir("hilo"); let p; try { p = await pensar(texto); } finally { estado.escribiendo = false; }
    if (p && p.orden && p.orden.trim()) { const r = await procesarSync(p.orden); if (r) return Object.assign({ entendi: p.orden.trim() }, r); }
    if (p && p.respuesta && p.respuesta.trim()) return { texto: p.respuesta.trim(), nota: p.donde === "laptop" ? "Lo pensó la IA de tu laptop: revísalo antes de usarlo." : "Lo pensó la IA: revísalo antes de usarlo.", acciones: [{ n: "Copiar", i: "copy", copia: p.respuesta.trim() }, { n: "Guardar como nota", i: "notebook-pen", f: () => guardarComoNota(texto) }] };
  }
  const r = noEntendi(texto); let ofrecer = ""; try { ofrecer = gusto("cerebroVisto") ? "" : await estadoCerebro(); } catch (e) { }
  if (ofrecer === "bajable") { gusto("cerebroVisto", true); r.sub = "Tu laptop trae una IA gratis que me ayuda con frases como esta. Se descarga una sola vez y nada sale de tu equipo."; r.acciones = [{ n: "Activar mi cerebro", i: "sparkles", ajustes: true }, ...(r.acciones || []).slice(0, 1).map(a => Object.assign({}, a, { primario: false }))]; }
  return r;
}
function llega(rs, { voz } = {}) {
  rs = rs.filter(r => r && (r.texto || r.filas || r.tarjeta || r.grupos)); rs.forEach(r => pon({ de: "ella", r, en: Date.now() }));
  const con = rs.find(r => r.animo) || {}; animo(con.animo || "tranquila", con.animo ? (con.animo === "alerta" ? 5000 : 1900) : 0);
  decir("hilo", { nuevo: true }); if (rs.length) decir("respuesta", { rs, voz }); return rs;
}
async function trasResponder(rs, voz) {
  if (rs.length) await hablar(rs.map(paraVoz).join(" "), { meHablaste: voz });
  if (gusto("libre") && voz && !rs.some(r => r.fin)) conversar();
}
/** Recibe lo que escribiste o dijiste y responde. */
export async function enviar(texto, { voz } = {}) {
  // con el candado puesto no contesta nada
  texto = String(texto || "").trim(); if (!texto || document.documentElement.dataset.candado) return []; const mio = ++estado.ocupada, antes = ultima(); callar();
  if (antes && !antes.usado && (antes.opciones || (antes.acciones || []).some(a => a && a.n === "No"))) antes.usado = texto;   // ya contestaste: esos botones quedan quietos
  pon({ de: "yo", t: texto, voz, en: Date.now() }); estado.pensando = true; estado.parcial = ""; animo("piensa"); decir("hilo", { nuevo: true }); const t0 = performance.now(); let rs;
  try { rs = await procesar(texto); if (rs.length === 1 && !rs[0]) rs = [await pensarlo(texto)]; } catch (e) { console.error("FRIDAY", e); rs = [{ texto: `Se me cruzaron los cables, ${jefe()} 😵 Dímelo de otra forma.`, animo: "alerta" }]; }
  const falta = 260 - (performance.now() - t0); if (falta > 0 && !quieto() && !voz) await pausa(falta);
  if (mio === estado.ocupada) estado.pensando = false; rs = llega(rs, { voz }); trasResponder(rs, voz); return rs;
}
/** Toca un botón de una respuesta. */
export async function tocar(r, a, { voz } = {}) {
  if (!a) return; if (a.copia) { const { copiar } = await import("./util.js"); copiar(a.copia); r && (r.usado = a.n); return llega([{ ok: true, texto: "Copiado. Pégalo donde quieras." }]); }
  if (a.ajustes) { decir("ajustes"); return; } if (a.di) return enviar(a.di, { voz });
  if (!a.f) return; let x; try { x = await a.f(); } catch (e) { console.error("FRIDAY", e); x = { texto: "No pude hacerlo. Inténtalo otra vez.", animo: "alerta" }; }
  if (x && x.quieta) { decir("toco"); return; } if (r) r.usado = a.n; if (CTX.si && r && r.acciones && r.acciones.includes(a)) { /* la confirmación ya se resolvió con el botón */ } const rs = llega([x].filter(Boolean)); trasResponder(rs, voz); return rs;
}
export const elegir = (r, o, op) => { r.usado = o.n || o; return enviar(o.v || o.n || o, op); };
/** Escucha una frase y la responde. En manos libres sigue escuchando después de cada respuesta. */
let silencios = 0;
export async function conversar() {
  if (!puedeOir) { llega([{ texto: "Este navegador no me deja escuchar. Escríbeme o usa el micrófono de tu teclado." }]); return; }
  if (estado.oyendo) { terminarDeOir(); return; } estado.oyendo = true; estado.parcial = ""; decir("hilo");
  const t = await escuchar({ alParcial: p => { estado.parcial = p; decir("parcial"); } }); estado.oyendo = false; estado.parcial = "";
  if (t && t.error) { decir("hilo"); gusto("libre", false); animo("tranquila"); llega([{ texto: MOTIVOS[t.error] || "No pude escucharte. Inténtalo otra vez." }]); return; }
  if (!t) { decir("hilo"); animo("tranquila"); if (gusto("libre") && ++silencios < 2) return conversar(); if (gusto("libre")) { silencios = 0; gusto("libre", false); decir("hilo"); } return; }
  silencios = 0; return enviar(t, { voz: true });
}
export function terminarDeOir() { dejarDeOir(); estado.oyendo = false; decir("hilo"); }
export function pararTodo() { callar(); dejarDeOir(); gusto("libre", false); estado.oyendo = false; animo("tranquila"); decir("hilo"); }
/** Algo que ella cuenta por su cuenta (un aviso). Queda en el hilo para no perderlo. */
export function contar(r) { return llega([r]); }
export const limpiarHilo = () => { HILO.length = 0; Object.assign(CTX, { espera: null, si: null, no: null, toque: null, nones: null }); decir("hilo"); };
export { D, uno };
