// AUTOCARE · FRIDAY: su voz y sus oídos. Todo con lo que ya trae el navegador: gratis y sin instalar nada.
//  · Hablar: usa la mejor voz en español que tenga el aparato y dice solo lo importante (los botones y listas se leen).
//  · Escuchar: abre el micrófono cuando tú lo pides. Se apaga solo si no dices nada.
//  · Manos libres: después de responder, vuelve a escuchar, para cuando tienes los guantes puestos.
//  · «Dime Friday» (solo laptop): escucha su nombre sin enviar audio a internet, porque el reconocimiento corre en la
//    propia laptop. Si el navegador no puede hacerlo así, no se ofrece.
import { decir, animo, gusto, gustos } from "./friday-base.js";
import { tic } from "./friday-mas.js";
import { norm, esMovil } from "./util.js";

const Oido = window.SpeechRecognition || window.webkitSpeechRecognition, habla = window.speechSynthesis;
export const puedeOir = !!Oido;
export const puedeHablar = !!habla && "SpeechSynthesisUtterance" in window;

// ---------------------------------------------------------------- hablar
let voces = []; const cargar = () => { try { voces = habla.getVoices().filter(v => /^es/i.test(v.lang)); } catch (e) { } };
if (puedeHablar) { cargar(); try { habla.addEventListener("voiceschanged", cargar); } catch (e) { habla.onvoiceschanged = cargar; } }
// De mejor a peor: las naturales o mejoradas, las latinas y las que ya vienen en cada aparato
const PUNTOS = v => (/natural|premium|enhanced|mejorad|neural/i.test(v.name) ? 40 : 0) + (/^es-(PE|MX|US|CO|419)/i.test(v.lang) ? 20 : 0) + (/paulina|google español de estados unidos|sabina|dalia|camila|m[oó]nica|marisol|angelica/i.test(v.name) ? 12 : 0) - (/eddy|flo\b|grandma|grandpa|reed|rocko|sandy|shelley|jorge|diego|carlos|juan/i.test(v.name) ? 15 : 0);
export const vocesEs = () => { if (!voces.length && puedeHablar) cargar(); return voces.slice().sort((a, b) => PUNTOS(b) - PUNTOS(a)); };
const miVoz = () => vocesEs().find(v => v.name === gusto("nombreVoz")) || vocesEs()[0] || null;
/** Lo que se lee bien no siempre se oye bien: «S/ 70» → «70 soles», «a las 16:30» → «a las 4 y 30 de la tarde», y sin emojis */
const hora12 = (h, m, turno) => { h = Number(h); const x = h % 12 || 12, mm = Number(m) ? " y " + Number(m) : ""; return x + mm + (turno ? (h < 12 ? " de la mañana" : h === 12 ? " del día" : h < 19 ? " de la tarde" : " de la noche") : ""); };
export function paraOir(t) {
  return String(t || "").replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{23E9}-\u{23FA}]/gu, "").replace(/https?:\/\/\S+/g, "").replace(/S\/\s?(\d+(?:[.,]\d+)*)/g, (m, n) => n.replace(/[.,]00$/, "").replace(/,(?=\d{3})/g, "") + " soles")
    .replace(/\b(a|desde|hasta) (las?) (\d{1,2}):(\d{2})\b/g, (m, a, l, h, mm) => `${a} ${Number(h) % 12 === 1 ? "la" : "las"} ${hora12(h, mm, true)}`).replace(/\b(\d{1,2}):(\d{2})\b/g, (m, h, mm) => hora12(h, mm))
    .replace(/\b1 min\b/g, "1 minuto").replace(/\bmin\b/g, "minutos").replace(/\b1 h\b/g, "1 hora").replace(/(\d) h\b/g, "$1 horas").replace(/°/g, " grados").replace(/\s*·\s*/g, ", ").replace(/\s*\+\s*/g, " más ").replace(/[«»"*_]/g, "").replace(/\s+([,.!?])/g, "$1").replace(/\s+/g, " ").trim();
}
// El iPhone solo deja hablar a una página después de un toque: con el primero se destraba, en silencio.
if (puedeHablar) addEventListener("pointerup", () => { try { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; if (!habla.speaking) habla.speak(u); } catch (e) { } }, { once: true, passive: true });
let turno = 0;
export function callar() { turno++; try { habla && habla.cancel(); } catch (e) { } }
/** Dice el texto. Devuelve una promesa que termina cuando acaba de hablar (o al toque, si no puede). */
export function hablar(texto, { meHablaste } = {}) {
  const t = paraOir(texto), v = gusto("voz"); if (!puedeHablar || !t || !(v === true || (v === "auto" && meHablaste))) return Promise.resolve(false);
  callar(); const mio = turno; dejarDeOir();
  return new Promise(res => {
    // en partes cortas: Chrome corta las frases largas a los 15 segundos
    const partes = t.match(/[^.!?…]+[.!?…]*/g) || [t]; let i = 0, listo = false; const fin = ok => { if (listo) return; listo = true; clearTimeout(tope); if (mio === turno) animo("tranquila"); res(ok); };
    const tope = setTimeout(() => fin(true), 4000 + t.length * 110);
    const sigue = () => {
      if (mio !== turno) return fin(false); if (i >= partes.length) return fin(true);
      const u = new SpeechSynthesisUtterance(partes[i++].trim()), v = miVoz(); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = "es-PE";
      u.rate = Number(gusto("velocidad")) || 1.05; u.onstart = () => mio === turno && animo("habla"); u.onboundary = () => decir("silaba"); u.onend = sigue; u.onerror = () => fin(false); habla.speak(u);
    };
    sigue();
  });
}

// ---------------------------------------------------------------- escuchar
let rec = null, guardia = 0;
export const oyendo = () => !!rec;
/** Escucha una frase. alParcial recibe lo que va entendiendo; la promesa entrega la frase final o "". */
export function escuchar({ alParcial, seguido } = {}) {
  if (!Oido) return Promise.resolve(""); callar(); dejarDeOir(); pausarNombre(); tic(660);
  return new Promise(res => {
    const r = new Oido(); rec = r; r.lang = "es-PE"; r.interimResults = true; r.continuous = !!seguido; r.maxAlternatives = 1;
    let final = "", parcial = "", hecho = false; const espera = seguido ? 60000 : 9000;
    const fin = err => { if (hecho) return; hecho = true; clearTimeout(guardia); if (rec === r) rec = null; try { r.onend = r.onresult = r.onerror = null; r.abort(); } catch (e) { } const t = (final || parcial).trim(); animo(t ? "piensa" : "tranquila", t ? 0 : 0); tic(t ? 990 : 440); reanudarNombre(); err ? res({ error: err }) : res(t); };
    r.cerrar = () => fin();
    const cuida = ms => { clearTimeout(guardia); guardia = setTimeout(() => fin(), ms); };
    r.onstart = () => { animo("oye"); cuida(espera); };
    r.onresult = e => { final = ""; parcial = ""; for (let i = 0; i < e.results.length; i++) (e.results[i].isFinal ? (final += e.results[i][0].transcript + " ") : (parcial += e.results[i][0].transcript + " ")); alParcial && alParcial((final + parcial).trim()); decir("silaba"); cuida(final.trim() && !seguido ? 250 : 2600); };
    r.onerror = e => fin(e.error === "no-speech" || e.error === "aborted" ? "" : e.error); r.onend = () => fin();
    try { r.start(); cuida(espera); } catch (e) { fin("ocupado"); }
  });
}
export function dejarDeOir() { if (rec) { const r = rec; rec = null; clearTimeout(guardia); try { r.cerrar(); } catch (e) { } } }
export const MOTIVOS = { "not-allowed": esMovil() ? "Para hablarme, permite el micrófono en los ajustes del navegador o del celular." : "Para hablarme, permite el micrófono: ícono junto a la dirección › Micrófono › Permitir.", "service-not-allowed": "Este navegador no permite dictar aquí. Prueba con Chrome o con el micrófono de tu teclado.", "audio-capture": "No encuentro un micrófono en este aparato.", network: "Para entender tu voz necesito internet.", "language-not-supported": "Este navegador no entiende español por voz.", ocupado: "El micrófono está ocupado. Inténtalo otra vez." };

// ---------------------------------------------------------------- «Dime Friday»: escuchar su nombre
// Solo con reconocimiento en la propia laptop (processLocally): así no sale audio de tu casa mientras esperas.
const IDIOMAS = ["es-MX", "es-US", "es-ES"]; let nombre = null, pausado = false, idioma = "", reintento = 0;
export async function puedeNombre() {
  if (!Oido || esMovil() || !Oido.available) return "no";
  for (const l of IDIOMAS) { try { const e = await Oido.available({ langs: [l], processLocally: true }); if (e === "available") { idioma = l; return "listo"; } if (e === "downloadable" || e === "downloading") { idioma = l; return "bajar"; } } catch (e) { } }
  return "no";
}
const SU_NOMBRE = /\b(fri ?da?y|fra[iy] ?d[eaiy]+|fray ?d[eaiy]+|fraid\w*|frida|oye autocare|asistente)\b/;
export async function activarNombre() {
  const e = await puedeNombre(); if (e === "no") return false;
  if (e === "bajar") { try { if (!(await Oido.install({ langs: [idioma], processLocally: true }))) return false; } catch (x) { try { if (!(await Oido.install({ langs: [idioma] }))) return false; } catch (y) { return false; } } }
  gusto("siempre", true); pausado = false; oirNombre(); return true;
}
export function apagarNombre() { gusto("siempre", false); clearTimeout(reintento); if (nombre) { const r = nombre; nombre = null; try { r.onend = null; r.abort(); } catch (e) { } } decir("nombre", { si: false }); }
export const pausarNombre = () => { pausado = true; if (nombre) try { nombre.abort(); } catch (e) { } };
export const reanudarNombre = () => { pausado = false; if (gustos().siempre) { clearTimeout(reintento); reintento = setTimeout(oirNombre, 700); } };
export async function oirNombre() {
  if (nombre || pausado || rec || !gustos().siempre || document.hidden || document.documentElement.dataset.candado) return; if (!idioma && (await puedeNombre()) !== "listo") return;
  const r = new Oido(); nombre = r; r.lang = idioma; r.continuous = true; r.interimResults = true; try { r.processLocally = true; } catch (e) { }
  try { if (window.SpeechRecognitionPhrase) r.phrases = [new SpeechRecognitionPhrase("Friday", 6)]; } catch (e) { }
  r.onstart = () => decir("nombre", { si: true });
  r.onresult = e => { const t = norm(Array.from(e.results).slice(e.resultIndex).map(x => x[0].transcript).join(" ")), m = t.match(SU_NOMBRE); if (!m) return; const orden = t.slice(m.index + m[0].length).replace(/^[\s,.]+/, ""), ult = e.results[e.results.length - 1].isFinal; if (orden.split(" ").length >= 2 && !ult) return; const n0 = nombre; nombre = null; try { n0.onend = null; n0.abort(); } catch (x) { } decir("meLlamaste", { orden: orden.split(" ").filter(Boolean).length >= 2 ? orden : "" }); };
  const otra = ms => { if (nombre === r) nombre = null; decir("nombre", { si: false }); if (gustos().siempre && !pausado) { clearTimeout(reintento); reintento = setTimeout(oirNombre, ms); } };
  r.onerror = e => { if (/not-allowed|service|language/.test(e.error)) { gusto("siempre", false); } }; r.onend = () => otra(500);
  try { r.start(); } catch (e) { otra(3000); }
}
// con el candado puesto no oye ni habla; al abrirlo, vuelve a estar atenta
addEventListener("autocare:candado", () => { if (document.documentElement.dataset.candado) { callar(); try { nombre && nombre.abort(); } catch (e) { } try { dejarDeOir(); } catch (e) { } } else if (gustos().siempre) { pausado = false; setTimeout(oirNombre, 600); } });
document.addEventListener("visibilitychange", () => { if (!document.hidden && gustos().siempre) { pausado = false; oirNombre(); } else if (document.hidden && nombre) try { nombre.abort(); } catch (e) { } });
