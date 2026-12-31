// AUTOCARE · FRIDAY: lo demás que hace un buen asistente (lo que toca ahora, rutinas del día, clima, temporizadores,
// cuentas, enlaces, ideas para publicar y sus propios ajustes).
import * as D from "./datos.js";
import * as N from "./negocio.js";
import { ir } from "./app.js";
import { enviarWa } from "./piezas.js";
import { METODOS, ESTADOS } from "./esquema.js";
import { hoy, sumarDias, fechaLarga, fechaCorta, soles, n0, norm, nombreDe, primerNombre, telBonito, duracion, minutos, hhmm, suma, plural, capital, copiar, abrir, num, esMovil, diasEntre, inicioMes, porId, nuevoId } from "./util.js";
import { uno, jefe, Jefe, saludoHora, METAS_MES, fechaDe, minutosDe, numeroDe, cuando, ahoraMin, decir, gusto, gustos, serviciosEn, palabras, misAtrasadas, yoId, trato } from "./friday-base.js";
import { responderCharla, guardarNota } from "./friday-charla.js";
import { siguienteCita, activasDesde, enCurso, verSiguiente, confirmarUna, camino, llegue, comoVaOrden, procesarSync } from "./friday-agente.js";

const btnIr = (n, r, i) => ({ n, i, f: () => { ir(r); return { quieta: true }; } });
const btnDecir = (n, t, i) => ({ n, i, di: t || n });
const btnWa = (tel, texto, n = "Abrir WhatsApp", despues) => ({ n, i: "message-circle", primario: true, f: () => { if (enviarWa(tel, texto) && despues) despues(); return { ok: true, texto: "Te abrí WhatsApp con el mensaje. Solo dale a enviar 📲" }; } });

// ---------------------------------------------------------------- clima (MET Norway, gratis, CC BY 4.0)
// Sirve para decidir: en temporada de lluvias (diciembre a marzo) conviene saber antes de salir a lavar.
const LUGAR = "lat=-16.40&lon=-71.54", CL = "autocare.friday.clima";
let CLIMA = null, pidiendo = null;
try { CLIMA = JSON.parse(localStorage.getItem(CL) || "null"); } catch (e) { }
const DIBUJO = s => { s = String(s || ""); return /thunder/.test(s) ? ["zap", "tormenta"] : /rain|sleet|snow/.test(s) ? ["droplets", "lluvia"] : /fog/.test(s) ? ["cloud", "neblina"] : /cloudy/.test(s) && !/partly/.test(s) ? ["cloud", "nublado"] : /partly|fair/.test(s) ? ["cloud", "algo de nubes"] : /night/.test(s) ? ["moon", "despejado"] : ["sun", "despejado"]; };
function leerClima(j) {
  const dias = {};
  ((j.properties || {}).timeseries || []).forEach(x => {
    const loc = new Date(new Date(x.time).getTime() - 5 * 3600000).toISOString(), f = loc.slice(0, 10), h = Number(loc.slice(11, 13)), t = x.data.instant.details.air_temperature;
    const una = x.data.next_1_hours, seis = x.data.next_6_hours, ll = una ? n0(una.details && una.details.precipitation_amount) : 0, d = dias[f] || (dias[f] = { min: 99, max: -99, mm: 0, horas: [], mm6: 0, s: "" });
    d.min = Math.min(d.min, t); d.max = Math.max(d.max, t);
    if (una) { d.mm += ll; if (ll >= .1 && h >= 7 && h <= 19) d.horas.push(h); } else if (seis) d.mm6 += n0(seis.details && seis.details.precipitation_amount);
    if (h >= 11 && h <= 14 && (una || seis)) d.s = ((una || seis).summary || {}).symbol_code || d.s;
  });
  const p = j.properties.timeseries[0], a = p.data.next_1_hours || p.data.next_6_hours || {};
  return { en: Date.now(), ahora: Math.round(p.data.instant.details.air_temperature), s: (a.summary || {}).symbol_code || "", dias };
}
export const climaGuardado = () => (CLIMA && Date.now() - CLIMA.en < 6 * 3600000 ? CLIMA : null);
export function clima() {
  if (CLIMA && Date.now() - CLIMA.en < 45 * 60000) return Promise.resolve(CLIMA);
  return (pidiendo = pidiendo || fetch("https://api.met.no/weatherapi/locationforecast/2.0/compact?" + LUGAR).then(r => { if (!r.ok) throw new Error("clima " + r.status); return r.json(); }).then(j => { CLIMA = leerClima(j); try { localStorage.setItem(CL, JSON.stringify(CLIMA)); } catch (e) { } decir("clima"); return CLIMA; }).finally(() => { pidiendo = null; }));
}
export const dibujoClima = c => DIBUJO(c && c.s);
/** «de 14 a 17 h» a partir de las horas con lluvia */
const tramo = hs => (hs.length ? (hs[hs.length - 1] === hs[0] ? `cerca de las ${hs[0]}:00` : `entre las ${hs[0]}:00 y las ${hs[hs.length - 1] + 1}:00`) : "");
export function fraseClima(c, f = hoy()) {
  const d = c && c.dias[f]; if (!d) return "";
  const mm = d.mm + d.mm6; return `${Math.round(d.min)}° a ${Math.round(d.max)}°, ${mm < .3 ? "sin lluvia" : d.horas.length ? "puede llover " + tramo(d.horas) : mm < 2 ? "quizá alguna llovizna" : "con lluvia probable"}`;
}
/** Citas por fuera entre las 10:30 y las 3, sin lluvia: con este sol el agua se seca sola y marca los vidrios */
const PLENO_SOL = c => { const m = minutos(c.hora || "0:0"); return m < 15 * 60 && m + (n0(c.minutos) || 60) > 10.5 * 60; };
export const consejoSol = (cs, d) => (d && d.mm + d.mm6 < .3 && cs.some(PLENO_SOL) ? "Te toca sol fuerte: pide sombra, trabaja por partes y seca primero los vidrios." : "");
async function verClima(txt) {
  const f = fechaDe(txt).fecha || hoy(); let c; try { c = await clima(); } catch (e) { return { texto: "No pude ver el clima ahora. Revisa tu internet e inténtalo otra vez." }; }
  const d = c.dias[f]; if (!d) return { texto: `Todavía no hay pronóstico para ${cuando(f)}.`, sub: "Puedo ver unos 9 días hacia adelante." };
  const cs = activasDesde(f).filter(x => x.fecha === f), choca = cs.filter(x => d.horas.some(h => h >= Math.floor(minutos(x.hora || "0:0") / 60) && h <= Math.floor((minutos(x.hora || "0:0") + (n0(x.minutos) || 60)) / 60)));
  const otros = Object.keys(c.dias).filter(x => x > f).slice(0, 4);
  return { texto: `${capital(cuando(f))} en Arequipa: ${fraseClima(c, f)}.${f === hoy() ? ` Ahora hay ${c.ahora}°.` : ""}`, sub: choca.length ? `Ojo: la lluvia se cruza con ${choca.length === 1 ? `la cita de ${choca[0]._cliente} (${choca[0].hora})` : `${choca.length} citas`}. Busca un lugar techado o propón otra hora.` : consejoSol(cs, d) || (cs.length ? "No se cruza con tus citas 👌" : ""), animo: choca.length ? "alerta" : "",
    filas: otros.map(x => ({ t: capital(fechaCorta(x)), d: fraseClima(c, x), i: DIBUJO(c.dias[x].s)[0] })), nota: "Clima: MET Norway (CC BY 4.0)", acciones: choca.length === 1 ? [btnDecir("Mover esa cita", "mueve la cita de " + choca[0]._cliente)] : [] };
}

// ---------------------------------------------------------------- temporizadores (el shampoo, el sellado, el secado…)
const CT = "autocare.friday.tiempos"; let T = []; try { T = (JSON.parse(localStorage.getItem(CT) || "[]") || []).filter(x => x.fin > Date.now() - 600000); } catch (e) { }
let pulso = 0, audio = null;
export const tiempos = () => T;
const guardarT = () => { try { localStorage.setItem(CT, JSON.stringify(T)); } catch (e) { } decir("tiempo"); if (T.length && !pulso) pulso = setInterval(latido, 1000); if (!T.length && pulso) { clearInterval(pulso); pulso = 0; } };
export function sonar(veces = 3) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === "suspended") audio.resume();
    for (let i = 0; i < veces; i++) [[880, 0], [1320, .16]].forEach(([hz, d]) => { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .75 + d; o.type = "sine"; o.frequency.value = hz; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.32, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .3); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .32); });
  } catch (e) { }
}
/** Un toquecito corto para «te escucho» y «ya te oí». En silencio no suena. */
export function tic(hz = 740) { if (gusto("voz") === false) return; try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime; o.frequency.value = hz; g.gain.setValueAtTime(.09, t); g.gain.exponentialRampToValueAtTime(.001, t + .12); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .13); } catch (e) { } }
function latido() {
  const ya = T.filter(x => x.fin <= Date.now()); if (!ya.length) { decir("tictac"); return; }
  T = T.filter(x => x.fin > Date.now()); guardarT();
  ya.forEach(x => { if (Date.now() - x.fin > 120000) return; sonar(4); try { navigator.vibrate && navigator.vibrate([300, 150, 300, 150, 500]); } catch (e) { }
    if (document.hidden && "Notification" in window && Notification.permission === "granted" && navigator.serviceWorker) navigator.serviceWorker.ready.then(r => r.showNotification("Tiempo cumplido", { body: x.n || duracion(x.min), icon: "icons/icon-192.png", tag: x.id })).catch(() => { });
    decir("tiempoListo", x); });
}
if (T.length) guardarT();
const nombreT = txt => { const m = txt.match(/\b(?:para|de)\s+(?:el\s+|la\s+|los\s+|las\s+|que\s+)?([a-záéíóúñ][\wáéíóúñ ]{2,30})$/i); return m && !/\b(minutos?|min|horas?|segundos?)\b/i.test(m[1]) ? m[1].trim() : ""; };
let pantalla = null;
export async function noDormir(si) { try { if (si && !pantalla && navigator.wakeLock) { pantalla = await navigator.wakeLock.request("screen"); pantalla.addEventListener("release", () => { pantalla = null; }); } else if (!si && pantalla) { await pantalla.release(); pantalla = null; } } catch (e) { } }
export function ponerTiempo(min, n) { const x = { id: nuevoId(), min, n: n || "", ini: Date.now(), fin: Date.now() + min * 60000 }; T = [...T, x]; guardarT(); if (min <= 45) noDormir(true); return x; }
export function quitarTiempo(id) { T = id ? T.filter(x => x.id !== id) : []; guardarT(); if (!T.length) noDormir(false); }
export const queda = x => { const s = Math.max(0, Math.round((x.fin - Date.now()) / 1000)); return s >= 3600 ? hhmm(s / 60) + " h" : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
function temporizador(txt, n) {
  if (/^(cancela|quita|para|deten|borra|apaga)\b/.test(n)) { if (!T.length) return { texto: "No hay ningún temporizador corriendo." }; quitarTiempo(); return { ok: true, texto: "Temporizador apagado." }; }
  if (/\b(cuanto (le )?(falta|queda)|como va el (temporizador|tiempo))\b/.test(n)) return T.length ? { texto: T.map(x => `${x.n ? capital(x.n) + ": " : "Faltan "}${queda(x)}`).join(" · ") } : null;
  const min = minutosDe(txt) || (n.match(/\b(?:temporizador|timer|cronometro|alarma)\D*(\d{1,3})\b/) || [])[1] || 0;
  if (!min) return { texto: "¿De cuánto tiempo?", opciones: [5, 10, 15, 20, 30].map(m => ({ n: m + " min", v: `temporizador de ${m} minutos` })) };
  const x = ponerTiempo(Number(min), nombreT(txt));
  return { ok: true, texto: `Corriendo: ${duracion(Math.max(1, Math.round(x.min)))}${x.n ? ` · ${x.n}` : ""} ⏱️`, sub: esMovil() ? "Deja la app abierta y te aviso con sonido." : "Te aviso con sonido, aunque estés en otra pantalla de la app.", acciones: [{ n: "Apagarlo", i: "x", f: () => { quitarTiempo(x.id); return { texto: "Apagado." }; } }, "Notification" in window && Notification.permission === "default" && { n: "Avisarme también si salgo", i: "bell", f: async () => { const p = await Notification.requestPermission(); return { texto: p === "granted" ? "Listo: te llega una notificación." : "Está bien, solo sonará aquí." }; } }].filter(Boolean) };
}

// ---------------------------------------------------------------- cuentas rápidas
/** Suma, resta, multiplica, divide y porcentajes, sin eval */
export function calcular(expr) {
  const t = expr.replace(/\s+/g, "").replace(/,(?=\d)/g, "."); let i = 0;
  const num_ = () => { if (t[i] === "(") { i++; const v = sum(); if (t[i] !== ")") throw 0; i++; return pct(v); } if (t[i] === "-") { i++; return -num_(); } const m = t.slice(i).match(/^\d+(\.\d+)?/); if (!m) throw 0; i += m[0].length; return pct(Number(m[0])); };
  const pct = v => { if (t[i] === "%") { i++; return v / 100; } return v; };
  const mul = () => { let v = num_(); while (t[i] === "*" || t[i] === "/") { const o = t[i++], w = num_(); v = o === "*" ? v * w : v / w; } return v; };
  const sum = () => { let v = mul(); while (t[i] === "+" || t[i] === "-") { const o = t[i++], w = mul(); v = o === "+" ? v + w : v - w; } return v; };
  const v = sum(); if (i !== t.length || !isFinite(v)) throw 0; return v;
}
export function cuenta(txt, n, soloVarios) {
  // «3 impecables y 2 express»
  const partes = [...n.matchAll(/\b(\d{1,3}|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s+([a-z ]+?)(?=\s+(?:y|mas|\+)\s+|\s*$)/g)].map(m => ({ k: numeroDe(m[1]), s: serviciosEn(m[2])[0] }));
  if (partes.length && partes.every(p => p.s && p.k) && /^(cuanto|calcula|suma|si hago|si vendo|total)\b/.test(n)) { if (soloVarios && partes.length < 2 && partes[0].k < 2) return null; const total = suma(partes, p => p.k * N.precioBase(p.s)); return { texto: `${partes.map(p => `${p.k} ${p.s.nombre}`).join(" + ")} = ${soles(total)}`, sub: "Con precio de auto o sedán." }; }
  if (soloVarios) return null;
  let e = n.replace(/^(cuanto (es|son|sale|da|seria)|calcula(me)?|suma(me)?|resultado de)\s*/, "").replace(/\bs\/\.?\s*/g, "").replace(/\bsoles?\b/g, "").replace(/\b(mas|y)\b/g, "+").replace(/\bmenos\b/g, "-").replace(/\b(por|x)\b/g, "*").replace(/\b(entre|dividido( entre| por)?)\b/g, "/").replace(/\b(por ciento|porciento)\b/g, "%").replace(/(\d)\s*%\s*de(l)?\s+/g, "$1%*").replace(/×/g, "*").replace(/÷/g, "/").replace(/[a-z]+/g, w => (numeroDe(w) ? String(numeroDe(w)) : w)).trim();
  if (!/^[\d+\-*/().,%\s]+$/.test(e) || !/[+\-*/%]/.test(e)) return null;
  try { const v = calcular(e); return { texto: `${num(v, Number.isInteger(Math.round(v * 100) / 100) ? 0 : 2)}`, sub: e.replace(/\*/g, "×").replace(/\//g, "÷").replace(/\s+/g, " ") + " =", acciones: [{ n: "Copiar", i: "copy", f: () => { copiar(String(Math.round(v * 100) / 100)); return { ok: true, texto: "Copiado." }; } }] }; } catch (x) { return null; }
}

// ---------------------------------------------------------------- lo que toca ahora (sirve para avisar y para «¿qué hago?»)
// Una sola lista ordenada por lo que más pesa: la cita que viene, el cliente que espera respuesta, lo que falta enviar,
// la plata y al final lo que hace crecer (Covey: primero lo importante; Allen: siempre una sola siguiente acción).
export function loQueToca() {
  const out = [], H = hoy(), m = ahoraMin(), v = e => D.puedeVer(e), ed = e => D.puedeEditar(e), pon = x => out.push(x);
  if (v("citas")) {
    const s = siguienteCita(), curso = enCurso();
    if (s && s.fecha === H && !s.ordenId) { const falta = minutos(s.hora || "23:59") - m, quien = primerNombre({ nombre: s._cliente });
      if (s.camino) pon({ k: "llegue:" + s.id, p: 96, i: "play", t: `¿Ya llegaste donde ${quien}?`, d: s._servicios, a: [{ n: "Ya llegué", i: "play", primario: true, f: () => llegue(s) }] });
      else if (falta <= 75) pon({ k: "cita:" + s.id, p: 98, avisa: falta <= 60 && falta > -30, i: "navigation", t: falta > 0 ? `En ${duracion(falta)} te espera ${quien}` : `${quien} te espera desde las ${s.hora}`, d: [s._servicios, s.direccion].filter(Boolean).join(" · "), a: [{ n: "Voy en camino", i: "navigation", primario: true, f: () => camino(s) }, btnDecir("Ver detalles", "siguiente cita")] });
      else pon({ k: "hoy:" + s.id, p: 60, i: "calendar-days", t: `Hoy a las ${s.hora}: ${quien}`, d: s._servicios, a: [btnDecir("Ver detalles", "siguiente cita")] }); }
    if (curso) pon({ k: "orden:" + curso.id, p: 97, i: "droplets", t: `En curso: ${primerNombre({ nombre: curso._cliente })}`, d: `${(curso.pasos || []).filter(p => p.ok).length} de ${(curso.pasos || []).length} pasos`, a: [btnDecir("Cómo va", "¿cómo va el servicio?")] });
    activasDesde(H).filter(c => c.estado === "solicitada").forEach(c => pon({ k: "reserva:" + c.id, p: 95, avisa: true, i: "calendar-check", t: `${primerNombre({ nombre: c._cliente })} reservó por la web`, d: `${capital(cuando(c.fecha, c.hora))} · ${c._servicios || ""}`, a: [ed("citas") && { n: "Confirmar", i: "check", primario: true, f: () => confirmarUna(c) }, btnIr("Ver", "agenda/cita/" + c.id)].filter(Boolean) }));
  }
  if (v("leads")) D.lista("leads").filter(l => l.etapa === "nuevo" && !l.contactadoEn && !l.citaId && l.fecha >= sumarDias(H, -7)).forEach(l => pon({ k: "lead:" + l.id, p: 92, avisa: true, i: "message-circle", t: `${primerNombre(l)} preguntó${l.interes ? " por " + l.interes : ""}`, d: `Por ${l.canal || "la web"}. En la primera hora es cuando más se concreta.`, a: [l.tel && btnWa(l.tel, N.mensaje("respuesta", { nombre: primerNombre(l), interes: l.interes || "", servicio: l.interes || "" }), "Responderle", () => D.cambiar("leads", l.id, { etapa: "contactado", contactadoEn: Date.now() })), btnIr("Ver", "ventas/lead/" + l.id)].filter(Boolean) }));
  try { if (N.soyWhatsapp()) N.bandeja().slice(0, 4).forEach(x => { const c = D.uno("clientes", x.o.clienteId); pon({ k: `msg:${x.o.id}:${x.k}`, p: 88, avisa: true, i: x.i, t: `Falta enviarle a ${primerNombre({ nombre: x.o._cliente })}`, d: x.n, a: [c && c.tel && btnWa(c.tel, N.textoMensaje(x.o, x), "Enviar", () => N.marcarEnviado(x.o, x.k))].filter(Boolean) }); }); } catch (e) { }
  if (D.tengoArea("pagos") && ed("pagos")) { const l = N.pagosPorVerificar(); if (l.length) pon({ k: "verificar:" + l[0].id, p: 80, avisa: true, i: "banknote", t: `${plural(l.length, "cobro")} por verificar`, d: soles(suma(l, "monto")), a: [btnIr("Verificar", "finanzas/verificar", "check")] }); }
  const T_ = D.lista("tareas").filter(t => !t.hecho && t.fecha && (!t.asignadoId || t.asignadoId === yoId()));
  T_.filter(t => t.fecha === H && t.hora && minutos(t.hora) <= m && minutos(t.hora) > m - 90).slice(0, 2).forEach(t => pon({ k: "tarea:" + t.id + H, p: 84, avisa: true, i: "bell", t: t.titulo, d: "Para hoy a las " + t.hora, a: [{ n: "Hecho", i: "check", primario: true, f: () => { D.cambiar("tareas", t.id, { hecho: true, hechoEn: Date.now() }); return { ok: true, animo: "feliz", texto: `Tachado: «${t.titulo}»` }; } }, { n: "En 1 hora", i: "clock", f: () => { const h = hhmm(Math.min(1439, m + 60)); D.cambiar("tareas", t.id, { hora: h }); return { ok: true, texto: `Te lo recuerdo a las ${h}.` }; } }] }));
  const atr = T_.filter(t => t.fecha < H); if (atr.length) pon({ k: "atrasados:" + H, p: 58, i: "list-checks", t: `${plural(atr.length, "pendiente atrasado", "pendientes atrasados")}`, d: atr[0].titulo, a: [btnDecir("Verlos", "mis pendientes"), btnDecir("Pasarlos a mañana", "pasa mis atrasados para mañana")] });
  if (v("pagos")) { const l = N.porCobrar().filter(x => x.o.fecha < H); if (l.length) pon({ k: "cobrar:" + l.length, p: 55, i: "hand-coins", t: `Te deben ${soles(suma(l, x => x.s.saldo))}`, d: plural(l.length, "servicio"), a: [btnDecir("Ver quiénes", "¿quién me debe?")] }); }
  if (v("contenido") && D.tengoArea("marketing")) { const c = D.lista("contenido").filter(x => x.fecha === H && !["publicado"].includes(x.estado))[0]; if (c) pon({ k: "post:" + c.id, p: 50, i: "instagram", t: "Hoy toca publicar", d: c.titulo, a: [btnDecir("Ver qué publicar", "¿qué publico hoy?")] }); }
  if (v("productos")) { const l = N.stockBajo(); if (l.length) pon({ k: "stock:" + l.length, p: 45, i: "package", t: `${plural(l.length, "producto")} por acabarse`, d: l.slice(0, 3).map(x => x.nombre).join(", "), a: [btnDecir("Ver qué comprar", "¿qué falta comprar?")] }); }
  if (v("clientes")) { const l = Array.from(N.perfiles().values()).filter(p => p.seg === "toca").length; if (l) pon({ k: "volver:" + l, p: 42, i: "repeat", t: `A ${plural(l, "cliente")} ya ${l === 1 ? "le" : "les"} toca volver`, d: "Es la venta más fácil", a: [btnDecir("Escribirles", "¿a quién le toca volver?")] }); }
  // una copia al mes fuera de Google, cuando ya hay datos que cuidar
  if (D.esAdmin() && D.lista("clientes").length >= 5) { const b = (D.ajuste("seguridad", {}) || {}).bajada || ""; if (!b || b < sumarDias(H, -35)) pon({ k: "copia:" + H.slice(0, 7), p: 30, i: "shield-check", t: "Baja tu copia del mes", d: "Una fuera de Google, por si acaso", a: [btnIr("Abrir Seguridad", "config/seguridad", "shield-check")] }); }
  return out.sort((a, b) => b.p - a.p);
}
function queHago() {
  const l = loQueToca(); if (!l.length) return { ok: true, texto: `Estás al día, ${jefe()} 🙌`, sub: "Para vender más hoy: sube una historia con el último auto que lavaste y escríbeles a dos conocidos que tengan auto.", acciones: [btnDecir("Dame ideas para publicar", "ideas para publicar"), btnIr("Ver mi plan", "plan/accion")] };
  const x = l[0]; return { texto: `Lo primero: ${x.t}`, sub: x.d, acciones: x.a, filas: l.slice(1, 5).map(y => ({ t: y.t, d: y.d, i: y.i, toca: () => ({ texto: y.t, sub: y.d, acciones: y.a }) })) };
}

// ---------------------------------------------------------------- rutinas del día
const MI_TAREA = t => !t.hecho && (!t.asignadoId || t.asignadoId === yoId());
export async function empezarDia() {
  const H = hoy(), cs = activasDesde(H).filter(c => c.fecha === H), ts = D.lista("tareas").filter(t => MI_TAREA(t) && t.fecha && t.fecha <= H), l = loQueToca(); let c = climaGuardado(); try { c = c || await Promise.race([clima(), new Promise(r => setTimeout(() => r(null), 2500))]); } catch (e) { }
  const nCitas = cs.length ? `tienes ${plural(cs.length, "cita")}, la primera a las ${cs[0].hora}` : "no tienes citas", fr = c && fraseClima(c, H);
  const resv = l.filter(x => x.k.startsWith("reserva:")).length, msj = l.filter(x => x.k.startsWith("msg:") || x.k.startsWith("lead:")).length, meta = METAS_MES[H.slice(0, 7)], van = D.lista("ordenes").filter(o => !o.prueba && o.estado === "entregado" && String(o.fecha).slice(0, 7) === H.slice(0, 7)).length;
  return { animo: "feliz", texto: `${saludoHora()}, ${jefe()}. Hoy, ${fechaLarga(H)}, ${nCitas}.`, lista: [fr && `Clima: ${fr}.`, c && consejoSol(cs, c.dias[H]), ts.length ? `${plural(ts.length, "pendiente")}${ts.some(t => t.fecha < H) ? `, ${ts.filter(t => t.fecha < H).length} de días pasados` : ""}. El primero: ${ts.sort((a, b) => (a.fecha + (a.hora || "99")).localeCompare(b.fecha + (b.hora || "99")))[0].titulo}.` : "Ningún pendiente.", resv && `${plural(resv, "reserva")} por confirmar.`, msj && `${plural(msj, "persona")} esperando que le escribas.`, meta && `Van ${van} de ${meta} servicios en el mes.`].filter(Boolean),
    filas: cs.slice(0, 5).map(x => ({ t: `${x.hora || "—"} · ${x._cliente || "Cliente"}`, d: [x._servicios, x.direccion].filter(Boolean).join(" · "), ir: "agenda/cita/" + x.id })), acciones: [l[0] && l[0].a[0], btnDecir("¿Qué hago primero?", "¿qué hago ahora?"), cs.length > 1 && btnDecir("Ver la ruta", "ruta de hoy", "navigation")].filter(Boolean), nota: fr ? "Clima: MET Norway (CC BY 4.0)" : "" };
}
export function cerrarDia() {
  const H = hoy(), M = sumarDias(H, 1), en = D.lista("ordenes").filter(o => !o.prueba && o.estado === "entregado" && o.fecha === H), pg = D.puedeVer("pagos") ? D.lista("pagos").filter(p => !p.prueba && p.fecha === H) : [], gs = D.puedeVer("gastos") ? D.lista("gastos").filter(p => !p.prueba && p.fecha === H) : [];
  const total = suma(pg, "monto"), por = {}; pg.forEach(p => { por[p.metodo] = (por[p.metodo] || 0) + n0(p.monto); });
  const abiertas = D.lista("ordenes").filter(o => ["recepcion", "proceso", "calidad", "listo"].includes(o.estado)), ts = D.lista("tareas").filter(t => MI_TAREA(t) && t.fecha && t.fecha <= H), man = activasDesde(M).filter(c => c.fecha === M); let env = []; try { env = N.soyWhatsapp() ? N.bandeja() : []; } catch (e) { }
  return { animo: total ? "feliz" : "", texto: `Cierre del ${fechaLarga(H)}: ${plural(en.length, "servicio")} y ${soles(total)} cobrados.`, lista: [total && Object.keys(por).map(k => `${METODOS[k] || k} ${soles(por[k])}`).join(" · ") + ".", gs.length && `Gastos: ${soles(suma(gs, "monto"))}.`, abiertas.length && `Queda abierta la orden de ${abiertas.map(o => primerNombre({ nombre: o._cliente })).join(", ")}.`, env.length && `Falta enviar ${plural(env.length, "mensaje")} a clientes.`, ts.length ? `${plural(ts.length, "pendiente")} sin hacer.` : "Todos tus pendientes hechos ✅", man.length ? `Mañana empiezas a las ${man[0].hora} con ${primerNombre({ nombre: man[0]._cliente })}.` : "Mañana no hay citas todavía."].filter(Boolean),
    acciones: [por.efectivo && btnIr("Cerrar caja", "finanzas/caja", "wallet"), env.length && btnIr("Enviar mensajes", "", "message-circle"), ts.length && btnDecir("Pasar pendientes a mañana", "pasa mis pendientes de hoy para mañana", "arrow-right"), btnDecir("Preparar mañana", "prepara mañana", "calendar-days")].filter(Boolean) };
}
export async function prepararManana() {
  const M = sumarDias(hoy(), 1), cs = activasDesde(M).filter(c => c.fecha === M); let c = climaGuardado(); try { c = c || await Promise.race([clima(), new Promise(r => setTimeout(() => r(null), 2500))]); } catch (e) { }
  const usos = {}; cs.forEach(x => N.consumoDeServicios(N.itemsDeServicios(x.servicios, x.tamano)).forEach(u => { usos[u.productoId] = { n: u.nombre, u: ((usos[u.productoId] || {}).u || 0) + n0(u.usos) }; }));
  const prod = porId(D.lista("productos")), falta = Object.keys(usos).filter(id => { const p = prod[id]; return p && n0(p.stock) * (n0(p.rinde) || 1) < usos[id].u; }).map(id => usos[id].n), ts = D.lista("tareas").filter(t => MI_TAREA(t) && t.fecha === M), fr = c && fraseClima(c, M);
  if (!cs.length) return { texto: `Mañana no tienes citas, ${jefe()}.`, sub: [fr && `Clima: ${fr}.`, ts.length && `${plural(ts.length, "pendiente")} para mañana.`].filter(Boolean).join(" "), acciones: [btnDecir("¿A quién le escribo?", "¿a quién le toca volver?"), btnDecir("Dame ideas para publicar", "ideas para publicar")] };
  const h0 = minutos(cs[0].hora || "09:00") - n0(N.horario().traslado || 30);
  return { texto: `Mañana: ${plural(cs.length, "cita")}. Sal de casa a las ${hhmm(h0)}.`, lista: [fr && `Clima: ${fr}.`, c && consejoSol(cs, c.dias[M]), falta.length ? `Te puede faltar: ${falta.join(", ")}.` : Object.keys(usos).length ? "Tienes productos suficientes para todo." : "", ts.length && `${plural(ts.length, "pendiente")} para mañana.`, "Deja cargando las baterías esta noche."].filter(Boolean), sub: "Recuérdales su cita hoy: así casi nadie se olvida.",
    filas: cs.map(x => { const cli = D.uno("clientes", x.clienteId); return { t: `${x.hora} · ${x._cliente}`, d: [x._servicios, x.direccion].filter(Boolean).join(" · "), wa: cli && cli.tel ? [cli.tel, N.mensaje("recordatorio", N.varsCita(x))] : null, ir: "agenda/cita/" + x.id }; }), nota: fr ? "Clima: MET Norway (CC BY 4.0)" : "" };
}

// ---------------------------------------------------------------- enlaces, redes y contenido
function enlaces(txt, n) {
  const g = N.negocio(), r = g.redes || {}, web = N.webBase(), quiereCopiar = /\b(copia|copiar|copiame|dame|pasame|cual es|comparte)\b/.test(n);
  const E = [[/\b(yape|plin)\b/, g.yape && g.yape.numero, "Yape o Plin"], [/\binstagram|insta\b/, r.ig && "https://instagram.com/" + r.ig, "Instagram"], [/\bfacebook|face\b/, r.fb, "Facebook"], [/\btik ?tok\b/, r.tt && "https://www.tiktok.com/@" + r.tt, "TikTok"], [/\b(google|maps|resenas?)\b/, g.google, "Google"], [/\b(enlaces|todos (mis|los) (links|enlaces))\b/, web + "/enlaces", "página de enlaces"], [/\b(reservas?|agendar|web|pagina|sitio|link|enlace)\b/, web + "/", "web"], [/\bwhatsapp\b/, "https://wa.me/51" + (g.tel || ""), "WhatsApp"]];
  const e = E.find(([re, v]) => re.test(n) && v); if (!e) return null; const [, v, nom] = e, esNum = /^\d+$/.test(v);
  if (quiereCopiar || esNum) { copiar(v); return { ok: true, texto: `Copiado: ${esNum ? telBonito(v) : v.replace(/^https?:\/\/(www\.)?/, "")}`, sub: `Es tu ${nom}. Pégalo donde quieras.`, acciones: esNum ? [] : [{ n: "Abrir", i: "external-link", f: () => { abrir(v); return { quieta: true }; } }] }; }
  return { texto: `Tu ${nom}:`, acciones: [{ n: "Abrir " + nom, i: "external-link", primario: true, f: () => { abrir(v); return { quieta: true }; } }, { n: "Copiar enlace", i: "copy", f: () => { copiar(v); return { ok: true, texto: "Copiado." }; } }] };
}
const IDEAS = [["Antes y después del auto más sucio de la semana", "reel"], ["Tu ruta de hoy en 15 segundos", "reel"], ["Llantas y aros: de opacos a negros profundos", "reel"], ["Qué llevas en el kit para lavar a domicilio", "carrusel"], ["Cada cuánto lavar el auto en Arequipa (polvo y sol)", "carrusel"], ["3 errores que rayan la pintura", "carrusel"], ["Cupos libres de esta semana", "historia"], ["Cuánto demora un Impecable, en cámara rápida", "reel"]];
async function contenido(txt, n) {
  const m = await import("./vistas/contenido.js"), l = D.lista("contenido").filter(x => x.estado !== "publicado").sort((a, b) => String(a.fecha + a.hora).localeCompare(String(b.fecha + b.hora))), c = l.find(x => x.fecha >= hoy()) || l[0];
  if (/\b(ideas?|que subo|no se que)\b/.test(n) || !c) { const k = Math.floor(Date.now() / 86400000) % IDEAS.length, tres = [0, 1, 2].map(i => IDEAS[(k + i * 3) % IDEAS.length]); return { texto: "Tres ideas para hoy:", filas: tres.map(([t, f]) => ({ t, d: f, i: f === "carrusel" ? "layout-grid" : f === "historia" ? "circle-dot" : "play", toca: () => { const tx = m.textoSugerido(f === "historia" ? "oferta" : f === "carrusel" ? "educativo" : "antesdespues", { titulo: t }); return { texto: t, mensaje: tx, sub: "Usa fotos tuyas: lo real vende más. Tapa las placas.", acciones: [{ n: "Copiar texto", i: "copy", primario: true, f: () => { copiar(tx); return { ok: true, texto: "Copiado." }; } }, { n: "Guardar en el calendario", i: "calendar-plus", f: () => { D.guardar("contenido", { fecha: hoy(), hora: "19:00", titulo: t, pilar: f === "carrusel" ? "educativo" : "antesdespues", formato: f, estado: "idea", redes: ["instagram", "tiktok"], caption: tx }); return { ok: true, texto: "Guardada para hoy a las 7 p. m." }; } }] }; } })), acciones: [btnIr("Ver el calendario", "contenido", "calendar-days")] }; }
  const tx = c.caption || m.textoSugerido(c.pilar, c); return { texto: `${c.fecha === hoy() ? "Hoy toca" : capital(cuando(c.fecha)) + " toca"}: ${c.titulo}`, sub: [c.formato, c.hora && "a las " + c.hora, ((ESTADOS.contenido || {})[c.estado] || {}).n].filter(Boolean).join(" · "), mensaje: tx, acciones: [{ n: "Copiar texto", i: "copy", primario: true, f: () => { copiar(tx); return { ok: true, texto: "Copiado." }; } }, btnIr("Abrir el calendario", "contenido", "calendar-days"), btnDecir("Dame otras ideas", "ideas para publicar")] };
}

// ---------------------------------------------------------------- qué se hace con un texto que escribió
/** Los botones de una respuesta pensada: copiar, dejarla en el calendario de contenido o mandarla por WhatsApp. */
export function paraUsar(frase, texto) {
  const n = norm(frase), red = /\b(posts?|publicacion|publicaciones|caption|guion|guiones|reels?|historias?|instagram|insta|tik ?tok|facebook|anuncios?|video|sorteo|concurso|volante)\b/.test(n), men = !red && /\b(mensajes?|whatsapp|estado|invitar|invitacion|carta|respuesta|responde|respondo|contesto|digo|decirle|escribirle|pido|pedirle|disculpa|disculpas)\b/.test(n), l = [{ n: "Copiar", i: "copy", primario: true, f: () => { copiar(texto); return { ok: true, texto: "Copiado. Pégalo donde quieras." }; } }];
  if (red && D.puedeEditar("contenido")) l.push({ n: "Guardar en el calendario", i: "calendar-days", f: () => {
    const lleno = f => D.lista("contenido").some(c => c.fecha === f && c.estado !== "publicado"); let f = sumarDias(hoy(), 1); for (let i = 0; i < 30 && lleno(f); i++) f = sumarDias(f, 1);
    const c = D.guardar("contenido", { fecha: f, hora: "19:00", titulo: capital(texto.split(/[\n.!?]/)[0].slice(0, 60).trim() || "Idea de FRIDAY"), pilar: /antes y despues/.test(n) ? "antesdespues" : /\b(promo|promocion|oferta|descuento|sorteo|precio)/.test(n) ? "oferta" : "educativo", formato: /\b(guion|guiones|reels?|video|tik ?tok)\b/.test(n) ? "reel" : /\bhistorias?\b/.test(n) ? "historia" : "post", estado: "idea", redes: /\btik ?tok\b/.test(n) ? ["tiktok"] : ["instagram", "facebook"], caption: texto, origen: "friday" });
    return { ok: true, animo: "feliz", texto: `Guardado para ${cuando(f)}, a las 7 p. m.`, sub: "Es una idea: ponle tu foto y prográmala cuando te guste.", acciones: [btnIr("Abrirlo", "contenido/" + c.id, "calendar-days"), { n: "Deshacer", i: "rotate-ccw", f: () => { D.borrar("contenido", c.id); return { texto: "Listo, lo quité del calendario." }; } }] }; } });
  if (men) l.push({ n: "Enviar por WhatsApp", i: "message-circle", f: () => { abrir("https://wa.me/?text=" + encodeURIComponent(texto)); return { ok: true, texto: "Te abrí WhatsApp: elige a quién y envíalo 📲" }; } });
  if (red || men || /\b(frases?|nombres?|eslogan|slogan|textos?|promo|promocion|ideas?)\b/.test(n)) l.push(btnDecir("Otra versión", "otra versión, diferente"));
  return l;
}

// ---------------------------------------------------------------- preguntas sobre el negocio
function dato(txt, n) {
  if (/\bcuantos clientes\b/.test(n)) { const l = D.lista("clientes").filter(c => !c.prueba && c.estado !== "inactivo"), mes = l.filter(c => String(c.alta || "") >= inicioMes(hoy())).length; return { texto: `Tienes ${plural(l.length, "cliente")}.`, sub: mes ? `${mes} ${mes === 1 ? "llegó" : "llegaron"} este mes.` : "", acciones: [btnIr("Ver clientes", "clientes", "users")] }; }
  if (/\b(mejor(es)? clientes?|quien (me )?(compra|gasta) mas)\b/.test(n)) { const l = Array.from(N.perfiles().entries()).filter(([, p]) => p.gasto > 0).sort((a, b) => b[1].gasto - a[1].gasto).slice(0, 5); return l.length ? { texto: "Los que más te han comprado:", filas: l.map(([id, p]) => ({ t: nombreDe(D.uno("clientes", id)), d: `${soles(p.gasto)} · ${plural(p.visitas, "visita")}`, i: "crown", ir: "clientes/" + id })) } : { texto: "Todavía no hay ventas entregadas para comparar." }; }
  if (/\b(mas (vendo|vendido|vendemos|piden|pedido|se vende)|servicio estrella)\b/.test(n)) { const k = {}; D.lista("ordenes").filter(o => !o.prueba && o.estado === "entregado").forEach(o => (o.items || []).forEach(i => { k[i.nombre] = (k[i.nombre] || 0) + (n0(i.cant) || 1); })); const l = Object.keys(k).sort((a, b) => k[b] - k[a]).slice(0, 5); return l.length ? { texto: `Lo que más piden: ${l[0]}.`, filas: l.map(x => ({ t: x, d: plural(k[x], "vez", "veces"), i: "chart-column" })) } : { texto: "Todavía no hay servicios entregados para comparar." }; }
  if (/\bque hora es\b/.test(n)) return { texto: `Son las ${hhmm(ahoraMin())}.` };
  if (/\bque (dia|fecha) (es|estamos)\b|^fecha de hoy$/.test(n)) return { texto: `Hoy es ${fechaLarga(hoy())}.` };
  if (/\bcuanto falta para\b/.test(n)) { const a = Number(hoy().slice(0, 4)), nav = a + "-12-25", f = fechaDe(txt).fecha || (/navidad/.test(n) ? (nav < hoy() ? a + 1 + "-12-25" : nav) : /ano nuevo/.test(n) ? a + 1 + "-01-01" : ""); if (f) { const d = diasEntre(hoy(), f); return { texto: d === 0 ? "¡Es hoy! 🎉" : `${d === 1 ? "Falta" : "Faltan"} ${plural(d, "día")}.` }; } }
  return null;
}

// ---------------------------------------------------------------- sus propios ajustes
const ajuste = (k, v, texto, sub) => { gusto(k, v); return { ok: true, texto, sub }; };
export const MAS = [
  { id: "tiempo", si: n => /\b(temporizador|cronometro|timer|cuenta regresiva)\b/.test(n) && !/\b(orden|servicio)\b/.test(n) || (/^(pon|ponme|inicia|cuenta|dame|avisame en|avisame dentro de|marca|cronometra)\b/.test(n) && minutosDe(n) > 0 && !/\b(cita|reserva|soles|precio)\b/.test(n)) || (T.length > 0 && /\bcuanto (le )?(falta|queda)$/.test(n)), f: temporizador },
  { id: "recordaren", si: n => /^(recuerdame|avisame)\b/.test(n) && /\b(en|dentro de) (\d+|un|una|dos|tres|cinco|diez|quince|veinte|treinta|media)\b/.test(n) && minutosDe(n) > 0 && minutosDe(n) <= 180, f: txt => { const min = minutosDe(txt), que = capital(txt.replace(/^(recu[eé]rdame|av[ií]same)\s*/i, "").replace(/\b(en|dentro de)\s+(\d+|un|una|dos|tres|cinco|diez|quince|veinte|treinta|media)\s*(horas?|minutos?|min)?(\s+y\s+(media|cuarto))?\s*/i, "").replace(/^(que|de|para)\s+/i, "").trim()) || "Tu recordatorio"; ponerTiempo(min, que); const r = guardarNota({ fecha: hoy(), hora: hhmm(ahoraMin() + min), titulo: que }); return { ok: true, texto: `Te aviso en ${duracion(Math.round(min))}: «${que}» ⏰`, sub: "Suena aquí si tienes la app abierta. También quedó en tus pendientes.", acciones: [{ n: "Deshacer", i: "rotate-ccw", f: () => { quitarTiempo(T.length ? T[T.length - 1].id : ""); D.borrar("tareas", r); return { texto: "Deshecho." }; } }] }; } },
  { id: "empezardia", si: n => /^(empecemos|empezamos|empezar|comencemos|arranquemos|arrancamos|iniciemos|iniciar|inicia|empieza)( con)?( el| mi)? dia\b/.test(n) || /^(ponme al dia|dame el resumen( del dia)?|resumen del dia|reporte( del dia)?|informe del dia|novedades|que hay de nuevo|que novedades)\b/.test(n) || /^buenos dias$/.test(n), f: empezarDia },
  { id: "cerrardia", si: n => /^(cierra|cerrar|cerremos|cerramos|terminemos|terminamos|termina|acabemos|fin)( de| del| el| con el)?( el)? dia\b/.test(n) || /^(resumen de hoy|como me fue hoy|como nos fue hoy|ya termine por hoy|terminamos por hoy)\b/.test(n), f: cerrarDia },
  { id: "preparar", si: n => /^(prepara|preparar|preparame|alista|alistar|organiza|organizar|preparemos)( me)?( el dia de| lo de| todo para| para)? manana\b/.test(n), f: prepararManana },
  { id: "quehago", si: n => /^(que hago|que hacemos|que me toca|por donde (empiezo|empezamos)|que sigue|que falta|que es lo (mas importante|primero|urgente)|que tengo que hacer|en que me enfoco|hay algo (nuevo|pendiente|urgente))( ahora| hoy| primero| despues)?( hacer)?$/.test(n) || /\bvender mas\b/.test(n), f: queHago },
  { id: "clima", si: n => /\b(clima|pronostico|llover|lluvia|lluvias|llueve|llovera|temperatura|va a hacer (sol|frio|calor)|hara (sol|frio|calor)|que tiempo (hace|hara))\b/.test(n) && !/^(anota|recuerda|apunta|escribe)/.test(n), f: verClima },
  { id: "cuenta", si: n => /^(cuanto (es|son|da|seria)|calcula|calculame|suma|sumame|si hago|si vendo|resultado de)\b/.test(n) || /^[\d\s+\-*/x().,%]+$/.test(n) && /\d\s*[+\-*/x%]\s*\d/.test(n) || /^\d+ ?% de /.test(n), f: cuenta },
  { id: "dato", si: n => /\b(cuantos clientes|mejor(es)? clientes?|(compra|gasta) mas|mas (vendo|vendido|vendemos|piden|pedido|se vende)|servicio estrella|que hora es(?! (buena|mejor|ideal|recomendable))|que (dia|fecha) (es|estamos)(?! (bueno|mejor|ideal|recomendable))|cuanto falta para)\b/.test(n) && !/\bmeta\b/.test(n), f: dato },
  { id: "contenido", si: n => /\b(que (publico|publicamos|subo|posteo|toca publicar)|ideas? (para|de) (publicar|contenido|subir|instagram|tiktok|redes|posts?|historias?|reels?))\b/.test(n), f: contenido },
  { id: "enlaces", si: n => /^(abre|abrir|abreme|copia|copiar|copiame|dame|pasame|cual es|comparte|ve a|entra a|ver)\b.*\b(instagram|insta|facebook|face|tik ?tok|google|maps|web|pagina|sitio|link|enlace|enlaces|yape|plin|whatsapp)\b/.test(n) && !/\b(configuracion|ajustes|fotos|horario|datos)\b/.test(n), f: enlaces },
  // tu seguridad
  { id: "robo", si: n => /\b(me (han )?rob(aron|ado)|robaron (mi|el)|me asaltaron|me quitaron|perdi|perdimos|se me (perdio|cayo)|se perdio|extravie|no encuentro)\b.*\b(celular|celu|cel|fono|telefono|movil|iphone|laptop|lap|mac|compu|computadora|equipo|ipad|tablet)\b|^me asaltaron\b/.test(n), f: () => ({ animo: "alerta", texto: `Tranquilo, ${jefe()}. Hagamos esto ahora:`, lista: ["En Seguridad, toca ese equipo y elige «Se perdió o me lo robaron»: borra lo que tenía guardado y desconecta su Telegram.", "Cambia tu clave en Mi cuenta.", "Bloquéalo desde «Buscar» (iPhone) o «Encontrar mi dispositivo» (Android).", "Llama a tu operador por el chip y a tu banco por Yape o Plin."], acciones: [btnIr("Abrir Seguridad", "config/seguridad", "shield-check"), { n: "Buscar mi iPhone", i: "external-link", f: () => { abrir("https://www.icloud.com/find"); return { quieta: true }; } }, { n: "Buscar mi Android", i: "external-link", f: () => { abrir("https://www.google.com/android/find"); return { quieta: true }; } }] }) },
  { id: "bloquear", si: n => /^(bloquea(te|la|r)?|cierra con (llave|candado)|ponte el candado|pon el candado|candado)( (la app|todo|esto|ya|ahora))*$/.test(n), f: async () => { const C = await import("./candado.js"); if (C.activo()) { setTimeout(() => C.bloquear(), 350); return { ok: true, texto: "Cerrado con candado 🔒" }; } return { texto: "Todavía no tienes el candado encendido en este equipo.", sub: "Se abre con tu huella o tu rostro. Se enciende una vez.", acciones: [btnIr("Encenderlo", "config/seguridad", "shield-check")] }; } },
  { id: "huella", si: n => /\b(huella|face ?id|touch ?id|mi rostro|mi cara|candado)\b/.test(n), f: async () => { const C = await import("./candado.js"), ab = n => btnIr(n, "config/seguridad", "shield-check"); return C.activo() ? { texto: `En este equipo ya te la pido, ${jefe()} 🔒`, sub: `Vuelvo a pedirla si dejas la app ${C.minutosCandado() >= 60 ? "1 hora" : plural(C.minutosCandado(), "minuto")}. Para cerrarla ya, dime «bloquea la app».`, acciones: [ab("Cambiarlo")] } : { texto: "Se enciende una vez en cada equipo, en Seguridad.", sub: "Tu huella o tu rostro nunca salen de tu equipo. Si fallan, entras con tu clave.", acciones: [ab("Encenderlo")] }; } },
  { id: "hackeo", si: n => /\b(me|nos) (han )?(hackearon|hackeado|hackeo)\b|\balguien (entro|se metio|esta usando)\b.*\b(app|cuenta)\b|\b(entraron|se metieron) a (mi|la) (app|cuenta)\b/.test(n), f: () => ({ animo: "alerta", texto: `Vamos a cerrarle la puerta, ${jefe()}. En este orden:`, lista: ["Cambia tu clave en Mi cuenta: se cierran todos los demás equipos.", "En Seguridad, revisa la lista y cierra lo que no reconozcas.", "Cambia la clave de tu Gmail y activa los dos pasos: con ese correo se recupera todo lo demás.", "Si ves citas, cobros o clientes cambiados, no los corrijas todavía: hay copias para comparar."], acciones: [btnIr("Cambiar mi clave", "config/cuenta", "shield-check"), btnIr("Abrir Seguridad", "config/seguridad", "shield-check")] }) },
  { id: "essegura", si: n => /\b((es|esta|estoy) (muy |tan )?segur[oa]\b.*\bapp|app (es|esta) segura|que tan segur[oa]|estamos seguros|(nos|me) pueden hackear)\b/.test(n) || /^(haz |has |hazme |corre |ver |mira )?(una |la |tu )?(revision|auditoria|chequeo)( completa)? de seguridad$/.test(n), f: async () => { const g = ((D.ajuste("seguridad", {}) || {}).cuentas || {}).google;
    // la revisión de los 19 puntos: si la última es de hoy se cuenta esa; si no, se hace en este momento
    if (D.esAdmin()) try { const { api } = await import("./api.js"); let r = (await api("revision", {}, { espera: 60000 })).revision; if (r && Date.now() - r.en > 12 * 3600000) r = (await api("revision", { ahora: true }, { espera: 90000 })).revision;
      if (r) { const malos = r.puntos.filter(x => x.ok === 0), T = r.puntos.length; return { ok: !malos.length, animo: malos.length ? "alerta" : "feliz", texto: malos.length ? `${r.bien} de ${T} puntos bien. ${malos.length === 1 ? "Este necesita tu atención:" : "Estos necesitan tu atención:"}` : r.bien === T ? `Sí, ${jefe()}: los ${T} puntos de seguridad están bien.` : `${r.bien} de ${T} puntos bien. Los otros no los pude mirar esta vez.`, lista: malos.length ? malos.slice(0, 4).map(x => x.d) : undefined,
        sub: malos.length ? "" : "Tu página, tu app y tu servidor. Lo repito cada mañana y te aviso solo si algo falla." + (g ? "" : " Lo que sigue solo lo puedes hacer tú: los dos pasos en tu Google."), acciones: [btnIr("Ver los " + T + " puntos", "config/seguridad", "shield-check"), btnDecir("¿Quién está conectado?")] }; } } catch (e) { }
    return { texto: `Tus datos viven en tu propia cuenta de Google y solo entra quien tiene usuario y clave, ${jefe()}.`, sub: g ? "Tu Google ya tiene los dos pasos. Mira cada cierto tiempo qué equipos están abiertos." : "Lo que más la protege ahora solo lo puedes hacer tú: activar los dos pasos en ese Google.", acciones: [btnIr("Abrir Seguridad", "config/seguridad", "shield-check"), btnDecir("¿Quién está conectado?")] }; } },
  { id: "copia", si: n => /\b(copia(s)? de seguridad|respaldo|respalda|respaldar|backup)\b/.test(n) || /^(guarda|haz|hazme|saca|sacame)\b.*\bcopia\b.*\b(todo|datos|app|informacion|negocio|drive)\b/.test(n), f: async t => {
    const ab = btnIr("Ver mis copias", "config/seguridad", "shield-check"); if (!D.esAdmin()) return { texto: "Las copias las saca quien administra la app." };
    if (/\b(donde|cuando|cual|ver|tengo|hay)\b/.test(norm(t))) return { texto: "Tus copias están en tu Google Drive: AUTOCARE → Respaldos.", acciones: [ab] };
    const { api } = await import("./api.js"); await api("respaldoDrive", {}, { espera: 120000 }); return { ok: true, texto: "Copia completa guardada en tu Drive ✅", sub: "Está en AUTOCARE → Respaldos.", acciones: [ab] }; } },
  { id: "cerrarotros", si: n => /\b(cierra|cerrar|cierrame|saca|desconecta|desconectar)\b.*\b(otros|otras|demas|todos los|todas las|todas)\b/.test(n) && /\b(sesion|sesiones|equipos?|celulares|app|cuenta)\b/.test(n), f: () => ({ texto: "¿Cierro la app en tus otros equipos?", sub: "Solo queda abierta aquí. En los demás tendrás que poner tu clave otra vez.", acciones: [{ n: "Sí, cerrarlos", primario: true, f: async () => { const { api } = await import("./api.js"); try { await api("cerrarSesiones", { uid: yoId() }); return { ok: true, texto: "Listo: solo quedó abierto este equipo 🔒" }; } catch (e) { return { animo: "alerta", texto: "No pude cerrarlos desde aquí.", sub: "Cambia tu clave en Mi cuenta: con eso se cierran los demás.", acciones: [btnIr("Ir a Mi cuenta", "config/cuenta", "shield-check")] }; } } }, { n: "No", f: () => ({ texto: "Todo sigue igual 👌" }) }] }) },
  { id: "seguridad", si: n => /\b(quien(es)? esta(n)? conectad[oa]s?|quien(es)? (tiene|tienen|usa|usan|abrio|entro)\b.*\b(app|cuenta)|equipos? (conectados?|con la app)|donde (tengo|esta) abierta|sesiones abiertas|(mi|la|ver) seguridad)\b|^((abre|ve a|ir a|llevame a|muestrame) (la )?)?seguridad$/.test(n), f: async () => {
    const { api } = await import("./api.js"), ab = btnIr("Abrir Seguridad", "config/seguridad", "shield-check"); let r = null; try { r = await api("sesiones", {}, { espera: 15000 }); } catch (e) { return { texto: "Todo lo de tu seguridad está en una sola pantalla.", sub: "Equipos conectados, bloqueo con huella, copias y tus claves.", acciones: [ab] }; }
    const l = r.sesiones || []; if (!l.length) return { texto: "Todo lo de tu seguridad está en una sola pantalla.", sub: "Equipos conectados, bloqueo con huella, copias y tus claves.", acciones: [ab] };
    const hace = ms => { const m = Math.round((Date.now() - ms) / 60000); return m < 3 ? "ahora" : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${plural(Math.round(m / 1440), "día")}`; };
    return { texto: `La app está abierta en ${plural(l.length, "equipo")}.`, filas: l.slice(0, 6).map(x => ({ t: x.equipo || "Equipo sin nombre", d: [x.nombre, x.esta ? "es este" : "se usó " + hace(x.visto)].filter(Boolean).join(" · "), i: "shield-check", ir: "config/seguridad" })), sub: "¿Alguno no te suena? Ciérralo y cambia tu clave.", acciones: [ab] }; } },
  // cómo quieres que se porte
  { id: "voz", si: n => /^(activa|prende|enciende|quiero|pon) (la |tu )?voz\b|^(voz|habla|hablame|quiero que hables|contestame hablando|lee(me)? (tus )?respuestas)$/.test(n), f: () => ajuste("voz", true, `Listo, ${jefe()}: ahora siempre te contesto hablando 🔊`, "Para callarme: «silencio».") },
  { id: "silencio", si: n => /^(silencio|callate|calla|no hables|apaga (la |tu )?voz|quita (la |tu )?voz|sin voz|shh+|modo silencio)\b/.test(n), f: () => { try { speechSynthesis.cancel(); } catch (e) { } gusto("libre", false); return ajuste("voz", false, "Me callo. Sigo aquí por escrito 🤐"); } },
  { id: "libre", si: n => /^(manos libres|modo manos libres|activa manos libres|conversemos|hablemos|modo conversacion)\b/.test(n), f: () => { if (gusto("voz") === false) gusto("voz", "auto"); gusto("libre", true); decir("escuchar"); return { ok: true, texto: "Manos libres: te escucho después de cada respuesta 🎙️", sub: "Para terminar di «eso es todo»." }; } },
  { id: "finlibre", si: n => /^(eso es todo|nada mas|ya no|deja de escuchar|para de escuchar|termina(r)? manos libres|chau|adios|hasta luego|nos vemos)\b/.test(n), f: () => { gusto("libre", false); decir("callar"); return { texto: uno([`Aquí estaré, ${jefe()} 👋`, `Cuando quieras, ${jefe()} 😎`]), fin: true }; } },
  { id: "sigueme", si: n => /^(sigueme|siguenos|acompaname|ven|ven conmigo|vente|ven aqui)$/.test(n), f: () => { gusto("sigue", true); return esMovil() ? { ok: true, texto: "Voy contigo por toda la app 🫡", sub: "En la laptop, además, sigo a tu mouse y puedo salir a la pantalla." } : { ok: true, texto: "¡Voy detrás de ti! Mueve el mouse 🫡", sub: "Para que me quede quieta: «quédate ahí»." }; } },
  { id: "quieta", si: n => /^(quedate (ahi|quieta|aqui)|no me sigas|deja de seguirme|quieta|ya no me sigas)\b/.test(n), f: () => ajuste("sigue", false, "Me quedo quieta en mi esquina 🫡") },
  { id: "fuera", si: n => /^(sal|salte|ven) (a la pantalla|al escritorio|de la app|del navegador|afuera|fuera)\b|^(ventana flotante|modo flotante|siempre visible|quiero verte siempre)$/.test(n), f: () => { decir("fuera"); return { quieta: true }; } },
  { id: "nomolestar", si: n => /^(no me (molestes|interrumpas|avises)|no molestar|modo concentracion|dejame trabajar)\b/.test(n), f: () => ajuste("avisa", false, "Entendido: no te interrumpo.", "Para que te avise otra vez: «avísame de todo».") },
  { id: "avisar", si: n => /^(avisame de todo|vuelve a avisarme|puedes avisarme|avisame cuando pase algo)\b/.test(n), f: () => ajuste("avisa", true, "Perfecto: te aviso cuando haya reservas, mensajes o citas cerca 🔔") },
  { id: "trato", si: n => /^(llamame|dime|puedes llamarme) (jefe|jefa|sebas|sebastian|jime|jimena|senor|senora|patron|patrona|capitan|capitana|don \w+|dona \w+)$/.test(n), f: (t, n) => { const v = n.replace(/^(llamame|dime|puedes llamarme) /, ""); gusto("trato", /^(jefe|jefa|patron|patrona|capitan|capitana|senor|senora)$/.test(v) ? ({ senor: "señor", senora: "señora", patron: "patrón", capitan: "capitán" }[v] || v) : capital(v)); return { ok: true, texto: `Hecho, ${trato()} 😎` }; } }
];
