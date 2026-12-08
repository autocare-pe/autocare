// AUTOCARE · FRIDAY (beta): la asistente dentro de la app.
//
// Para qué: anotar sin buscar el formulario («anota que Lucía quiere cera el viernes»), encontrar lo que no se
// encuentra («¿dónde cambio los precios?») y responder con los datos del negocio («¿cuánto cobré hoy?»).
//
// Cómo está hecha, y por qué así:
//  · Entiende con reglas, en el propio celular. No usa un modelo de lenguaje en internet. Por eso es gratis,
//    responde al instante, funciona sin señal y ningún dato de tus clientes sale de la app (Ley 29733).
//  · Es autónoma en lo que se puede deshacer: una nota se guarda sola y ofrece «Deshacer» (Nielsen, heurística 3:
//    control y libertad del usuario). Lo que mueve plata se confirma antes (un gasto), porque ahí el error cuesta.
//  · Lo que no entiende no se pierde: ofrece guardarlo como nota tal cual.
//
// Cómo habla (dic 2026): cercana, con humor ligero y trato de jefe o jefa; primero el dato y después la gracia.
//
// Para mejorarla (proyección): todo pasa por entender(texto). El día que quieran conectarla a un modelo de
// lenguaje, esa función le pregunta primero al servidor y, si no hay respuesta, sigue con estas reglas.
import { html, useState, useEffect, useRef } from "../vendor/preact-htm.js";
import * as D from "./datos.js";
import * as N from "./negocio.js";
import { ir, itemsNav, puedeRuta } from "./app.js";
import { Icono, Boton, Hoja } from "./ui.js";
import { GUIAS, GLOSARIO } from "./guias.js";
import { CATEGORIAS_GASTO, METODOS } from "./esquema.js";
import { hoy, sumarDias, inicioSemana, inicioMes, diaSemana, fechaLarga, soles, norm, nombreDe, telBonito, primerNombre } from "./util.js";

// ---------------------------------------------------------------- su forma de hablar
// Cercana, con humor ligero y trato de jefe o jefa: quien usa la app manda y FRIDAY ayuda. Primero va el dato y después
// la gracia, para que el chiste nunca tape lo que se pidió (Nielsen: hablar el idioma del usuario, sin estorbar).
// Las frases cambian cada vez, para que no suene a máquina.
const uno = l => l[Math.floor(Math.random() * l.length)];
/** «jefe» o «jefa»: lo que tenga el usuario en «trato» o, si no hay, por su primer nombre. */
export function trato(u) {
  u = u || D.yo() || {};
  if (u.trato === "jefe" || u.trato === "jefa") return u.trato;
  const n = norm(primerNombre(u));
  return /a$/.test(n) && !["luca", "nicola", "joshua", "elia"].includes(n) ? "jefa" : "jefe";
}
const jefe = () => trato();
const Jefe = () => { const t = trato(); return t.charAt(0).toUpperCase() + t.slice(1); };
const nombreYo = () => primerNombre(D.yo() || {});
export function saludoHora() { const h = new Date().getHours(); return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches"; }
// La meta de servicios de cada mes (la del plan de diciembre a marzo; la misma que usa el piloto)
const METAS_MES = { "2026-12": 15, "2027-01": 15, "2027-02": 15, "2027-03": 20 };
const CHISTES = [
  "¿Qué le dijo la espuma al auto? «Tranquilo, yo te cubro». 🫧",
  "Dicen que la plata no crece en los árboles… por eso lavamos autos. 🌳🚗",
  "Mi auto favorito es el del cliente que paga al toque. 😎",
  "El polvo de freno y yo nos parecemos: los dos nos pegamos. Él a los aros, yo a mis jefes. 😅",
  "Un cliente preguntó si el Impecable incluye volar. No, pero el auto queda listo para despegar. ✈️",
  "¿Cuál es el auto más limpio de Arequipa? El próximo que atiendan ustedes. 🏆",
  "Intenté lavar un auto solo con buenas intenciones… quedó igual. Mejor shampoo y cera. 🧽"
];
const misAtrasadas = () => { const H = hoy(), yo = (D.yo() || {}).id; return D.lista("tareas").filter(t => !t.hecho && t.fecha && t.fecha < H && (!t.asignadoId || t.asignadoId === yo)).length; };
const citasDe = f => D.lista("citas").filter(c => c.fecha === f && !/cancel|anul/.test(c.estado || "")).length;
/** La frase corta que dice el botón flotante al abrir la app (una vez por sesión). */
export function saludoCorto() {
  const atr = misAtrasadas(), c = citasDe(hoy()), j = jefe();
  if (atr) return `${Jefe()}, tienes ${atr} ${atr === 1 ? "pendiente atrasado" : "pendientes atrasados"} 👀`;
  if (c) return `${saludoHora()}, ${j}. Hoy hay ${c} ${c === 1 ? "cita" : "citas"} 🚗`;
  return uno([`${saludoHora()}, ${j}. ¿En qué te ayudo? 😎`, `¿Anoto algo, ${j}? Aquí estoy ✍️`, `Si me necesitas, toca aquí, ${j} 🤖`]);
}
function resumenHoy() {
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
  if (/\bpasado manana\b/.test(n)) { fecha = sumarDias(H, 2); quita(/\bpasado\s+ma[ñn]ana\b/i); }
  else if (/\bmanana\b/.test(sinTurno)) { fecha = sumarDias(H, 1); quitaManana(); }
  else if (/\bhoy\b/.test(n)) { fecha = H; quita(/\b(para\s+)?hoy\b/i); }
  else if (/\bayer\b/.test(n)) { fecha = sumarDias(H, -1); quita(/\bayer\b/i); }
  else if ((m = n.match(/\b(?:el |este |para el |el proximo |proximo )?(lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/))) {
    const d = DIAS.indexOf(m[1]); let salto = (d - diaSemana(H) + 7) % 7; if (salto === 0) salto = 7;
    fecha = sumarDias(H, salto); quita(/\b(?:para\s+)?(?:el\s+|este\s+)?(?:pr[oó]ximo\s+)?(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)\b/i);
  } else if ((m = n.match(/\b(?:el |para el )?(\d{1,2}) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|setiembre|septiembre|octubre|noviembre|diciembre)\b/))) {
    const mes = MESES.indexOf(m[2] === "septiembre" ? "setiembre" : m[2]) + 1; let a = Number(H.slice(0, 4));
    let f = a + "-" + String(mes).padStart(2, "0") + "-" + String(m[1]).padStart(2, "0"); if (f < H) f = (a + 1) + f.slice(4);
    fecha = f; quita(/\b(?:para\s+)?(?:el\s+)?\d{1,2}\s+de\s+[a-záéíóú]+\b/i);
  } else if ((m = n.match(/\b(?:el|para el) (\d{1,2})\b(?! (soles|sol|lucas|am|pm|de la|y ))/))) {
    const dia = Number(m[1]);
    if (dia >= 1 && dia <= 31) { let f = H.slice(0, 8) + String(dia).padStart(2, "0"); if (f < H) { const s = sumarDias(H.slice(0, 8) + "28", 7); f = s.slice(0, 8) + String(dia).padStart(2, "0"); } fecha = f; quita(/\b(?:para\s+)?el\s+\d{1,2}\b/i); }
  } else if ((m = n.match(/\ben (\d{1,2}) dias?\b/))) { fecha = sumarDias(H, Number(m[1])); quita(/\ben\s+\d{1,2}\s+d[ií]as?\b/i); }
  else if (/\b(la )?(proxima semana|semana que viene)\b/.test(n)) { fecha = sumarDias(H, 7); quita(/\b(la\s+)?(pr[oó]xima\s+semana|semana\s+que\s+viene)\b/i); }
  return { fecha, resto: t.replace(/\s+/g, " ").trim() };
}
/** Saca la hora. «a las 3» en un negocio que atiende de día es 15:00; de 8 a 12 se queda en la mañana. */
export function horaDeFrase(txt) {
  let t = " " + txt + " ", hora = "", m;
  const n = norm(txt);
  if ((m = n.match(/\b(?:a las |a la |alas )?(\d{1,2})(?::|\.|h)(\d{2})\s*(am|pm|a\.m\.|p\.m\.)?/))) {
    let h = Number(m[1]); const pm = /p/.test(m[3] || "");
    if (pm && h < 12) h += 12; else if (!m[3] && h >= 1 && h <= 7) h += 12;
    if (h <= 23) { hora = String(h).padStart(2, "0") + ":" + m[2]; t = t.replace(/\b(?:a\s+las?\s+)?\d{1,2}(?::|\.|h)\d{2}\s*(?:a\.?\s?m\.?|p\.?\s?m\.?)?/i, " "); }
  } else if ((m = n.match(/\b(?:a las |a la |alas )(\d{1,2})\b\s*(am|pm|de la manana|de la tarde|de la noche)?/)) || (m = n.match(/\b(\d{1,2})\s*(am|pm)\b/))) {
    let h = Number(m[1]); const s = m[2] || "";
    if (/pm|tarde|noche/.test(s) && h < 12) h += 12; else if (!s && h >= 1 && h <= 7) h += 12;
    if (h <= 23) { hora = String(h).padStart(2, "0") + ":00"; t = t.replace(/\b(?:a\s+las?\s+)?\d{1,2}\s*(?:am|pm|de\s+la\s+ma[ñn]ana|de\s+la\s+tarde|de\s+la\s+noche)?\b/i, " "); }
  }
  return { hora, resto: t.replace(/\s+/g, " ").trim() };
}

// ---------------------------------------------------------------- dónde está cada cosa
// Lo que más se busca y no es una sección del menú: pestañas de Configuración, de Finanzas y de Mis datos.
const LUGARES = [
  { r: "config/servicios", n: "Servicios y precios", d: "Configuración", k: "precio precios servicio servicios paquete paquetes adicional extra receta duracion tarifa cobrar cuanto cuesta express impecable" },
  { r: "config/negocio", n: "Datos del negocio", d: "Configuración", k: "negocio nombre telefono whatsapp numero yape plin ruc direccion web zonas distritos movilidad redes instagram facebook tiktok google resenas eslogan sellos fidelidad premio" },
  { r: "config/web", n: "Mi web", d: "Configuración", k: "web pagina sitio fotos foto galeria antes despues portada videos opiniones resenas productos publicar" },
  { r: "config/horario", n: "Horario y reservas", d: "Configuración", k: "horario horas atencion dias reservas adelanto anticipacion traslado agua capacidad pausar citas web" },
  { r: "config/usuarios", n: "Usuarios", d: "Configuración", k: "usuario usuarios socia socio tecnico empleado permisos areas equipo persona" },
  { r: "piloto", n: "Piloto automático", d: "Dirección", k: "piloto automatico automatizacion automatizaciones telegram whatsapp avisos recordatorios recordar bot mensajes resena resenas confirmar citas volver clientes siri dictar tareas" },
  { r: "config/integraciones", n: "Avisos y redes", d: "Configuración", k: "telegram avisos aviso notificaciones bot instagram facebook meta conectar resumen noche tareas automaticas" },
  { r: "config/cuenta", n: "Mi cuenta", d: "Configuración", k: "clave contrasena password tema claro oscuro apariencia movimiento animacion secciones etapas respaldo copia cerrar sesion salir" },
  { r: "finanzas/caja", n: "Caja del día", d: "Finanzas", k: "caja cierre cerrar efectivo arqueo cuadre dia" },
  { r: "finanzas/cobrar", n: "Por cobrar", d: "Finanzas", k: "por cobrar deben debe deuda pendiente fiado saldo" },
  { r: "finanzas/verificar", n: "Cobros por verificar", d: "Finanzas", k: "verificar verificacion confirmar yape llego captura" },
  { r: "datos", n: "Mis datos", d: "Sistema", k: "practica practicar prueba borrar corregir empezar de cero cargar datos importar" },
  { r: "arranque", n: "Puesta en marcha", d: "Primeros pasos", k: "empezar arrancar configurar primera vez pasos puesta en marcha" },
  { r: "ayuda", n: "Ayuda", d: "Sistema", k: "ayuda manual guia tutorial como se usa whatsapp business google maps" }
];
const PARADA = new Set("a al con de del el en la las lo los me mi mis para por que se su un una y o es esta estan veo ver donde como cual cuando puedo quiero necesito hay tengo abre abrir ir ve llevame muestrame muestra busca buscar encuentra encontrar cambio cambiar pongo poner edito editar".split(" "));
const palabras = t => norm(t).replace(/[¿?¡!.,;:«»"]/g, " ").split(" ").filter(w => w.length > 1 && !PARADA.has(w));
const raiz = w => w.replace(/(es|s)$/, "");
function puntaje(q, texto) {
  const P = palabras(texto).map(raiz); let s = 0;
  q.forEach(w => { const r = raiz(w); if (P.includes(r)) s += 2; else if (r.length >= 4 && P.some(x => x.startsWith(r) || r.startsWith(x) && x.length >= 4)) s += 1; });
  return s;
}
function buscarLugar(texto) {
  const q = palabras(texto); if (!q.length) return [];
  const out = [];
  itemsNav().filter(puedeRuta).forEach(i => { const s = puntaje(q, i.n) * 2 + puntaje(q, i.d || ""); if (s) out.push({ s, t: i.n, d: i.d || "", i: i.i, r: i.r }); });
  LUGARES.forEach(l => { if (/^config\/(usuarios|integraciones)/.test(l.r) && !D.esAdmin()) return; const s = puntaje(q, l.n) * 2 + puntaje(q, l.k); if (s) out.push({ s, t: l.n, d: l.d, i: "settings", r: l.r }); });
  if (D.puedeVer("clientes")) {
    const vehs = D.lista("vehiculos"), qq = q.join(" ");
    D.lista("clientes").forEach(c => {
      const placas = vehs.filter(v => v.clienteId === c.id).map(v => v.placa || "").join(" ");
      const s = puntaje(q, nombreDe(c)) * 3 + (norm(placas).replace(/[- ]/g, "").includes(qq.replace(/[- ]/g, "")) && qq.length >= 5 ? 6 : 0) + (String(c.tel || "").includes(qq.replace(/\D/g, "")) && qq.replace(/\D/g, "").length >= 6 ? 6 : 0);
      if (s) out.push({ s, t: nombreDe(c), d: "Cliente · " + telBonito(c.tel), i: "user", r: "clientes/" + c.id });
    });
  }
  return out.sort((a, b) => b.s - a.s).slice(0, 5);
}
function clienteEn(texto) {
  if (!D.puedeVer("clientes")) return null;
  const n = " " + norm(texto) + " "; let mejor = null, largo = 0;
  D.lista("clientes").forEach(c => {
    [nombreDe(c), c.nombre].filter(Boolean).forEach(x => { const k = norm(x); if (k.length >= 3 && n.includes(" " + k + " ") && k.length > largo) { mejor = c; largo = k.length; } });
  });
  return mejor;
}

// ---------------------------------------------------------------- entender
const CAT_CLAVES = { combustible: "gasolina combustible grifo petroleo gas glp", insumos: "shampoo champu cera producto productos insumo insumos microfibra microfibras pano panos esponja quimico desengrasante silicona ambientador",
  movilidad: "pasaje pasajes taxi peaje movilidad estacionamiento cochera", marketing: "publicidad anuncio anuncios volante volantes flyer imprenta sticker stickers facebook instagram tiktok",
  equipos: "herramienta herramientas aspiradora hidrolavadora equipo equipos balde baldes manguera pulidora", mantenimiento: "mantenimiento reparacion taller aceite llanta llantas",
  telefono: "recarga celular internet plan datos", personal: "ayudante jornal propina" };
const rango = n => {
  const H = hoy();
  if (/\bayer\b/.test(n)) return { d: sumarDias(H, -1), h: sumarDias(H, -1), n: "ayer" };
  if (/\b(esta |la )?semana\b/.test(n)) return { d: inicioSemana(H), h: H, n: "esta semana" };
  if (/\b(este |el )?mes\b/.test(n)) return { d: inicioMes(H), h: H, n: "este mes" };
  return { d: H, h: H, n: "hoy" };
};
/** Convierte la frase en una intención. Es la única puerta: aquí se conectará un modelo de lenguaje más adelante. */
export function entender(texto) {
  const crudo = String(texto || "").trim().replace(/^(oye\s+|hey\s+|hola\s+)?friday[,:\s]*/i, "").trim();
  const n = norm(crudo).replace(/[¿?¡!]/g, " ").replace(/\s+/g, " ").trim();   // sin signos: «¿cómo…?» empieza por «como»
  if (!n) return { tipo: "vacio" };
  if (/^(gracias|muchas gracias|mil gracias|grax)\b/.test(n) && n.split(" ").length <= 4) return { tipo: "gracias" };
  if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|que tal|ok|okey|listo|ya|dale)\b/.test(n) && n.split(" ").length <= 3) return { tipo: "saludo" };
  if (/^(ayuda|que puedes hacer|que sabes hacer|que haces|opciones|ejemplos)\b/.test(n)) return { tipo: "capacidades" };
  if (/\b(chiste|chistes|hazme reir|algo gracioso)\b/.test(n)) return { tipo: "chiste" };
  if (/^(quien eres|que eres|como te llamas|eres un robot|eres real)\b/.test(n)) return { tipo: "quien" };
  if (/\b(estoy cansad[oa]|que flojera|no tengo ganas|que pereza|que estres|estoy estresad[oa])\b/.test(n)) return { tipo: "animo" };
  if (/^(como (vamos|nos va|estamos|va el negocio|va el mes|va la meta)( este mes| hoy)?|resumen( del mes)?|vamos bien)$/.test(n)) return { tipo: "comovamos" };
  if (/\bdejan? mas\b|\bmas deja\b|\bconviene vender\b|\bnuestros fuertes\b|\bproducto estrella\b/.test(n)) return { tipo: "dejamas" };

  // gasto: «gasté 25 en gasolina», «compré cera por 38 soles con yape»
  let m = n.match(/\b(gaste|gasto de|gasto|compre|pague|pago de)\b/);
  const conMoneda = crudo.match(/s\/\.?\s*(\d+(?:[.,]\d{1,2})?)/i) || crudo.match(/(\d+(?:[.,]\d{1,2})?)\s*(?:soles|sol|lucas)\b/i);
  const numeros = crudo.match(/\d+(?:[.,]\d{1,2})?/g) || [];
  const monto = conMoneda ? conMoneda[1] : numeros.length === 1 ? numeros[0] : numeros[numeros.length - 1];
  if (m && monto && !/^(cuanto|cuantos|que|cual)\b/.test(n)) {
    const pal = palabras(n).map(raiz); let categoria = "otros";
    Object.keys(CAT_CLAVES).some(k => CAT_CLAVES[k].split(" ").some(w => pal.includes(raiz(w))) && (categoria = k));
    const metodo = Object.keys(METODOS).find(k => new RegExp("\\b" + k + "\\b").test(n)) || "efectivo";
    const f = fechaDe(crudo);
    const descripcion = f.resto.replace(/^(gast[eé]|gasto de|gasto|compr[eé]|pagu[eé]|pago de)\s*/i, "").replace(new RegExp("(?:\\bpor\\s+|\\bde\\s+|\\ba\\s+)?(?:s\\/\\.?\\s*)?" + String(monto).replace(".", "\\.") + "\\s*(?:soles|sol|lucas)?", "i"), " ").replace(/\b(con|por|en)\s+(yape|plin|efectivo|transferencia|tarjeta)\b/i, " ").replace(/^\s*(en|de|por)\s+/i, "").replace(/\s+/g, " ").trim();
    return { tipo: "gasto", monto: Number(String(monto).replace(",", ".")), categoria, metodo, fecha: f.fecha || hoy(), descripcion: descripcion ? descripcion.charAt(0).toUpperCase() + descripcion.slice(1) : CATEGORIAS_GASTO[categoria] };
  }

  // mi día: «qué tengo hoy», «qué me toca mañana», «qué hago hoy», «mi día», «mi plan»: citas + pendientes juntos
  if (/^(que|q) (tengo|me toca|hago|hay|toca) (que hacer )?(para )?(hoy|manana)\b/.test(n) || /^(mi dia|mi agenda|mi plan|plan de accion)( de)?( hoy)?$/.test(n))
    return { tipo: "midia", fecha: /\bmanana\b/.test(n) ? sumarDias(hoy(), 1) : hoy() };

  // pendientes: «mis pendientes», «qué tengo pendiente», «mis notas»
  if (/\b(mis |los |ver )?(pendientes|notas|recordatorios|tareas)\b/.test(n) && !/^(anota|apunta|nota|recuerda)/.test(n) && n.split(" ").length <= 5 || /\bque (tengo|hay) pendiente/.test(n)) return { tipo: "pendientes" };

  // anotar: «anota…», «apunta…», «recuérdame…», «nota: …»
  m = crudo.match(/^(?:an[oó]ta(?:r|me)?|ap[uú]nta(?:r|me)?|nota|recu[eé]rda(?:me)?|recordar|recordatorio|pendiente|tarea)\b[\s:,-]*(?:que\s+|de\s+)?(.*)$/i);
  if (m && m[1].trim()) return Object.assign({ tipo: "nota" }, armarNota(m[1]));

  // números del negocio
  if (/\b(cuanto|cuanta|cuantos|total)\b.*\b(cobre|cobramos|cobrado|gane|ganamos|ingreso|ingresos|entro|vendi|vendimos|ventas)\b/.test(n) || /^(cobros|ingresos|ventas) (de |del )?(hoy|ayer|semana|mes)/.test(n)) return { tipo: "cobrado", rango: rango(n) };
  if (/\b(cuanto|cuanta|cuantos|total)\b.*\b(gaste|gastamos|gastado|gastos|egresos|salio)\b/.test(n)) return { tipo: "gastado", rango: rango(n) };
  if (/\b(cuantos|cuantas)\b.*\b(servicios|lavados|autos|ordenes)\b/.test(n)) return { tipo: "servicios", rango: /\bhoy\b|\bayer\b|\bsemana\b/.test(n) ? rango(n) : { d: inicioMes(hoy()), h: hoy(), n: "este mes" } };
  if (/\b(citas?|agenda|servicios?|turnos?|trabajos?)\b/.test(n) && /\b(que|cuales|cuantas|tengo|hay|toca|tocan|agenda)\b/.test(n) && !/^(donde|abre|abrir|ir|ve a|llevame)/.test(n)) {
    const f = fechaDe(crudo); return { tipo: "citas", fecha: f.fecha || hoy() };
  }

  // cómo se hace algo
  if (/^(como|que es|que significa|para que sirve|explicame)\b/.test(n)) { const g = buscarGuia(crudo); if (g) return { tipo: "guia", g }; }

  // encontrar o ir
  const manda = /^(abre|abrir|ir a|ve a|vamos a|llevame|muestrame|muestra)\b/.test(n);
  const l = buscarLugar(crudo);
  if (l.length && (manda || /^(donde|busca|buscar|encuentra|como llego|en donde|cual es)\b/.test(n) || l[0].s >= 4)) return { tipo: "lugares", l, directo: manda && (l.length === 1 || l[0].s >= l[1].s + 2) };
  const g = buscarGuia(crudo); if (g && g.s >= 4) return { tipo: "guia", g };
  if (l.length) return { tipo: "lugares", l, directo: false };
  return { tipo: "nose", texto: crudo };
}
function armarNota(frase) {
  const f = fechaDe(frase), h = horaDeFrase(f.resto), c = clienteEn(h.resto);
  let titulo = h.resto.replace(/^(que|de)\s+/i, "").replace(/\s+(para|el|a)\s*$/i, "").trim();
  titulo = titulo.charAt(0).toUpperCase() + titulo.slice(1);
  return { titulo: titulo || frase.trim(), fecha: f.fecha || hoy(), hora: h.hora, cliente: c };
}
function buscarGuia(texto) {
  const q = palabras(texto); if (!q.length) return null; let mejor = null;
  Object.keys(GUIAS).forEach(k => {
    const g = GUIAS[k]; if (!g || !g.t) return;
    const s = puntaje(q, g.t) * 3 + puntaje(q, g.para || "") + (g.pasos || []).reduce((a, p) => a + Math.min(2, puntaje(q, p)), 0);
    if (s && (!mejor || s > mejor.s)) mejor = { s, k, t: g.t, para: g.para, pasos: (g.pasos || []).slice().sort((a, b) => puntaje(q, b) - puntaje(q, a)).slice(0, 3) };
  });
  (GLOSARIO || []).forEach(x => { const t = Array.isArray(x) ? x[0] : x.t, d = Array.isArray(x) ? x[1] : x.d; if (!t) return; const s = puntaje(q, t) * 4; if (s >= 4 && (!mejor || s > mejor.s)) mejor = { s, k: "ayuda", t, para: d, pasos: [] }; });
  return mejor;
}

// ---------------------------------------------------------------- responder (y actuar)
const yoId = () => (D.yo() || {}).id || "";
function guardarNota(x) {
  const r = D.guardar("tareas", { fecha: x.fecha, hora: x.hora || "", titulo: x.titulo, tipo: "nota", prioridad: "media", hecho: false, asignadoId: yoId(), clienteId: x.cliente ? x.cliente.id : "", origen: "friday" });
  return r && r.id;
}
/** Devuelve la respuesta como { texto, lista?, acciones? }. Las acciones son botones. */
export function responder(x) {
  const H = hoy(), j = jefe();
  if (x.tipo === "saludo") return { texto: uno([`¡A la orden, ${j}! ¿Qué anoto o qué buscamos?`, `Aquí estoy, ${j} 🫡 Dime y lo hago.`, `${saludoHora()}, ${j}. ¿En qué te ayudo?`, `Lista y despierta, ${j} ☕ ¿Qué necesitas?`]) };
  if (x.tipo === "gracias") return { texto: uno([`¡Para eso estoy, ${j}! 😎`, `De nada, ${j}. Cuando quieras.`, "Un placer. Aquí sigo, por si acaso 🤖", `Con gusto, ${j}. ¡A seguir brillando! ✨`]) };
  if (x.tipo === "chiste") return { texto: uno(CHISTES), acciones: [{ n: "Otro", i: "rotate-ccw", f: () => responder({ tipo: "chiste" }) }, { n: "Ya, a trabajar", f: () => responder({ tipo: "midia", fecha: H }) }] };
  if (x.tipo === "quien") return { texto: "Soy FRIDAY, la asistente de AUTOCARE 🤖", sub: `Anoto lo que me digas, te recuerdo lo pendiente, busco lo que no encuentras y te cuento cómo va el negocio. Tú mandas, ${j}; yo te cubro la espalda.`,
    acciones: [{ n: "¿Qué puedes hacer?", f: () => responder({ tipo: "capacidades" }) }] };
  if (x.tipo === "animo") return { texto: uno([`Ánimo, ${j} 💪 Un auto a la vez y se llega.`, `Respira hondo, ${j}. Lo difícil ya lo empezaron, y eso es lo que más cuesta.`, `Hasta los mejores tienen días pesados, ${j}. Vamos por lo más importante y lo demás espera.`]),
    acciones: [{ n: "¿Qué es lo más importante hoy?", primario: true, f: () => responder({ tipo: "midia", fecha: H }) }, { n: "Cuéntame un chiste", f: () => responder({ tipo: "chiste" }) }] };
  if (x.tipo === "capacidades" || x.tipo === "vacio") return { texto: `Esto es lo que hago por ti, ${j}:`, lista: ["Anotar: «anota que Lucía quiere cera el viernes»", "Recordarte: «recuérdame comprar microfibras mañana a las 9»", "Registrar un gasto: «gasté 25 en gasolina con Yape»", "Contarte cómo va el mes: «¿cómo vamos?»", "Decirte qué producto deja más: «¿qué deja más?»", "Encontrar: «¿dónde cambio los precios?» o el nombre o la placa de un cliente", "Responder: «¿qué tengo hoy?», «¿cuánto cobré esta semana?», «mis pendientes»", "Explicarte fácil: «¿cómo registro un cobro?»", "Y si el día está pesado: «cuéntame un chiste» 😄"] };
  if (x.tipo === "nota") {
    if (!D.puedeEditar("tareas")) return { texto: `Con tu usuario no puedo guardar seguimientos, ${j}. Pídele a quien administra la app que te dé el permiso.` };
    const id = guardarNota(x);
    return { ok: true, texto: uno([`Anotado, ${j} ✍️ «${x.titulo}»`, `Listo, ya no se te olvida: «${x.titulo}»`, `Hecho. Lo dejé en tus pendientes: «${x.titulo}»`]),
      sub: [x.fecha === H ? "para hoy" : fechaLarga(x.fecha), x.hora && "a las " + x.hora, x.cliente && "cliente: " + nombreDe(x.cliente), x.hora && "si tienes Telegram conectado, te aviso ahí"].filter(Boolean).join(" · "),
      acciones: [{ n: "Deshacer", i: "rotate-ccw", f: () => { D.borrar("tareas", id); return { texto: "Listo, la borré. Aquí no pasó nada 😉" }; } }, { n: "Ver mis pendientes", f: () => responder({ tipo: "pendientes" }) }] };
  }
  if (x.tipo === "gasto") {
    if (!D.puedeEditar("gastos")) return { texto: `Con tu usuario no puedo registrar gastos, ${j}. Avísale a quien lleva los cobros.` };
    return { texto: uno([`¿Registro este gasto, ${j}?`, "¿Lo anoto como gasto?"]), sub: `${soles(x.monto)} · ${CATEGORIAS_GASTO[x.categoria] || x.categoria} · ${METODOS[x.metodo] || x.metodo} · ${x.fecha === H ? "hoy" : fechaLarga(x.fecha)}${x.descripcion ? " · " + x.descripcion : ""}`,
      acciones: [{ n: "Sí, registrar", primario: true, f: () => { D.guardar("gastos", { fecha: x.fecha, categoria: x.categoria, descripcion: x.descripcion, monto: x.monto, metodo: x.metodo, tipo: "variable", origen: "friday" }); return { ok: true, texto: `Gasto registrado: ${soles(x.monto)}. ${uno(["Cuentas claras ✅", "La plata bien cuidada 💼", "Anotadito ✅"])}`, acciones: [{ n: "Ver gastos", f: () => ir("finanzas/gastos") }] }; } },
        { n: "No", f: () => ({ texto: "No registré nada. Tranquilidad 👌" }) }] };
  }
  if (x.tipo === "midia") {
    const cuando = x.fecha === H ? "hoy" : "mañana";
    const cs = D.lista("citas").filter(c => c.fecha === x.fecha && !/cancel|anul/.test(c.estado || "")).sort((a, b) => String(a.hora).localeCompare(String(b.hora)));
    const ts = D.lista("tareas").filter(t => !t.hecho && t.fecha && t.fecha <= x.fecha && (!t.asignadoId || t.asignadoId === yoId())).sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)) || String(a.hora || "").localeCompare(String(b.hora || "")));
    if (!cs.length && !ts.length) return { ok: true, texto: `Para ${cuando} no tienes citas ni pendientes. ${uno(["Agenda limpia como auto recién lavado ✨", "Buen momento para mover las redes 📲", "¿Y si le escribes a un cliente al que ya le toca volver? 😉"])}`, acciones: [{ n: "Ver mi plan de acción", f: () => ir("plan/accion") }] };
    return { texto: `Para ${cuando}: ${cs.length} ${cs.length === 1 ? "cita" : "citas"} y ${ts.length} ${ts.length === 1 ? "pendiente" : "pendientes"}. ${uno(["¡Vamos que se puede! 💪", `Tú puedes, ${j}.`, "Uno por uno y sale todo 🚗", ""])}`.trim(),
      filas: [...cs.map(c => ({ t: `${c.hora} · ${c._cliente || "Cliente"}`, d: [c._servicios, c.direccion, c.estado === "solicitada" && "por confirmar"].filter(Boolean).join(" · "), ir: "agenda/cita/" + c.id })),
        ...ts.slice(0, 8).map(t => ({ t: t.titulo, d: (t.fecha < H ? "atrasado" : t.fecha === H ? "hoy" : "mañana") + (t.hora ? " · " + t.hora : ""), rojo: t.fecha < H, hecho: () => D.cambiar("tareas", t.id, { hecho: true, hechoEn: Date.now() }) }))],
      acciones: [{ n: "Ver mi plan de acción", f: () => ir("plan/accion") }] };
  }
  if (x.tipo === "pendientes") {
    const l = D.lista("tareas").filter(t => !t.hecho && (!t.asignadoId || t.asignadoId === yoId())).sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)) || String(a.hora || "").localeCompare(String(b.hora || ""))).slice(0, 8);
    if (!l.length) return { ok: true, texto: uno([`Cero pendientes. Así da gusto, ${j} 🙌`, "Todo al día. ¡Bien ahí! ✅"]) };
    const atr = l.filter(t => t.fecha && t.fecha < H).length;
    return { texto: `Tienes ${l.length === 8 ? "al menos 8" : l.length} ${l.length === 1 ? "pendiente" : "pendientes"}${atr ? ` (${atr} ${atr === 1 ? "atrasado" : "atrasados"} 👀)` : ""}:`,
      filas: l.map(t => ({ t: t.titulo, d: (t.fecha < H ? "atrasado · " : "") + (t.fecha === H ? "hoy" : fechaLarga(t.fecha)) + (t.hora ? " · " + t.hora : ""), rojo: t.fecha < H, hecho: () => D.cambiar("tareas", t.id, { hecho: true, hechoEn: Date.now() }) })) };
  }
  if (x.tipo === "cobrado" || x.tipo === "gastado") {
    const e = x.tipo === "cobrado" ? "pagos" : "gastos";
    if (!D.puedeVer(e)) return { texto: `Esa información es de Finanzas y tu usuario no la tiene, ${j}.` };
    const l = D.lista(e).filter(p => !p.prueba && p.fecha >= x.rango.d && p.fecha <= x.rango.h), total = l.reduce((a, p) => a + (Number(p.monto) || 0), 0);
    const por = {}; l.forEach(p => { const k = x.tipo === "cobrado" ? (METODOS[p.metodo] || p.metodo || "Otro") : (CATEGORIAS_GASTO[p.categoria] || p.categoria || "Otros"); por[k] = (por[k] || 0) + (Number(p.monto) || 0); });
    const extra = x.tipo === "cobrado" ? (total ? uno(["💰", "¡Bien ahí!", `Eso es, ${j}.`]) : "Ya caerá 🙏") : "";
    return { texto: `${x.tipo === "cobrado" ? "Cobrado" : "Gastado"} ${x.rango.n}: ${soles(total)} ${extra}`.trim(), sub: l.length ? Object.keys(por).sort((a, b) => por[b] - por[a]).map(k => `${k} ${soles(por[k])}`).join(" · ") : "Todavía no hay registros en ese periodo.",
      acciones: [{ n: "Abrir Finanzas", f: () => ir("finanzas") }] };
  }
  if (x.tipo === "servicios") {
    const l = D.lista("ordenes").filter(o => !o.prueba && o.estado === "entregado" && o.fecha >= x.rango.d && o.fecha <= x.rango.h);
    return { texto: `Servicios entregados ${x.rango.n}: ${l.length} ${l.length ? uno(["🚗", "¡Buen ritmo!", ""]) : ""}`.trim(), sub: l.length ? "Total: " + soles(l.reduce((a, o) => a + (Number(o.total) || 0), 0)) : "Aún ninguno. El primero es el que más cuesta 😉", acciones: [{ n: "Ver órdenes", f: () => ir("ordenes") }] };
  }
  if (x.tipo === "comovamos") {
    const mes = H.slice(0, 7), meta = METAS_MES[mes] || 0;
    const ots = D.lista("ordenes").filter(o => !o.prueba && o.estado === "entregado" && String(o.fecha || "").slice(0, 7) === mes), n = ots.length;
    const cat = {}; D.lista("servicios").forEach(s => (cat[s.id] = s));
    const conAd = ots.filter(o => (o.items || []).some(it => it && cat[it.servicioId] && cat[it.servicioId].categoria === "adicional")).length;
    let r = {}; try { r = N.resultadosMes(mes) || {}; } catch (e) { }
    const animo = !meta ? "" : n >= meta ? uno(["¡Meta cumplida! 🎉 Lo que venga ahora es extra.", `¡Meta lograda, ${j}! 🏆`]) : n >= meta * 0.6 ? uno(["Vamos bien 💪", "Buen ritmo, sigan así."]) : uno(["Falta, pero se llega 💪", "A ponerle punche 🚗"]);
    return { texto: meta ? `Este mes van ${n} de ${meta} servicios. ${animo}` : `Este mes van ${n} servicios.`,
      lista: [meta && n < meta ? `Faltan ${meta - n} para la meta del mes.` : "", n && r.quedaServicios != null ? `Les quedaron ${soles(Math.round(r.quedaServicios))} limpios: ya sin productos ni gasolina.` : "",
        n ? `${conAd} de ${n} llevaron adicional (meta: 1 de cada 4)${conAd * 4 >= n ? " ✅" : ""}.` : ""].filter(Boolean),
      acciones: [{ n: "¿Qué deja más?", f: () => responder({ tipo: "dejamas" }) }, { n: "Ver el tablero", f: () => ir("tablero") }] };
  }
  if (x.tipo === "dejamas") {
    const l = N.serviciosActivos().map(s => ({ s, r: N.rentabilidad(s) })).filter(y => y.r.precio > 0).sort((a, b) => b.r.contribucion - a.r.contribucion);
    if (!l.length) return { texto: "Todavía no hay servicios con precio en la app." };
    const paq = l.filter(y => y.s.categoria !== "adicional").slice(0, 3), ad = l.filter(y => y.s.categoria === "adicional").slice(0, 2);
    return { texto: `Lo que más les deja por cada uno, ${j}:`, filas: [...paq, ...ad].map(y => ({ t: `${y.s.nombre}: ${soles(Math.round(y.r.contribucion))}`, d: `cobras ${soles(y.r.precio)}, menos productos${y.r.movilidad ? " y gasolina" : ""}${y.s.categoria === "adicional" ? " · adicional" : ""}` })),
      sub: "Tip: un adicional en cada visita deja casi todo lo que se cobra, porque el viaje ya está pagado 😉", acciones: [{ n: "Ver el detalle", f: () => ir("finanzas/rentabilidad") }] };
  }
  if (x.tipo === "citas") {
    const l = D.lista("citas").filter(c => c.fecha === x.fecha && !/cancel|anul/.test(c.estado || "")).sort((a, b) => String(a.hora).localeCompare(String(b.hora)));
    const cuando = x.fecha === H ? "hoy" : x.fecha === sumarDias(H, 1) ? "mañana" : "el " + fechaLarga(x.fecha);
    if (!l.length) return { texto: `No hay citas para ${cuando}. ${uno(["Buen momento para mover las redes 📲", "Agenda libre: ¿le escribes a algún cliente al que ya le toca? 😉", ""])}`.trim(), acciones: [{ n: "Abrir la agenda", f: () => ir("agenda") }] };
    return { texto: `${l.length} ${l.length === 1 ? "cita" : "citas"} para ${cuando}:`, filas: l.map(c => ({ t: `${c.hora} · ${c._cliente || "Cliente"}`, d: [c._servicios, c.direccion, c.estado === "solicitada" && "por confirmar"].filter(Boolean).join(" · "), ir: "agenda/cita/" + c.id })), acciones: [{ n: "Abrir la agenda", f: () => ir("agenda") }] };
  }
  if (x.tipo === "guia") return { texto: `${uno(["Te lo explico fácil:", "Mira, es así:", "Fácil:"])} ${x.g.t}`, sub: x.g.para, lista: x.g.pasos, acciones: [x.g.k !== "ayuda" && { n: "Ir a " + x.g.t, f: () => ir(x.g.k) }, { n: "Abrir la Ayuda", f: () => ir("ayuda") }].filter(Boolean) };
  if (x.tipo === "lugares") {
    if (x.directo) { ir(x.l[0].r); return { cerrar: true }; }
    return { texto: x.l.length === 1 ? "Está aquí 👇" : "Puede ser alguno de estos:", filas: x.l.map(l => ({ t: l.t, d: l.d, i: l.i, ir: l.r })) };
  }
  return { texto: uno([`Eso todavía no me lo enseñaron, ${j} 😅`, `Uy, esa no me la sé, ${j}.`]) + " ¿Lo guardo como nota para que no se pierda?", acciones: [{ n: "Guardar como nota", primario: true, f: () => responder(Object.assign({ tipo: "nota" }, armarNota(x.texto || ""))) }, { n: "Ver qué puedo hacer", f: () => responder({ tipo: "capacidades" }) }] };
}

// ---------------------------------------------------------------- pantalla
const MIC = html`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4"/></svg>`;
const EJEMPLOS = ["Anota que ", "¿Qué tengo hoy?", "¿Cómo vamos?", "¿Qué deja más?", "Gasté 25 en gasolina", "Mis pendientes", "Cuéntame un chiste"];
let HILO = [];   // la conversación dura lo que dura la sesión
export default function Friday({ cerrar }) {
  D.useDatos();
  const [, pintar] = useState(0), [q, setQ] = useState(""), [oye, setOye] = useState(false), [piensa, setPiensa] = useState(false);
  const inp = useRef(), fin = useRef(), rec = useRef(null);
  const Voz = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
  useEffect(() => { inp.current && inp.current.focus(); return () => { try { rec.current && rec.current.abort(); } catch (e) { } }; }, []);
  useEffect(() => { fin.current && fin.current.scrollIntoView({ block: "end" }); });
  const poner = r => { if (!r) return; if (r.cerrar) { cerrar(); return; } HILO = [...HILO.slice(-30), Object.assign({ de: "f" }, r)]; pintar(v => v + 1); };
  const enviar = texto => {
    const t = String(texto === undefined ? q : texto).trim(); if (!t) return;
    HILO = [...HILO.slice(-30), { de: "yo", texto: t }]; setQ("");
    let r; try { r = responder(entender(t)); } catch (e) { r = { texto: "Uy, se me cruzaron los cables 🤖 Prueba con otras palabras." }; }
    if (r && r.cerrar) { poner(r); return; }
    // un momento «escribiendo…»: se siente como una conversación y no como un formulario
    setPiensa(true); pintar(v => v + 1);
    setTimeout(() => { setPiensa(false); poner(r); }, 380 + Math.floor(Math.random() * 380));
  };
  const accion = (m, a) => () => { m.usado = true; let r; try { r = a.f(); } catch (e) { r = { texto: e.message || "No se pudo." }; } if (r === undefined) { cerrar(); return; } poner(r); pintar(v => v + 1); };
  const dictar = () => {
    if (oye) { try { rec.current.stop(); } catch (e) { } return; }
    try {
      const R = new Voz(); rec.current = R; R.lang = "es-PE"; R.interimResults = false; R.maxAlternatives = 1;
      R.onresult = e => { const t = e.results[0][0].transcript; setOye(false); enviar(t); };
      R.onerror = () => setOye(false); R.onend = () => setOye(false);
      setOye(true); R.start();
    } catch (e) { setOye(false); }
  };
  const elegir = e => { if (/\s$/.test(e)) { setQ(e); inp.current && inp.current.focus(); } else enviar(e); };
  return html`<${Hoja} titulo="FRIDAY" sub="tu asistente, siempre a la orden" cerrar=${cerrar} media clase="friday"
      pie=${html`<form class="fr-entrada" onSubmit=${e => { e.preventDefault(); enviar(); }}>
        ${Voz && html`<button type="button" class=${"fr-mic" + (oye ? " oye" : "")} onClick=${dictar} title=${oye ? "Te escucho… toca para parar" : "Dictar"} aria-label="Dictar">${MIC}</button>`}
        <input ref=${inp} class="entrada" value=${q} onInput=${e => setQ(e.target.value)} placeholder=${oye ? "Te escucho…" : "Anota, busca o pregunta…"} autocomplete="off" enterkeyhint="send" aria-label="Escríbele a FRIDAY" />
        <${Boton} tipo="primario" icono="send" titulo="Enviar" enviar />
      </form>`}>
    ${!HILO.length && html`<div class="fr-vacio"><span class="ico oro"><${Icono} n="sparkles" /></span>
      <p><b>${saludoHora()}, ${jefe()}${nombreYo() ? " " + nombreYo() : ""} 👋 Soy FRIDAY.</b> ${resumenHoy()} Escríbeme o díctame como le hablarías a una persona: anoto, busco y te cuento cómo va el negocio.</p>
      <div class="fr-chips">${EJEMPLOS.map(e => html`<button type="button" class="chip" onClick=${() => elegir(e)}>${e.trim()}${/\s$/.test(e) ? "…" : ""}</button>`)}</div>
      <p class="nota">Trabajo dentro de tu celular: respondo al instante, funciono sin señal y nada de tus clientes sale de la app.</p></div>`}
    <div class="fr-hilo" aria-live="polite">${HILO.map((m, i) => m.de === "yo" ? html`<div class="fr-yo" key=${i}>${m.texto}</div>` : html`<div class=${"fr-ella" + (m.ok ? " ok" : "")} key=${i}>
      ${m.texto && html`<b>${m.texto}</b>`}${m.sub && html`<p>${m.sub}</p>`}
      ${m.lista && m.lista.length > 0 && html`<ul>${m.lista.map(x => html`<li>${x}</li>`)}</ul>`}
      ${m.filas && html`<div class="fr-filas">${m.filas.map(f => html`<div class=${"fr-fila" + (f.rojo ? " rojo" : "") + (f.listo ? " listo" : "")}>
        ${f.i && html`<${Icono} n=${f.i} t=${18} />`}<div><b>${f.t}</b>${f.d && html`<small>${f.d}</small>`}</div>
        ${f.ir && html`<${Boton} chico onClick=${() => { cerrar(); ir(f.ir); }}>Ir<//>`}
        ${f.hecho && !f.listo && html`<${Boton} chico icono="check" titulo="Marcar como hecho" onClick=${() => { f.hecho(); f.listo = true; pintar(v => v + 1); }} />`}</div>`)}</div>`}
      ${m.acciones && !m.usado && html`<div class="fr-acc">${m.acciones.map(a => html`<${Boton} chico tipo=${a.primario ? "primario" : ""} icono=${a.i} onClick=${accion(m, a)}>${a.n}<//>`)}</div>`}
    </div>`)}${piensa && html`<div class="fr-ella fr-escribe" role="status" aria-label="FRIDAY está escribiendo"><span></span><span></span><span></span></div>`}<div ref=${fin}></div></div>
  <//>`;
}
