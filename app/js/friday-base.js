// AUTOCARE · FRIDAY: lo que comparten todas sus partes (cómo habla, fechas y horas en español, buscar clientes y lugares).
import * as D from "./datos.js";
import * as N from "./negocio.js";
import { itemsNav, puedeRuta } from "./app.js";
import { METODOS } from "./esquema.js";
import { hoy, sumarDias, diaSemana, norm, nombreDe, telBonito, telNorm, primerNombre, fechaLarga, horaDe, hhmm, minutos } from "./util.js";

// ---------------------------------------------------------------- cómo se avisan sus partes entre sí
// El cuerpo (el logo vivo), la conversación, la voz y los temporizadores no se conocen: se hablan por aquí.
const oyentes = new Set();
export function alOir(f) { oyentes.add(f); return () => { oyentes.delete(f); }; }
export const hayOyentes = () => oyentes.size > 0;
export function decir(tipo, datos) { oyentes.forEach(f => { try { f(tipo, datos || {}); } catch (e) { console.error(e); } }); }
/** El ánimo que muestra el logo: tranquila, oye, piensa, habla, feliz, alerta o duerme */
export let animoActual = "tranquila";
let tAnimo = 0;
export function animo(a, ms) {
  clearTimeout(tAnimo); animoActual = a || "tranquila"; decir("animo", { a: animoActual });
  if (ms) tAnimo = setTimeout(() => { animoActual = "tranquila"; decir("animo", { a: animoActual }); }, ms);
}

/** ¿En este aparato hay una IA que se pueda prender? Lo averigua friday-cerebro.js; así no ofrece lo que aquí no puede hacer. */
export const IA = { posible: false };

// ---------------------------------------------------------------- gustos de cada aparato
// Se guardan en el celular o la laptop, no en la hoja: en la laptop puede hablar y en el celular ir callada.
const CLAVE = "autocare.friday";
// voz: "auto" = si le hablas, te contesta hablando; si le escribes, te contesta por escrito. true = siempre. false = nunca.
const DE_FABRICA = { voz: "auto", libre: false, siempre: false, sigue: false, avisa: true, nube: true, lado: "der", alto: null, velocidad: 1.05, nombreVoz: "" };
let G = null;
export function gustos() {
  if (!G) { try {
    const g = JSON.parse(localStorage.getItem(CLAVE) || "{}");
    if (!g.v) { delete g.nube; g.v = 2; }   // 29 dic 2026: la IA viene prendida. Antes cada aparato guardaba «apagada» aunque nadie lo hubiera elegido; desde aquí, si la apagas, se respeta.
    G = Object.assign({}, DE_FABRICA, g);
  } catch (e) { G = Object.assign({}, DE_FABRICA, { v: 2 }); } }
  return G;
}
export function gusto(k, v) {
  gustos(); if (v === undefined) return G[k];
  G = Object.assign({}, G, { [k]: v }); try { localStorage.setItem(CLAVE, JSON.stringify(G)); } catch (e) { }
  decir("gusto", { k, v }); return v;
}

// ---------------------------------------------------------------- su forma de hablar
// Cercana, con humor ligero y trato de jefe o jefa: quien usa la app manda y FRIDAY ayuda. Primero va el dato y después
// la gracia, para que el chiste nunca tape lo que se pidió (Nielsen: hablar el idioma del usuario, sin estorbar).
// Las frases cambian cada vez, para que no suene a máquina.
let dicho = "";   // para no repetir dos veces seguidas la misma frase
export const uno = l => { const q = l.length > 1 ? l.filter(x => x !== dicho) : l; return (dicho = q[Math.floor(Math.random() * q.length)]); };
/** «jefe» o «jefa»: lo que tenga el usuario en «trato» o, si no hay, por su primer nombre. */
export function trato(u) {
  if (!u && gustos().trato) return gustos().trato;
  u = u || D.yo() || {};
  if (u.trato === "jefe" || u.trato === "jefa") return u.trato;
  const n = norm(primerNombre(u));
  return /a$/.test(n) && !["luca", "nicola", "joshua", "elia"].includes(n) ? "jefa" : "jefe";
}
export const jefe = () => trato();
export const Jefe = () => { const t = trato(); return t.charAt(0).toUpperCase() + t.slice(1); };
export const nombreYo = () => primerNombre(D.yo() || {});
export function saludoHora() { const h = new Date().getHours(); return h < 5 ? "Buenas noches" : h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches"; }
// La meta de servicios de cada mes (la del plan de diciembre a marzo; la misma que usa el piloto)
export const METAS_MES = { "2026-12": 15, "2027-01": 15, "2027-02": 15, "2027-03": 20 };
export const CHISTES = [
  "¿Qué le dijo la espuma al auto? «Tranquilo, yo te cubro». 🫧",
  "Dicen que la plata no crece en los árboles… por eso lavamos autos. 🌳🚗",
  "Mi auto favorito es el del cliente que paga al toque. 😎",
  "El polvo de freno y yo nos parecemos: los dos nos pegamos. Él a los aros, yo a mis jefes. 😅",
  "Un cliente preguntó si el Impecable incluye volar. No, pero el auto queda listo para despegar. ✈️",
  "¿Cuál es el auto más limpio de Arequipa? El próximo que atiendan ustedes. 🏆",
  "Intenté lavar un auto solo con buenas intenciones… quedó igual. Mejor shampoo y cera. 🧽"
];
export const misAtrasadas = () => { const H = hoy(), yo = (D.yo() || {}).id; return D.lista("tareas").filter(t => !t.hecho && t.fecha && t.fecha < H && (!t.asignadoId || t.asignadoId === yo)).length; };
export const citasDe = f => D.lista("citas").filter(c => c.fecha === f && !/cancel|anul/.test(c.estado || "")).length;
/** La frase corta que dice el botón flotante al abrir la app (una vez por sesión). */
export function saludoCorto() {
  const atr = misAtrasadas(), c = citasDe(hoy()), j = jefe();
  if (atr) return `${Jefe()}, tienes ${atr} ${atr === 1 ? "pendiente atrasado" : "pendientes atrasados"} 👀`;
  if (c) return `${saludoHora()}, ${j}. Hoy hay ${c} ${c === 1 ? "cita" : "citas"} 🚗`;
  return uno([`${saludoHora()}, ${j}. ¿En qué te ayudo? 😎`, `¿Anoto algo, ${j}? Aquí estoy ✍️`, `Si me necesitas, toca aquí, ${j} 🤖`]);
}
export function resumenHoy() {
  const H = hoy(), yo = (D.yo() || {}).id, c = citasDe(H);
  const p = D.lista("tareas").filter(t => !t.hecho && t.fecha && t.fecha <= H && (!t.asignadoId || t.asignadoId === yo)).length;
  if (!c && !p) return "Hoy no tienes nada agendado: buen día para conseguir clientes.";
  return "Hoy tienes " + [c && `${c} ${c === 1 ? "cita" : "citas"}`, p && `${p} ${p === 1 ? "pendiente" : "pendientes"}`].filter(Boolean).join(" y ") + ".";
}

// ---------------------------------------------------------------- fechas y horas en español
const DIAS = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "setiembre", "octubre", "noviembre", "diciembre"];
/** Saca la fecha de una frase. Devuelve { fecha, resto } con la frase ya sin esa parte. */
export function fechaDe(txt) {
  const H = hoy(); let t = " " + txt + " ", fecha = "", m;
  const quita = re => { t = t.replace(re, " "); };
  const n = norm(txt);
  const sinTurno = n.replace(/\b(por|en|de|a) la manana\b/g, " ");   // «por la mañana» es una parte del día, no el día siguiente
  const quitaManana = () => { let hecho = false; t = t.replace(/(\b(?:por|en|de|a)\s+la\s+)?(\bpara\s+)?\bma[ñn]ana\b/gi, (todo, turno) => turno || hecho ? todo : (hecho = true, " ")); };
  const MES_RE = "enero|febrero|marzo|abril|mayo|junio|julio|agosto|setiembre|septiembre|octubre|noviembre|diciembre";
  if ((m = n.match(new RegExp("\\b(\\d{1,2}) de (" + MES_RE + ")\\b"))) && Number(m[1]) >= 1 && Number(m[1]) <= 31) {
    const mes = MESES.indexOf(m[2] === "septiembre" ? "setiembre" : m[2]) + 1, a = Number(H.slice(0, 4));
    let f = a + "-" + String(mes).padStart(2, "0") + "-" + String(m[1]).padStart(2, "0"); if (f < H) f = (a + 1) + f.slice(4);
    fecha = f; quita(new RegExp("(?:\\bpara\\s+)?(?:\\b(?:el|este)\\s+)?(?:(?:lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)\\s+)?\\d{1,2}\\s+de\\s+(?:" + MES_RE + ")(?:\\s+de\\s+\\d{4})?", "i"));
  } else if ((m = n.match(/\b(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo) (\d{1,2})\b(?! ?(?:am|pm|:|de la|soles|h\b))/)) && Number(m[1]) >= 1 && Number(m[1]) <= 31) {
    const d2 = String(m[1]).padStart(2, "0"); let f = H.slice(0, 8) + d2; if (f < H) f = sumarDias(H.slice(0, 8) + "28", 7).slice(0, 8) + d2;
    fecha = f; quita(/(?:\bpara\s+)?(?:\b(?:el|este)\s+)?(?:lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)\s+\d{1,2}\b/i);
  } else if (/\bpasado manana\b/.test(n)) { fecha = sumarDias(H, 2); quita(/\bpasado\s+ma[ñn]ana\b/i); }
  else if (/\bmanana\b/.test(sinTurno)) { fecha = sumarDias(H, 1); quitaManana(); }
  else if (/\bhoy\b/.test(n)) { fecha = H; quita(/\b(para\s+)?hoy\b/i); }
  else if (/\bayer\b/.test(n)) { fecha = sumarDias(H, -1); quita(/\bayer\b/i); }
  else if ((m = n.match(/\b(?:el |este |para el |el proximo |proximo )?(lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/))) {
    const d = DIAS.indexOf(m[1]); let salto = (d - diaSemana(H) + 7) % 7; if (salto === 0) salto = 7;
    fecha = sumarDias(H, salto); quita(/\b(?:para\s+)?(?:el\s+|este\s+)?(?:pr[oó]ximo\s+)?(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)\b/i);
  } else if ((m = n.match(/\b(?:el|para el) (\d{1,2})\b(?! (soles|sol|lucas|am|pm|de la|y ))/))) {
    const dia = Number(m[1]);
    if (dia >= 1 && dia <= 31) { let f = H.slice(0, 8) + String(dia).padStart(2, "0"); if (f < H) { const s = sumarDias(H.slice(0, 8) + "28", 7); f = s.slice(0, 8) + String(dia).padStart(2, "0"); } fecha = f; quita(/\b(?:para\s+)?el\s+\d{1,2}\b/i); }
  } else if ((m = n.match(/\ben (\d{1,2}) dias?\b/))) { fecha = sumarDias(H, Number(m[1])); quita(/\ben\s+\d{1,2}\s+d[ií]as?\b/i); }
  else if (/\b(la )?(proxima semana|semana que viene)\b/.test(n)) { fecha = sumarDias(H, 7); quita(/\b(la\s+)?(pr[oó]xima\s+semana|semana\s+que\s+viene)\b/i); }
  return { fecha, resto: t.replace(/\s+/g, " ").trim() };
}
const NUMEROS = { una: 1, uno: 1, un: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, quince: 15, veinte: 20, veinticinco: 25, treinta: 30, cuarenta: 40, "cuarenta y cinco": 45, cincuenta: 50, noventa: 90 };
/** «dos» → 2, «45» → 45 */
export const numeroDe = t => { t = norm(t); return /^\d+([.,]\d+)?$/.test(t) ? Number(t.replace(",", ".")) : NUMEROS[t] || 0; };
const LETRAS = Object.keys(NUMEROS).sort((a, b) => b.length - a.length).join("|");
/** Minutos dichos en la frase: «media hora», «una hora y media», «20 minutos», «hora y cuarto». 0 si no hay. */
export function minutosDe(txt) {
  const n = norm(txt); let m;
  if (/\btres cuartos de hora\b/.test(n)) return 45;
  if ((m = n.match(new RegExp("\\b(\\d+(?:[.,]\\d+)?|" + LETRAS + ")\\s*(?:horas?|h)\\b(?:\\s+(?:con|y)\\s+(media|cuarto|\\d{1,2}))?")))) {
    const extra = m[2] === "media" ? 30 : m[2] === "cuarto" ? 15 : Number(m[2] || 0); return Math.round(numeroDe(m[1]) * 60 + extra);
  }
  if (/\bmedia hora\b/.test(n)) return 30;
  if (/\bcuarto de hora\b/.test(n)) return 15;
  if ((m = n.match(new RegExp("\\b(\\d+(?:[.,]\\d+)?|" + LETRAS + ")\\s*(?:minutos?|mins?|min|minutitos?)\\b")))) return numeroDe(m[1]);
  if ((m = n.match(new RegExp("\\b(\\d+|" + LETRAS + ")\\s*(?:segundos?|segs?|seg)\\b")))) return numeroDe(m[1]) / 60;
  return 0;
}
/** Saca la hora. «a las 3» en un negocio que atiende de día es 15:00; de 8 a 12 se queda en la mañana. */
export function horaDeFrase(txt) {
  let t = " " + txt + " ", hora = "", m;
  // «a las tres y media» → «a las 3:30»; «mediodía» → «12:00»
  t = t.replace(/\b(al\s+|a\s+)?medio\s?d[ií]a\b/i, " a las 12:00 ");
  t = t.replace(new RegExp("\\b(a\\s+las?\\s+)(" + LETRAS + ")\\b", "i"), (x, a, b) => a + numeroDe(b));
  t = t.replace(/\b(a\s+las?\s+)(\d{1,2})\s+y\s+(media|cuarto)\b/i, (x, a, h, f) => a + h + ":" + (/media/i.test(f) ? "30" : "15"));
  t = t.replace(/\b(a\s+las?\s+)(\d{1,2})\s+menos\s+cuarto\b/i, (x, a, h) => a + (Number(h) - 1 || 12) + ":45");
  t = t.replace(/\b(a\s+las?\s+)(\d{1,2})\s+y\s+(\d{1,2})\b/i, (x, a, h, mm) => a + h + ":" + String(mm).padStart(2, "0"));
  const n = norm(t);
  if ((m = n.match(/\b(?:a las |a la |alas )?(\d{1,2})(?::|\.|h)(\d{2})\s*(am|pm|a\.\s?m\.?|p\.\s?m\.?|de la manana|de la tarde|de la noche)?/))) {
    let h = Number(m[1]); const pm = /^p|tarde|noche/.test(m[3] || "");
    if (pm && h < 12) h += 12; else if (!m[3] && h >= 1 && h <= 7) h += 12;
    if (h <= 23 && Number(m[2]) < 60) { hora = String(h).padStart(2, "0") + ":" + m[2]; t = t.replace(/\b(?:a\s+las?\s+)?\d{1,2}(?::|\.|h)\d{2}\s*(?:a\.?\s?m\.?(?=\s)|p\.?\s?m\.?(?=\s)|de\s+la\s+(?:ma[ñn]ana|tarde|noche))?/i, " "); }
  } else if ((m = n.match(/\b(?:a las |a la |alas )(\d{1,2})\b\s*(am|pm|a\.\s?m\.?|p\.\s?m\.?|de la manana|de la tarde|de la noche)?/)) || (m = n.match(/\b(\d{1,2})\s*(am|pm|a\.\s?m\.?|p\.\s?m\.?)(?=\s|$)/))) {
    let h = Number(m[1]); const s = m[2] || "";
    if (/^p|tarde|noche/.test(s) && h < 12) h += 12; else if (!s && h >= 1 && h <= 7) h += 12;
    if (h <= 23) { hora = String(h).padStart(2, "0") + ":00"; t = t.replace(/\b(?:a\s+las?\s+)?\d{1,2}\s*(?:a\.?\s?m\.?(?=\s)|p\.?\s?m\.?(?=\s)|de\s+la\s+ma[ñn]ana|de\s+la\s+tarde|de\s+la\s+noche)?\b/i, " "); }
  }
  return { hora, resto: t.replace(/\s+/g, " ").trim() };
}
/** «hoy a las 10:00», «mañana a las 9:00», «el sábado 26 de diciembre a las 11:00» */
export function cuando(fecha, hora) {
  const H = hoy(), d = fecha === H ? "hoy" : fecha === sumarDias(H, 1) ? "mañana" : fecha ? "el " + fechaLarga(fecha) : "";
  return [d, hora && "a las " + hora].filter(Boolean).join(" ");
}
/** La fecha como se diría para que ella misma la entienda sin dudas: «hoy», «mañana» o «el 26 de diciembre» */
export const decirFecha = f => (f === hoy() ? "hoy" : f === sumarDias(hoy(), 1) ? "mañana" : "el " + fechaLarga(f).replace(/^\S+ /, ""));
/** «Hoy», «Mañana» o «Sábado 26», para un botón */
export const diaCorto = f => { const t = f === hoy() ? "hoy" : f === sumarDias(hoy(), 1) ? "mañana" : fechaLarga(f).replace(/ de \S+$/, ""); return t.charAt(0).toUpperCase() + t.slice(1); };
export const ahoraMin = () => minutos(horaDe(Date.now()));
export const horaEn = min => hhmm(ahoraMin() + min);

// ---------------------------------------------------------------- dónde está cada cosa
// Lo que más se busca y no es una sección del menú: pestañas de Configuración, de Finanzas y de Mis datos.
const LUGARES = [
  { r: "config/servicios", n: "Servicios y precios", d: "Configuración", k: "precio precios servicio servicios paquete paquetes adicional extra receta duracion tarifa cobrar cuanto cuesta express impecable" },
  { r: "config/negocio", n: "Datos del negocio", d: "Configuración", k: "negocio nombre telefono whatsapp numero yape plin ruc direccion web zonas distritos movilidad redes instagram facebook tiktok google resenas eslogan sellos fidelidad premio" },
  { r: "config/web", n: "Mi web", d: "Configuración", k: "web pagina sitio fotos foto galeria antes despues portada videos opiniones resenas productos publicar" },
  { r: "config/horario", n: "Horario y reservas", d: "Configuración", k: "horario horas atencion dias reservas adelanto anticipacion traslado agua capacidad pausar citas web feriado feriados vacaciones descanso cierro cerrar" },
  { r: "config/usuarios", n: "Usuarios", d: "Configuración", k: "usuario usuarios socia socio tecnico empleado ayudante permisos areas equipo persona invito invitar agregar" },
  { r: "piloto", n: "Piloto automático", d: "Dirección", k: "piloto automatico automatizacion automatizaciones telegram whatsapp avisos recordatorios recordar bot mensajes resena resenas confirmar citas volver clientes siri dictar tareas" },
  { r: "config/integraciones", n: "Avisos y redes", d: "Configuración", k: "telegram avisos aviso notificaciones bot instagram facebook meta conectar resumen noche tareas automaticas" },
  { r: "config/cuenta", n: "Mi cuenta", d: "Configuración", k: "clave contrasena password tema claro oscuro apariencia movimiento animacion secciones etapas respaldo copia cerrar sesion salir" },
  { r: "config/seguridad", n: "Seguridad", d: "Configuración", k: "seguridad huella rostro candado bloqueo bloquear equipos abiertos conectados sesiones robo robaron celular respaldo respaldos copia copias verificacion hackear proteger" },
  { r: "finanzas/caja", n: "Caja del día", d: "Finanzas", k: "caja cierre cerrar efectivo arqueo cuadre dia" },
  { r: "finanzas/cobrar", n: "Por cobrar", d: "Finanzas", k: "por cobrar deben debe deuda pendiente fiado saldo" },
  { r: "finanzas/verificar", n: "Cobros por verificar", d: "Finanzas", k: "verificar verificacion confirmar yape llego captura" },
  { r: "datos", n: "Mis datos", d: "Sistema", k: "practica practicar prueba borrar corregir empezar de cero cargar datos importar" },
  { r: "arranque", n: "Puesta en marcha", d: "Primeros pasos", k: "empezar arrancar configurar primera vez pasos puesta en marcha" },
  { r: "ayuda", n: "Ayuda", d: "Sistema", k: "ayuda manual guia tutorial como se usa whatsapp business google maps" }
];
export const PARADA = new Set("a al con de del el en la las lo los me mi mis para por que se su un una y o es esta estan veo ver donde como cual cuando puedo quiero necesito hay tengo abre abrir ir ve llevame muestrame muestra busca buscar encuentra encontrar cambio cambiar pongo poner edito editar".split(" "));
export const palabras = t => norm(t).replace(/[¿?¡!.,;:«»"]/g, " ").split(" ").filter(w => w.length > 1 && !PARADA.has(w));
export const raiz = w => w.replace(/(es|s)$/, "");
export function puntaje(q, texto) {
  const P = palabras(texto).map(raiz); let s = 0;
  q.forEach(w => { const r = raiz(w); if (P.includes(r)) s += 2; else if (r.length >= 4 && P.some(x => x.startsWith(r) || r.startsWith(x) && x.length >= 4)) s += 1; });
  return s;
}
/** Qué parte de la frase está en un texto, de 0 a 1. Que coincida una palabra suelta de cinco no es haber entendido. */
export function cubre(q, texto) {
  if (!q.length) return 0; const P = palabras(texto).map(raiz);
  return q.filter(w => { const r = raiz(w); return P.includes(r) || (r.length >= 4 && P.some(x => x.startsWith(r) || (r.startsWith(x) && x.length >= 4))); }).length / q.length;
}
export function buscarLugar(texto) {
  const q = palabras(texto); if (!q.length) return [];
  const out = [];
  itemsNav().filter(puedeRuta).forEach(i => { const s = puntaje(q, i.n) * 2 + puntaje(q, i.d || ""); if (s) out.push({ s, c: cubre(q, i.n + " " + (i.d || "")), t: i.n, d: i.d || "", i: i.i, r: i.r }); });
  LUGARES.forEach(l => { if (/^config\/(usuarios|integraciones)/.test(l.r) && !D.esAdmin()) return; const s = puntaje(q, l.n) * 2 + puntaje(q, l.k); if (s) out.push({ s, c: cubre(q, l.n + " " + l.k), t: l.n, d: l.d, i: "settings", r: l.r }); });
  if (D.puedeVer("clientes")) {
    const vehs = D.lista("vehiculos"), qq = q.join(" ");
    D.lista("clientes").forEach(c => {
      const placas = vehs.filter(v => v.clienteId === c.id).map(v => v.placa || "").join(" ");
      const s = puntaje(q, nombreDe(c)) * 3 + (norm(placas).replace(/[- ]/g, "").includes(qq.replace(/[- ]/g, "")) && qq.length >= 5 ? 6 : 0) + (String(c.tel || "").includes(qq.replace(/\D/g, "")) && qq.replace(/\D/g, "").length >= 6 ? 6 : 0);
      if (s) out.push({ s, c: s >= 6 && !puntaje(q, nombreDe(c)) ? 1 : cubre(q, nombreDe(c)), t: nombreDe(c), d: "Cliente · " + telBonito(c.tel), i: "user", r: "clientes/" + c.id });
    });
  }
  return out.sort((a, b) => b.s - a.s).slice(0, 5);
}
export function clienteEn(texto) {
  if (!D.puedeVer("clientes")) return null;
  const n = " " + norm(texto) + " "; let mejor = null, largo = 0;
  D.lista("clientes").forEach(c => {
    [nombreDe(c), c.nombre].filter(Boolean).forEach(x => { const k = norm(x); if (k.length >= 3 && n.includes(" " + k + " ") && k.length > largo) { mejor = c; largo = k.length; } });
  });
  return mejor;
}

export const yoId = () => (D.yo() || {}).id || "";
/** «SUV», «camioneta o pick-up»: el tamaño dentro de una frase */
export const nomTam = id => { const t = N.tamanoDe(id).n; return /^[A-Z]{2,}/.test(t) ? t : t.toLowerCase(); };
/** «por Yape», «en efectivo», «con tarjeta» */
export const conMetodo = k => (k === "efectivo" ? "en efectivo" : k === "tarjeta" ? "con tarjeta" : "por " + (METODOS[k] || k));

// ---------------------------------------------------------------- sacar los datos de una frase
const sing = w => w.replace(/s$/, "");
/** Las palabras que distinguen a cada servicio: «cera» es solo de Cera carnauba; «autocare» no distingue a nadie. */
function clavesServicios() {
  return D.calculado("friday.claves", () => {
    const veces = {}, l = N.serviciosActivos().map(s => ({ s, p: palabras(s.nombre).map(sing).filter(w => w.length >= 3 && w !== sing(norm(N.nombreNegocio()))) }));
    l.forEach(x => new Set(x.p).forEach(w => (veces[w] = (veces[w] || 0) + 1)));
    return l.map(x => ({ s: x.s, todas: x.p, propias: x.p.filter(w => veces[w] === 1 && !/^(limpieza|lavado|servicio|rapido|fuerte)$/.test(w)) }));
  });
}
/** Los servicios que nombra la frase, en el orden del catálogo. */
export function serviciosEn(txt) {
  const P = new Set(palabras(txt).map(sing)), n = " " + norm(txt).replace(/[¿?¡!.,;:«»"]/g, " ").replace(/\s+/g, " ") + " ";
  return clavesServicios().filter(x => n.includes(" " + norm(x.s.nombre) + " ") || x.propias.some(w => P.has(w)) || (x.todas.length > 1 && x.todas.every(w => P.has(w)))).map(x => x.s);
}
/** «para camioneta» → pickup, «SUV» → suv. "" si no lo dice. */
export function tamanoEn(txt) {
  const n = norm(txt), ids = N.tamanos().map(t => t.id), va = (id, re) => ids.includes(id) && re.test(n) && id;
  return va("suv", /\b(suv|crossover|camioneta suv|tucson|sportage|rav ?4|creta|cr-?v|tiggo|captur|duster)\b/) || va("van", /\b(van|minivan|h1|h-1|staria|combi)\b/)
    || va("pickup", /\b(camioneta|pick-?up|pick up|hilux|ranger|l200|frontier|navara|amarok|4x4)\b/) || va("auto", /\b(auto|carro|sedan|hatchback|hatch|coupe)\b/) || "";
}
/** Un celular peruano (9 dígitos que empiezan en 9) */
export function telEn(txt) {
  const m = String(txt).match(/(?:\+?51[\s-]?)?\b(9(?:[\s-]?\d){8})\b/);
  return m ? { tel: telNorm(m[1]), resto: String(txt).replace(m[0], " ").replace(/\s+/g, " ").trim() } : { tel: "", resto: txt };
}
export function placaEn(txt) {
  const m = String(txt).toUpperCase().match(/\b([A-Z][A-Z0-9]{2})[- ]?(\d{3})\b/);
  return m && /\d/.test(m[2]) && !/^(LAS|CON|POR|SON|DEL|UNA|LOS|DE )$/.test(m[1]) ? m[1] + "-" + m[2] : "";
}
export function montoEn(txt) {
  const m = String(txt).match(/s\/\.?\s*(\d+(?:[.,]\d{1,2})?)/i) || String(txt).match(/(\d+(?:[.,]\d{1,2})?)\s*(?:soles|sol|lucas|luquitas)\b/i);
  if (m) return Number(m[1].replace(",", "."));
  const l = (telEn(txt).resto.match(/\b\d+(?:[.,]\d{1,2})?\b/g) || []).filter(x => !/^0\d/.test(x));
  return l.length ? Number(l[0].replace(",", ".")) : 0;
}
export function metodoEn(txt) { const n = norm(txt); return Object.keys(METODOS).find(k => new RegExp("\\b" + k + "\\b").test(n)) || (/\byapeo|yapearon\b/.test(n) ? "yape" : /\b(cash|billete)\b/.test(n) ? "efectivo" : /\b(deposito|transfirio)\b/.test(n) ? "transferencia" : ""); }
/** Todos los clientes que pueden ser: primero por celular o placa, después por nombre y apellido, después solo por nombre. */
export function clientesEn(txt) {
  if (!D.puedeVer("clientes")) return [];
  const t = telEn(txt).tel; if (t) { const c = N.clientePorTel(t); return c ? [c] : []; }
  const pl = placaEn(txt).replace("-", ""); if (pl) { const v = D.lista("vehiculos").find(x => norm(x.placa).replace(/[- ]/g, "") === pl.toLowerCase()); if (v) { const c = D.uno("clientes", v.clienteId); if (c) return [c]; } }
  const n = " " + norm(txt).replace(/[¿?¡!.,;:«»"]/g, " ").replace(/\s+/g, " ") + " "; let largo = 0, l = [];
  D.lista("clientes").forEach(c => {
    if (c.estado === "inactivo") return;
    const k = [nombreDe(c), c.nombre, c.apellido, String(c.nombre || "").split(" ")[0], [String(c.nombre || "").split(" ")[0], String(c.apellido || "").split(" ")[0]].join(" ").trim()]
      .map(norm).filter(x => x.length >= 3 && !PARADA.has(x) && n.includes(" " + x + " ")).reduce((a, x) => Math.max(a, x.length), 0);
    if (!k) return;
    if (k > largo) { largo = k; l = [c]; } else if (k === largo) l.push(c);
  });
  return l;
}
