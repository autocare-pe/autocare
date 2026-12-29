// AUTOCARE · FRIDAY: la conversación de todos los días (saludos, notas, gastos, «¿cómo vamos?», encontrar cosas, guías).
// Entiende con reglas, en el propio aparato: es gratis, responde al instante, funciona sin señal y ningún dato de tus
// clientes sale de la app (Ley 29733). Lo que hace como agente (citas, cobros, mensajes…) está en friday-agente.js.
//  · Lo que se puede deshacer lo hace solo y ofrece «Deshacer» (Nielsen, heurística 3: control y libertad del usuario).
//  · Lo que mueve plata o le llega a un cliente se confirma antes, porque ahí el error cuesta.
import * as D from "./datos.js";
import * as N from "./negocio.js";
import { ir, itemsNav, puedeRuta } from "./app.js";
import { GUIAS, GLOSARIO } from "./guias.js";
import { CATEGORIAS_GASTO, METODOS } from "./esquema.js";
import { hoy, sumarDias, inicioSemana, inicioMes, fechaLarga, soles, norm, nombreDe } from "./util.js";
import { uno, jefe, saludoHora, METAS_MES, CHISTES, fechaDe, horaDeFrase, minutosDe, horaEn, palabras, raiz, puntaje, cubre, buscarLugar, clientesEn, yoId, IA } from "./friday-base.js";

// ---------------------------------------------------------------- entender
export const CAT_CLAVES = { combustible: "gasolina combustible grifo petroleo gas glp", insumos: "shampoo champu cera producto productos insumo insumos microfibra microfibras pano panos esponja quimico desengrasante silicona ambientador",
  movilidad: "pasaje pasajes taxi peaje movilidad estacionamiento cochera", marketing: "publicidad anuncio anuncios volante volantes flyer imprenta sticker stickers facebook instagram tiktok",
  equipos: "herramienta herramientas aspiradora hidrolavadora equipo equipos balde baldes manguera pulidora", mantenimiento: "mantenimiento reparacion taller aceite llanta llantas",
  telefono: "recarga celular internet plan datos", personal: "ayudante jornal propina" };
export const rango = n => {
  const H = hoy();
  if (/\bayer\b/.test(n)) return { d: sumarDias(H, -1), h: sumarDias(H, -1), n: "ayer" };
  if (/\b(esta |la )?semana\b/.test(n)) return { d: inicioSemana(H), h: H, n: "esta semana" };
  if (/\b(este |el )?mes\b/.test(n)) return { d: inicioMes(H), h: H, n: "este mes" };
  return { d: H, h: H, n: "hoy" };
};
// ¿Es para hacer o para pensar? «Escríbeme un post», «¿conviene…?» o «¿qué hago si…?» no son órdenes: piden crear, aconsejar o
// explicar. Van a su cerebro, y no a la regla que comparte una palabra suelta con la frase («frase» → «Frase gancho»).
const COSA = "textos?|frases?|guion|guiones|posts?|publicacion|publicaciones|mensajes?|nombres?|eslogan|slogan|caption|historias?|promo|promos|promocion|promociones|ofertas?|plan|lista|resumen|carta|correo|anuncios?|ideas?|respuestas?|explicacion|estrategias?|campana|sorteo|concurso|titulos?|bio|descripcion|volante|consejos?|tips?|formas?|maneras?|opciones|razones|excusa|argumentos?";
const LIBRES = [
  new RegExp("^(?:me )?(?:inventa|redacta|escribe|crea|haz|arma|da|di|piensa|prepara|propon|sugiere|recomienda|pasa|genera|busca|quiero|necesito|quisiera|busco|dame|dime|hazme|escribeme|redactame|inventame|creame|armame|pasame|proponme|sugiereme|preparame|generame)(?:me|nos)?(?: \\w+){0,3} (?:" + COSA + ")\\b"),
  /^(corrige|corrigeme|traduce|traduceme|resume|resumeme|mejora|explica|explicame|cuentame|aconsejame|ayudame|inspirame|motivame|compara|comparame|convence|convencela|dime algo|hablame de)\b/,
  /\b(que (opinas|piensas|crees|recomiendas|aconsejas|sugieres|harias)|que me (recomiendas|aconsejas|sugieres)|(es|seria) buena idea|conviene|vale la pena|cual es (la|el) mejor (hora|dia|forma|manera|momento|producto|precio)|la mejor (hora|forma|manera)|por que|que tal si|y si (hago|hacemos|ofrezco|ofrecemos|bajo|bajamos|subo|subimos|pongo|ponemos))\b/,
  /^(que hago (si|con|cuando|para)|que hacemos (si|con|cuando|para)|que le (digo|puedo decir|explico|ofrezco)|que puedo (hacer|decir|ofrecer|publicar|regalar)|como (hago|hacer|hacemos|puedo|podemos|podria|convenzo|convencer|consigo|conseguir|conseguimos|logro|lograr|mejoro|mejorar|saco|sacar|quito|quitar|limpio|limpiar|lavo|lavar|(le|les) \w+|vendo|vender|vendemos|atraigo|atraer|fidelizo|fidelizar|trato|evito|evitar|explico|explicar|hablo|empiezo|organizo))\b/,
  /^(quiero|quisiera|necesito|me gustaria|queremos) (vender|conseguir|tener|ganar|atraer|llegar|mejorar|aprender|saber|entender|que me)\b/
];
export const esLibre = texto => { const n = norm(texto).replace(/[¿?¡!.,;:«»"]/g, " ").replace(/\s+/g, " ").trim().replace(/^(oye |hey |hola )?friday /, ""); return LIBRES.some(r => r.test(n)); };
/** Convierte la frase en una intención. */
export function entenderCharla(texto) {
  const crudo = String(texto || "").trim().replace(/^(oye\s+|hey\s+|hola\s+)?friday[,:\s]*/i, "").trim();
  const n = norm(crudo).replace(/[¿?¡!]/g, " ").replace(/\s+/g, " ").trim();   // sin signos: «¿cómo…?» empieza por «como»
  if (!n) return { tipo: "vacio" };
  if (/^(gracias|muchas gracias|mil gracias|grax)\b/.test(n) && n.split(" ").length <= 4) return { tipo: "gracias" };
  if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|que tal|ok|okey|listo|ya|dale)\b/.test(n) && n.split(" ").length <= 3) return { tipo: "saludo" };
  if (/^(ayuda|que puedes hacer|que sabes hacer|que haces|opciones|ejemplos|comandos|habilidades)\b|\bque (mas |otras cosas |cosas )?(puedes|sabes) hacer\b/.test(n)) return { tipo: "capacidades" };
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

  // cómo se hace algo. Solo si la guía habla de lo que preguntas: si no, mejor pensarlo que contestar otra cosa
  const libre = esLibre(crudo), q = palabras(crudo), guia = buscarGuia(crudo);
  if (/^(como|que es|que significa|para que sirve|explicame)\b/.test(n) && guia && guia.c >= (libre ? .99 : .5) && guia.s >= 4) return { tipo: "guia", g: guia };

  // encontrar o ir
  const manda = /^(abre|abrir|ir a|ve a|vamos a|llevame|muestrame|muestra)\b/.test(n);
  const exacto = itemsNav().filter(puedeRuta).find(i => norm(i.n) === n.replace(/^(la|el|los|las|mis?) /, "")); if (exacto) return { tipo: "lugares", l: [{ t: exacto.n, d: exacto.d || "", i: exacto.i, r: exacto.r }], directo: true };
  const l = buscarLugar(crudo);
  const buenos = libre ? [] : l.filter(x => x.c >= .5);
  if (l.length && manda) return { tipo: "lugares", l, directo: l.length === 1 || l[0].s >= l[1].s + 2 };
  if (buenos.length && (/^(donde|busca|buscar|encuentra|como|en donde|cual es)\b/.test(n) || (q.length <= 3 && buenos[0].s >= 4 && buenos[0].c >= .6))) return { tipo: "lugares", l: buenos, directo: false };
  if (!libre && guia && q.length <= 3 && guia.c >= .6 && guia.s >= 4) return { tipo: "guia", g: guia };
  return { tipo: "nose", texto: crudo };
}
/** Lo que más se parece a la frase. No es una respuesta: se ofrece como «¿es algo de esto?» cuando nadie la entendió. */
export function parecidos(texto) {
  const g = buscarGuia(texto), l = buscarLugar(texto).filter(x => x.s >= 2).slice(0, 3).map(x => ({ t: x.t, d: x.d, i: x.i, ir: x.r }));
  return g && g.s >= 4 && g.k !== "ayuda" && !l.some(x => x.t === g.t) ? [{ t: g.t, d: g.para, i: "circle-help", ir: g.k }, ...l].slice(0, 3) : l;
}
export function armarNota(frase) {
  // «en 20 minutos», «en 2 horas»: la hora sale sola
  const en = frase.match(/\b(?:dentro de|en)\s+((?:\d+|un|una|dos|tres|cinco|diez|quince|veinte|treinta|cuarenta|media)\s*(?:minutos?|min|horas?)(?:\s+y\s+(?:media|cuarto))?)\b/i), falta = en ? Math.round(minutosDe(en[1])) : 0;
  if (falta) frase = frase.replace(en[0], " ").replace(/\s+/g, " ").trim();
  const f = fechaDe(frase), h = horaDeFrase(f.resto), cs = clientesEn(h.resto), c = cs.length === 1 ? cs[0] : null;
  if (falta && !h.hora) h.hora = horaEn(falta);
  let titulo = h.resto.replace(/^(que|de)\s+/i, "").replace(/\s+(para|el|a)\s*$/i, "").trim();
  titulo = titulo.charAt(0).toUpperCase() + titulo.slice(1);
  return { titulo: titulo || frase.trim(), fecha: f.fecha || hoy(), hora: h.hora, cliente: c, falta };
}
export function buscarGuia(texto) {
  const q = palabras(texto); if (!q.length) return null; let mejor = null;
  Object.keys(GUIAS).forEach(k => {
    const g = GUIAS[k]; if (!g || !g.t) return;
    const s = puntaje(q, g.t) * 3 + puntaje(q, g.para || "") + (g.pasos || []).reduce((a, p) => a + Math.min(2, puntaje(q, p)), 0);
    if (s && (!mejor || s > mejor.s)) mejor = { s, c: cubre(q, [g.t, g.para, ...(g.pasos || []), ...(g.datos || []).flat()].join(" ")), k, t: g.t, para: g.para, pasos: (g.pasos || []).slice().sort((a, b) => puntaje(q, b) - puntaje(q, a)).slice(0, 3) };
  });
  (GLOSARIO || []).forEach(x => { const t = Array.isArray(x) ? x[0] : x.t, d = Array.isArray(x) ? x[1] : x.d; if (!t) return; const s = puntaje(q, t) * 4; if (s >= 4 && (!mejor || s > mejor.s)) mejor = { s, c: cubre(q, t), k: "ayuda", t, para: d, pasos: [] }; });
  return mejor;
}

// ---------------------------------------------------------------- lo que sabe hacer (para mostrarlo con ejemplos)
const HABILIDADES = [
  { t: "Agenda", i: "calendar-days", l: ["Agenda a alguien mañana a las 10", "¿A qué hora estoy libre el sábado?", "Mueve una cita", "¿Qué tengo esta semana?"] },
  { t: "En la calle", i: "navigation", l: ["¿Cuál es mi siguiente cita?", "Voy en camino", "Ruta de hoy", "¿Va a llover mañana?"] },
  { t: "Mientras lavas", i: "droplets", l: ["¿Cómo va el servicio?", "Pon 10 minutos para el shampoo", "Paso listo", "Manos libres"] },
  { t: "Clientes", i: "users", l: ["¿A quién le toca volver?", "Me dicen que está caro", "Nuevo cliente", "Cumpleaños"] },
  { t: "Plata", i: "banknote", l: ["¿Quién me debe?", "¿Cuánto cuesta el Impecable para SUV?", "Cobré 70 con Yape", "Gasté 25 en gasolina"] },
  { t: "Tu día", i: "sun", l: ["Empecemos el día", "¿Qué hago ahora?", "Prepara mañana", "Cierra el día"] },
  { t: "En el taller", i: "spray-can", l: ["¿Cómo saco chicle del asiento?", "Diluye 1 a 10 en 1 litro", "Trucos", "Practicar con un cliente difícil"] },
  { t: "Fotos e historias", i: "camera", l: ["Precio con una foto", "Historia del antes y después", "Historia con mis horas libres", "Tapa una placa", "Agrega una reseña de Google"] },
  { t: "Ideas y textos", i: "sparkles", ia: true, l: ["Escríbeme un post para Instagram", "Dame ideas para conseguir clientes", "¿Qué le digo a un cliente molesto?", "¿Cómo saco una mancha de café del asiento?"] },
  { t: "Negocio", i: "chart-column", l: ["¿Cómo vamos?", "¿Qué deja más?", "¿Qué publico hoy?", "¿Qué falta comprar?"] },
  { t: "Aprender y revisar", i: "graduation-cap", l: ["Enséñame a usar la app", "¿Funciona todo?"] },
  { t: "Seguridad", i: "shield-check", l: ["¿Quién está conectado?", "Bloquea la app", "Me robaron el celular"] },
  { t: "Yo", i: "sliders-horizontal", l: ["Activa la voz", "Sígueme", "Sal a la pantalla", "No me molestes", "Cambia de color", "Prende las animaciones"] }
];
export const habilidades = () => HABILIDADES.filter(x => !x.ia || IA.posible);

// ---------------------------------------------------------------- responder (y actuar)
export function guardarNota(x) {
  const r = D.guardar("tareas", { fecha: x.fecha, hora: x.hora || "", titulo: x.titulo, tipo: "nota", prioridad: "media", hecho: false, asignadoId: yoId(), clienteId: x.cliente ? x.cliente.id : "", origen: "friday" });
  return r && r.id;
}
/** Devuelve la respuesta como { texto, lista?, acciones? }. Las acciones son botones. */
export function responderCharla(x) {
  const H = hoy(), j = jefe();
  if (x.tipo === "saludo") return { texto: uno([`¡A la orden, ${j}! ¿Qué anoto o qué buscamos?`, `Aquí estoy, ${j} 🫡 Dime y lo hago.`, `${saludoHora()}, ${j}. ¿En qué te ayudo?`, `Lista y despierta, ${j} ☕ ¿Qué necesitas?`]) };
  if (x.tipo === "gracias") return { texto: uno([`¡Para eso estoy, ${j}! 😎`, `De nada, ${j}. Cuando quieras.`, "Un placer. Aquí sigo, por si acaso 🤖", `Con gusto, ${j}. ¡A seguir brillando! ✨`]) };
  if (x.tipo === "chiste") return { texto: uno(CHISTES), acciones: [{ n: "Otro", i: "rotate-ccw", f: () => responderCharla({ tipo: "chiste" }) }, { n: "Ya, a trabajar", f: () => responderCharla({ tipo: "midia", fecha: H }) }] };
  if (x.tipo === "quien") return { texto: "Soy FRIDAY, la asistente de AUTOCARE 🤖", sub: `Agendo, escribo mensajes, registro cobros, te recuerdo lo pendiente y te cuento cómo va el negocio. Tú mandas, ${j}; yo te cubro la espalda.`,
    acciones: [{ n: "¿Qué puedes hacer?", f: () => responderCharla({ tipo: "capacidades" }) }] };
  if (x.tipo === "animo") return { texto: uno([`Ánimo, ${j} 💪 Un auto a la vez y se llega.`, `Respira hondo, ${j}. Lo difícil ya lo empezaron, y eso es lo que más cuesta.`, `Hasta los mejores tienen días pesados, ${j}. Vamos por lo más importante y lo demás espera.`]),
    acciones: [{ n: "¿Qué es lo más importante hoy?", primario: true, f: () => responderCharla({ tipo: "midia", fecha: H }) }, { n: "Cuéntame un chiste", f: () => responderCharla({ tipo: "chiste" }) }] };
  if (x.tipo === "capacidades" || x.tipo === "vacio") return { texto: `Soy tu agente, ${j}: dime qué necesitas y lo hago. Toca un ejemplo:`, grupos: habilidades() };
  if (x.tipo === "nota") {
    if (!D.puedeEditar("tareas")) return { texto: `Con tu usuario no puedo guardar seguimientos, ${j}. Pídele a quien administra la app que te dé el permiso.` };
    const id = guardarNota(x);
    return { ok: true, texto: uno([`Anotado, ${j} ✍️ «${x.titulo}»`, `Listo, ya no se te olvida: «${x.titulo}»`, `Hecho. Lo dejé en tus pendientes: «${x.titulo}»`]),
      sub: [x.fecha === H ? "para hoy" : fechaLarga(x.fecha), x.hora && "a las " + x.hora, x.cliente && "cliente: " + nombreDe(x.cliente), x.hora && "si tienes Telegram conectado, te aviso ahí"].filter(Boolean).join(" · "),
      acciones: [{ n: "Deshacer", i: "rotate-ccw", f: () => { D.borrar("tareas", id); return { texto: "Listo, la borré. Aquí no pasó nada 😉" }; } }, { n: "Ver mis pendientes", f: () => responderCharla({ tipo: "pendientes" }) }] };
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
      acciones: [{ n: "¿Qué deja más?", f: () => responderCharla({ tipo: "dejamas" }) }, { n: "Ver el tablero", f: () => ir("tablero") }] };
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
    if (x.directo) { ir(x.l[0].r); return { ok: true, cerrar: true, texto: `Aquí está: ${x.l[0].t}.` }; }
    return { texto: x.l.length === 1 ? "Está aquí 👇" : "Puede ser alguno de estos:", filas: x.l.map(l => ({ t: l.t, d: l.d, i: l.i, ir: l.r })) };
  }
  return { texto: uno([`Eso todavía no me lo enseñaron, ${j} 😅`, `Uy, esa no me la sé, ${j}.`]) + " ¿Lo guardo como nota para que no se pierda?", acciones: [{ n: "Guardar como nota", primario: true, f: () => responderCharla(Object.assign({ tipo: "nota" }, armarNota(x.texto || ""))) }, { n: "Ver qué puedo hacer", f: () => responderCharla({ tipo: "capacidades" }) }] };
}
