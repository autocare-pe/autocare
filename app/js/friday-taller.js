// AUTOCARE · FRIDAY: lo que enseña y lo que revisa. Todo corre en el propio equipo: es gratis para siempre y funciona sin señal.
//  · Trucos del oficio: cómo sacar cada mancha, con lo que NO hay que hacer y de dónde sale el consejo.
//  · El mezclador (cuánta agua y cuánto producto), la práctica con clientes difíciles y las clases para usar la app.
//  · «¿Funciona todo?»: prueba cada automático en ese momento y dice cuál falta y dónde se arregla.
//  · Tapar placas en una foto y la historia con las horas libres.
//  · Su color y sus animaciones.
import * as D from "./datos.js";
import * as N from "./negocio.js";
import { api, aparato } from "./api.js";
import { ir } from "./app.js";
import { norm, soles, hoy, plural, sumarDias, inicioSemana, fechaCorta } from "./util.js";
import { jefe, gusto, uno } from "./friday-base.js";
import { clima } from "./friday-mas.js";
import { responderCharla } from "./friday-charla.js";
import { hayNube } from "./friday-cerebro.js";

const btnIr = (n, r, i) => ({ n, i, f: () => { ir(r); return { quieta: true, cerrar: true }; } });
const btnDecir = (n, t, i) => ({ n, i, di: t || n });
/** Las piezas que se tocan (mezclador, práctica, fotos…) llegan recién cuando alguien las pide */
const pieza = async (cual, r) => Object.assign({}, r, { comp: (await import("./friday-piezas.js"))[cual], mem: r.mem || {} });
const deFotos = async (cual, r) => Object.assign({}, r, { comp: (await import("./friday-fotos.js"))[cual], mem: r.mem || {} });
/** «Reseña 5 Carlos Medina: quedó como nuevo»: la guarda y pregunta si va a la página. La copias tal cual de Google. */
const RESENA = /^\s*rese[ñn]a(?:\s+de\s+google)?\s+([1-5])(?:\s*estrellas?)?[\s,:-]+([^:\n]{2,60}):\s*([\s\S]{3,900})$/i;
function resenaNueva(t) {
  const m = String(t).match(RESENA), nombre = m[2].trim().split(/\s+/), n = nombre.length > 1 ? `${nombre[0]} ${nombre[1][0].toUpperCase()}.` : nombre[0];
  if (!D.puedeEditar("resenas")) return { texto: `Con tu usuario no puedo guardar reseñas, ${jefe()}.` };
  const r = D.guardar("resenas", { fecha: hoy(), nombre: n, estrellas: Number(m[1]), texto: m[3].trim(), servicio: "", origen: "google", publicar: false });
  return { ok: true, texto: `${"★".repeat(Number(m[1]))} ${n}: «${m[3].trim()}»`, sub: "¿La muestro en tu página?", acciones: [{ n: "Sí, en mi página", i: "check", primario: true, f: () => { D.cambiar("resenas", r.id, { publicar: true }); return { ok: true, animo: "feliz", texto: "Lista: ya sale en tu página, con la etiqueta de Google." }; } }, { n: "Solo guardarla", f: () => ({ texto: "Guardada. La ves en Resultados › Reseñas." }) }, { n: "Borrarla", i: "trash-2", f: () => { D.borrar("resenas", r.id); return { texto: "Borrada." }; } }] };
}

// ---------------------------------------------------------------- trucos del oficio
// Cada uno: qué hacer, en orden y en pocas palabras; qué no hacer; y la fuente. Lo que no tiene fuente publicada se dice: «regla del oficio».
export const TRUCOS = [
  { k: "sinmarcas", n: "Que el agua no deje marcas", c: "Sin marcas", i: "sun", re: /^(?=.*\b(evit\w*|preven\w*|sin (marcas?|manchas?)|no (queden?|quede|dejar|deje|dejen|marque|marquen))\b)(?=.*\b(marcas?|manchas?|gotas?|agua)\b)/,
    p: ["Empieza temprano o busca sombra. Si el capó quema la mano, espera a que enfríe.", "Por partes: champú, enjuague y secado de un lado antes de pasar al otro.", "Seca primero los vidrios y los espejos: ahí es donde más se nota.", "Abre y cierra puertas y maletera, y seca lo que chorrea: esas gotas marcan después.", "Termina con cera o sellador: el agua resbala y lo que quede sale más fácil."],
    no: "Dejar que el auto se seque solo al sol.", f: "Adam's Polishes y Mike Phillips (Autogeek)" },
  { k: "vidrioagua", n: "Marcas de agua en los vidrios", c: "Agua en los vidrios", i: "droplets", re: /^(?=.*\b(vidrios?|parabrisas|lunas?|ventanas?|espejos?)\b)(?=.*\b(sarro|marcas?|manchas?|gotas?|agua|lluvia)\b)/,
    p: ["A la sombra y con el vidrio frío: lava y seca.", "Vinagre blanco con agua, mitad y mitad, en un paño. Un minuto encima, sin que se seque; enjuaga y seca.", "¿Sigue? Pulidor de lunas con esponja, a mano, en un cuadro del tamaño de una hoja. Limpia y mira.", "¿Todavía sigue? Ya mordió el vidrio: a mano no sale. Díselo al cliente antes de empezar."],
    no: "Usar el pulidor de lunas en la pintura, en plásticos o en la lámina polarizada. Y nunca juntes vinagre con lejía: suelta un gas tóxico.", f: "Mike Phillips (Autogeek) y la ficha del pulidor" },
  { k: "lluvia", n: "Auto que pasó por la lluvia", c: "Después de la lluvia", i: "cloud", re: /\b(llovio|despues de la lluvia|lluvia con (tierra|polvo)|barro)\b/,
    p: ["No le pases un trapo: la tierra mojada raya.", "Enjuaga de arriba abajo hasta que deje de caer tierra.", "Champú, enjuague y secado con microfibra limpia.", "Limpia también las gomas de las plumillas: si no, vuelven a rayar el vidrio."],
    no: "Dejar que el sol seque las gotas.", f: "regla del oficio" },
  { k: "ceniza", n: "Ceniza o polvo de volcán", c: "Ceniza", i: "cloud", re: /\b(ceniza|volcan|volcanic[oa]|misti|sabancaya|ubinas)\b/,
    p: ["No pases un trapo en seco: raya como una lija.", "Enjuaga con bastante agua, del techo hacia abajo.", "Lava con champú neutro y dos baldes: uno con champú y otro para enjuagar el guante.", "Moja el parabrisas antes de usar las plumillas."],
    no: "Sacudirla o prender las plumillas en seco.", f: "USGS, el servicio geológico de EE. UU., y Kelley Blue Book" },
  { k: "ave", n: "Excremento de pájaro", c: "Pájaro", i: "droplets", re: /\b(pajaros?|palomas?|aves?|excrementos?|caca|guano)\b/,
    p: ["Moja una microfibra y déjala encima un par de minutos, para que ablande.", "Levántalo sin frotar.", "Enjuaga y seca."],
    no: "Rascarlo seco o dejarlo para otro día: es ácido y marca la pintura.", f: "Detailed Image" },
  { k: "insectos", n: "Insectos pegados", c: "Insectos", i: "droplets", re: /\b(insectos?|mosquitos?|bichos?|moscas?)\b/,
    p: ["Moja bien la zona o rocía quitainsectos.", "Espera uno o dos minutos, sin que se seque.", "Pasa una microfibra suave y enjuaga."],
    no: "Rasparlos secos.", f: "Detailed Image" },
  { k: "brea", n: "Brea o alquitrán", c: "Brea", i: "spray-can", re: /\b(brea|alquitran|asfalto)\b/,
    p: ["A la sombra y con la pintura fría.", "Pon removedor de brea y espera unos minutos, sin dejar que se seque.", "Limpia con microfibra y lava la zona con champú.", "Vuelve a poner cera ahí: el removedor también se la lleva."],
    no: "Rasparla con la uña o con una espátula.", f: "Detailed Image" },
  { k: "resina", n: "Resina de árbol", c: "Resina", i: "spray-can", re: /\b(resinas?|savia|arbol(es)?)\b/,
    p: ["Moja una microfibra con alcohol isopropílico.", "Déjala encima unos 30 segundos, hasta un minuto.", "Frota suave, enjuaga y pon cera en esa zona."],
    no: "Usar quitaesmalte o acetona: dañan el barniz.", f: "guías de detailing" },
  { k: "sarro", n: "Marcas de agua en la pintura", c: "Agua en la pintura", i: "droplets", re: /\b(sarro|(manchas?|marcas?) de (agua|lluvia)|gotas? (de agua|de lluvia|secas?)|agua dura)\b/,
    p: ["A la sombra y con la pintura fría: lava y seca.", "Paño con vinagre blanco y agua, mitad y mitad. Unos segundos y enjuaga.", "Si queda algo, barra de arcilla bien mojada y sin apretar.", "Pon cera o sellador: el vinagre y la arcilla se lo llevan.", "¿La marca sigue? Ya mordió el barniz: eso sale con pulido."],
    no: "Dejar que el auto se seque solo al sol.", f: "Mike Phillips (Autogeek)" },
  { k: "freno", n: "Polvo de freno en los aros", c: "Aros", i: "circle-dot", re: /\b(polvo de freno|frenos?|aros?|rines?|oxido|hierro)\b/,
    p: ["Con el aro frío.", "Rocía removedor de hierro: se pone morado cuando está trabajando.", "Pasa la brocha y enjuaga antes de que se seque."],
    no: "Echarlo con el aro caliente o dejarlo secar. Si el aro es repintado o de aluminio sin barniz, prueba antes en la cara de atrás.", f: "Detailed Image" },
  { k: "cafe", n: "Café o gaseosa en el asiento", c: "Café en el asiento", i: "spray-can", re: /\b(cafe|gaseosas?|coca ?cola|inca ?kola|jugos?|vino|chicha|leche|refrescos?)\b/,
    p: ["Presiona con un paño seco para absorber. No frotes.", "Rocía limpiador de interiores diluido (1 a 10) y vuelve a presionar.", "Aspira la humedad y deja la puerta abierta para que seque."],
    no: "Agua caliente o secadora: el calor fija la mancha.", f: "guías de limpieza de tapices", d: 10 },
  { k: "grasa", n: "Grasa en la tela", c: "Grasa", i: "spray-can", re: /\b(grasas?|aceites?|grasos[oa])\b/,
    p: ["Echa bicarbonato y espera 15 minutos: absorbe la grasa.", "Aspira.", "Limpiador diluido (1 a 10), brocha suave y microfibra."],
    no: "Mojarla primero: se extiende.", f: "guías de limpieza de tapices", d: 10 },
  { k: "chicle", n: "Chicle", c: "Chicle", i: "circle", re: /\bchicles?\b/,
    p: ["Hielo dentro de una bolsa, apoyado encima, hasta que el chicle endurezca.", "Levántalo con una tarjeta de plástico.", "Limpia lo que quede con limpiador diluido."],
    no: "Jalarlo blando o echarle agua caliente.", f: "guías de limpieza de tapices" },
  { k: "pelos", n: "Pelos de mascota", c: "Pelos", i: "sparkles", re: /\b(pelos?|mascotas?|perros?|gatos?)\b/, cobra: 1,
    p: ["Aspira primero.", "Pasa un guante de goma, siempre hacia el mismo lado: los junta en montoncitos.", "Aspira otra vez."],
    no: "Ir y venir con el guante: los vuelve a repartir.", f: "guías de limpieza de tapices" },
  { k: "vidrios", n: "Vidrios sin rayas", c: "Vidrios", i: "sparkles", re: /\b(vidrios?|parabrisas|lunas?|espejos?)\b/,
    p: ["Dos microfibras: una con limpiavidrios y otra seca.", "Rocía el paño, no el vidrio.", "Por dentro de lado a lado y por fuera de arriba abajo: así sabes de qué lado quedó la raya."],
    no: "Hacerlo al sol o con el vidrio caliente.", f: "regla del oficio" },
  { k: "rayon", n: "¿Ese rayón sale?", c: "Rayones", i: "scan-line", re: /\b(rayon(es)?|rayad[oa]s?|rasgun[oa]s?|raya|rayas|swirls?)\b/,
    p: ["Limpia la zona y pasa la uña, cruzando el rayón.", "Si la uña no se engancha, casi siempre mejora con pulido.", "Si se engancha, pasó el barniz: necesita pintura."],
    no: "Prometer que sale antes de probar en un punto chico.", f: "regla del oficio" },
  { k: "olor", n: "Mal olor", c: "Mal olor", i: "cloud", re: /\b(olor(es)?|huele|apesta|cigarros?|humedad)\b/,
    p: ["Busca de dónde sale: alfombra mojada, comida, maletera.", "Aspira y limpia esa zona.", "Seca por completo: la humedad es la que lo trae de vuelta."],
    no: "Taparlo con más aroma.", f: "regla del oficio" },
  { k: "sol", n: "Lavar con sol fuerte", c: "Con sol", i: "sun", re: /\b(con|al|bajo el|mucho) sol\b/,
    p: ["Busca sombra o trabaja por partes: techo, un lado, el otro.", "Enjuaga cada parte antes de que el champú se seque.", "Seca al toque con una microfibra grande."],
    no: "Dejar secar el champú sobre la pintura.", f: "regla del oficio" }
];
const NO_ES_TRUCO = /^(anota|apunta|nota|recuerda|recuerdame|gaste|compre|pague|agenda|reserva|cuanto|precio|cotiza|escribe|escribele|manda|dile|quien|cual es|agrega|hay que comprar|falta comprar|nuevo|nueva|cobre|cobra)\b/;
const PIDE = /^(como|que (hago|uso|se usa|le echo|le pongo|echo|pongo)|con que|truco|trucos|sac[ao]r?|quit[ao]r?|limpi[ao]r?|lav[ao]r?|hay|tiene|cayo|mancha|manchas|manchado|se (pego|pegaron|mancho|derramo|ensucio)|le cayo|me (cayo|derramaron)|sale)\b|\btrucos?\b/;
export const trucoEn = n => (!NO_ES_TRUCO.test(n) && !/\b(inventario|stock|comprar|queda|quedan|citas?|clientes?|precio|publicar|post|historia)\b/.test(n) && PIDE.test(n) ? TRUCOS.find(x => x.re.test(n)) : null);
export function verTruco(x) {
  const s = x.cobra && N.serviciosActivos().find(y => /suciedad fuerte/i.test(y.nombre));
  return { texto: x.n, pasos: x.p, no: x.no, sub: s ? `Toma su tiempo: se cobra como «${s.nombre}» (+${soles(s.precio)}).` : "", nota: `Prueba primero en un punto escondido y no mezcles dos productos. Fuente: ${x.f}.`,
    acciones: [x.d && { n: "Cuánto mezclo", i: "flask-conical", f: () => mezclar(x.d) }, btnDecir("Otro truco", "Trucos", "list")].filter(Boolean) };
}
const listaTrucos = () => ({ texto: "¿Qué hay que sacar?", opciones: TRUCOS.map(x => ({ n: x.c, v: "truco: " + norm(x.n) })), sub: "Tócalo, o dímelo: «cómo saco chicle del asiento»." });

// ---------------------------------------------------------------- el mezclador
/** Entiende «1 a 10», «1:10», «al 10 %», «500 ml», «medio litro», «un balde de 10 litros» */
export function leerMezcla(txt) {
  const t = norm(txt).replace(/,(\d)/g, ".$1"); let r = 0, v = 0, m;
  if ((m = t.match(/\b1\s*(?:a|:|x|en|por|\/)\s*(\d{1,3})\b(?!\s*(?:ml|l|lt|lts|litros?)\b)/))) r = Number(m[1]);
  else if ((m = t.match(/\b(\d{1,2}(?:\.\d)?)\s*(?:%|por ciento)/)) && Number(m[1]) > 0) r = Math.round((100 / Number(m[1]) - 1) * 10) / 10;
  if (/\blitro y medio\b/.test(t)) v = 1500; else if (/\bmedio litro\b/.test(t)) v = 500; else if (/\bun litro\b/.test(t)) v = 1000;
  else if ((m = t.match(/\b(\d+(?:\.\d+)?)\s*(ml|mililitros|cc)\b/))) v = Number(m[1]);
  else if ((m = t.match(/\b(\d+(?:\.\d+)?)\s*(l|lt|lts|litros?)\b/))) v = Number(m[1]) * 1000;
  else if (/\bgalon\b/.test(t)) v = 3785;
  return { r: r >= 1 && r <= 400 ? r : 0, v: v >= 50 && v <= 50000 ? v : 0 };
}
/** 1 a 10 quiere decir 1 parte de producto y 10 de agua: 11 partes en total */
export function cuentaMezcla(r, v) { const red = x => (x >= 60 ? Math.round(x / 5) * 5 : Math.round(x)), p = red(v / (r + 1)); return { producto: p, agua: v - p }; }
const mezclar = (r, v) => pieza("Mezclador", { texto: "¿Cuánto producto pongo?", mem: { r: r || 10, v: v || 500 }, nota: "Si la etiqueta dice otra cosa, manda la etiqueta." });

// ---------------------------------------------------------------- ¿funciona todo?
// No supone nada: le pregunta en ese momento a cada pieza y muestra lo que contestó.
const haceDe = ms => { const m = Math.round((Date.now() - ms) / 60000); return m < 3 ? "recién" : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${plural(Math.round(m / 1440), "día")}`; };
export async function revisar() {
  const L = [], pon = (est, t, d, ir_) => L.push({ est, t, d, ir: est === "ok" || (est === "espera" && ir_ !== "ajustes") ? "" : ir_ }), admin = D.esAdmin(), t0 = performance.now();
  const pide = p => p.then(v => ({ v })).catch(e => ({ e })), medio = p => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("tardó")), 25000))]);
  let ms = 0;
  const [pub, inte, seg, pag, dia, ia, cl] = await Promise.all([
    pide(medio(api("publico", {}, { sinSesion: true, espera: 25000 }).then(r => { ms = performance.now() - t0; return r; }))),
    admin ? pide(medio(api("integraciones", {}, { espera: 25000 }))) : { v: null }, admin ? pide(medio(api("seguridad", { aparato: aparato() }, { espera: 25000 }))) : { v: null },
    pide(medio(fetch("./?v=" + Date.now(), { cache: "no-store" }).then(r => r.text()))), pide(medio(fetch("../assets/precios.js?v=" + Date.now(), { cache: "no-store" }).then(r => r.text()))),
    pide(medio(hayNube())), pide(medio(clima()))]);
  // 1 · donde se guarda todo
  if (pub.v) pon("ok", "Tu hoja de Google", `Contestó en ${(ms / 1000).toFixed(1)} segundos`); else pon("mal", "Tu hoja de Google", navigator.onLine === false ? "Estás sin internet: lo que anotes se guarda y sube después" : "No contestó ahora. Prueba en un minuto");
  if (pub.v) { const n = (pub.v.servicios || []).length, on = (pub.v.reservas || {}).activo !== false; if (on && n) pon("ok", "Reservas en tu página", `Abiertas, con ${n} servicios y sus precios`); else pon("falta", "Reservas en tu página", on ? "No hay servicios con precio" : "Están apagadas", on ? "config/servicios" : "config/horario"); }
  // 2 · avisos
  const it = inte.v, tg = it && it.telegram, P = it && it.tareas && it.tareas.opciones && it.tareas.opciones.piloto;
  if (admin && tg) {
    if (tg.mio) pon("ok", "Avisos por Telegram", `Le llegan a ${(tg.personas || []).join(" y ") || "ti"}`); else pon("falta", "Avisos por Telegram", tg.conectado ? "Falta conectar tu Telegram" : "Falta pegar el código del bot", "config/integraciones");
    if (P && P.on !== false && Date.now() - Number(P.ult || 0) < 50 * 60000) pon("ok", "Piloto automático", `Revisó todo ${haceDe(Number(P.ult))}`); else if (tg.mio) pon("falta", "Piloto automático", P ? "Parece detenido" : "Falta encenderlo", "piloto"); else pon("espera", "Piloto automático", "Se enciende solo cuando conectes Telegram", "config/integraciones");
  }
  // 3 · copias
  const u = seg.v && seg.v.respaldo && Number(seg.v.respaldo.ultimo);
  if (admin && seg.v) { if (u) pon("ok", "Copia de cada noche", `Última: ${haceDe(u)}. Solo copia si algo cambió`); else pon("falta", "Copia de cada noche", "La primera sale esta noche", "config/seguridad"); }
  const rv = seg.v && seg.v.revision;
  if (admin && rv && rv.puntos) { if (rv.mal) pon("falta", "Seguridad", `${rv.bien} de ${rv.puntos.length} puntos bien. Falta ver ${rv.mal === 1 ? "uno" : rv.mal}`, "config/seguridad"); else pon("ok", "Seguridad", `${rv.bien} de ${rv.puntos.length} puntos bien, revisado ${haceDe(rv.en)}`); }
  // 4 · la página y la app
  const mia = document.documentElement.dataset.version || "", nueva = pag.v && (pag.v.match(/data-version="([\d.]+)"/) || [])[1];
  const f = dia.v && Number((dia.v.match(/"t":(\d{13})/) || [])[1]);
  if (f) { if (Date.now() - f < 50 * 3600000) pon("ok", "Tu página se publica sola", `Última vez ${haceDe(f)}, con los precios de ese día`); else pon("falta", "Tu página se publica sola", `La última vez fue ${haceDe(f)}. Avísale a Claude`, ""); }
  if (nueva) { if (nueva === mia) pon("ok", "Tu app está al día", `Versión ${mia}`); else pon("falta", "Hay una versión nueva", `Tienes la ${mia} y ya salió la ${nueva}. Cierra la app y ábrela otra vez`, ""); }
  if (location.protocol === "https:" && "serviceWorker" in navigator) { if (navigator.serviceWorker.controller) pon("ok", "Funciona sin señal", "Lo que anotes sube solo cuando vuelva"); else pon("espera", "Funciona sin señal", "Desde la próxima vez que la abras", ""); }
  // 5 · yo
  if (ia.v) pon(gusto("nube") ? "ok" : "espera", "Mi IA", gusto("nube") ? "Prendida. Gratis, unas 400 preguntas al día" : "Lista y gratis. Está apagada", gusto("nube") ? "" : "ajustes");
  if (cl.v) pon("ok", "El clima", "Al día");
  const mal = L.filter(x => x.est === "mal" || x.est === "falta").length, bien = L.filter(x => x.est === "ok").length, orden = { mal: 0, falta: 1, espera: 2, ok: 3 };
  return { ok: !mal, animo: mal ? "" : "feliz", texto: mal ? `${bien} de ${L.length} funcionando. ${mal === 1 ? "Falta esto:" : `Faltan ${mal}:`}` : `Todo funciona, ${jefe()} 🙌`,
    filas: L.sort((a, b) => orden[a.est] - orden[b.est]).map(x => ({ t: x.t, d: x.d, est: x.est, ir: x.ir && x.ir !== "ajustes" ? x.ir : "", toca: x.ir === "ajustes" ? () => { gusto("nube", true); return { ok: true, texto: "Listo: prendí mi IA ✨", sub: "Antes de preguntarle tapo nombres, teléfonos, placas y direcciones." }; } : null, tocaN: "Prender" })),
    nota: "Lo acabo de probar, no es un dato guardado.", acciones: [btnDecir("Probar otra vez", "¿Funciona todo?", "refresh-cw")] };
}

// ---------------------------------------------------------------- ¿cómo vamos? Lo mismo de siempre, y las últimas seis semanas en barras
async function comoVamos() {
  const r = await responderCharla({ tipo: "comovamos" }), H = hoy(), lun = inicioSemana(H), ots = D.lista("ordenes").filter(o => !o.prueba && o.estado === "entregado");
  const l = Array.from({ length: 6 }, (_, i) => sumarDias(lun, (i - 5) * 7)).map((a, i) => ({ n: i === 5 ? "Esta" : fechaCorta(a).replace(/^\S+\s/, ""), v: ots.filter(o => o.fecha >= a && o.fecha < sumarDias(a, 7)).length }));
  return l.some(x => x.v) ? pieza("Semanas", Object.assign({}, r, { mem: { l } })) : r;
}

// ---------------------------------------------------------------- sus animaciones y su color
export const pideCalma = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export async function moverse(si) { const m = await import("./main.js"); m.aplicarMov(si ? "completo" : "suave"); dispatchEvent(new Event("resize")); }
async function animaciones(t, n) {
  if (/\b(quita|quitar|apaga|apagar|desactiva|sin|menos|no quiero|deten)\b/.test(n)) { await moverse(false); return { ok: true, texto: "Listo: me quedo quieta 🤫", sub: "Para que vuelvan: «prende las animaciones»." }; }
  await moverse(true);
  return { ok: true, animo: "feliz", texto: "¡Prendidas! Ahora sí me muevo 🚗", sub: pideCalma() ? `Tu ${/iP(hone|ad)/.test(navigator.userAgent) ? "iPhone" : "equipo"} tiene «Reducir movimiento», por eso no las veías. Aquí ya no manda: se ven igual, en la app y en tu página.` : "Si tu iPhone está en modo de bajo consumo, los videos no arrancan solos: carga la batería y listo.", nota: "Se guarda en este equipo. Para apagarlas: «quita las animaciones»." };
}
const COLORES = { blanco: ["Blanco", "#FFFFFF"], plata: ["Plata", "#C9CDD2"], negro: ["Negro", "#3A3D40"], rojo: ["Rojo", "#E5383B"], azul: ["Azul", "#3B82F6"], lima: ["Lima", "#D0FF14"], amarillo: ["Amarillo", "#FFC91F"], verde: ["Verde", "#2FA866"] };
// su color de fábrica es el lima; con otro, se usa la gota blanca con esa pintura encima (friday.css)
export function vestir() { const k = gusto("pintura"), c = k !== "lima" && COLORES[k], r = document.documentElement; if (c) { r.style.setProperty("--cr-pintura", c[1]); r.dataset.pintura = k; } else { r.style.removeProperty("--cr-pintura"); delete r.dataset.pintura; } }
function pintura(t, n) {
  const k = Object.keys(COLORES).find(x => new RegExp("\\b" + x.replace(/o$/, "[oa]") + "\\b").test(n));
  if (k) { gusto("pintura", k); vestir(); return { ok: true, animo: "feliz", texto: uno([`Recién pintada de ${COLORES[k][0].toLowerCase()} 😎`, `¡${COLORES[k][0]}! ¿Qué tal me queda?`]) }; }
  return { texto: "¿De qué color me pinto?", opciones: Object.keys(COLORES).map(x => ({ n: COLORES[x][0], v: "ponte de color " + x })) };
}

// ---------------------------------------------------------------- lo que entiende
const NO_ES = /^(anota|apunta|nota|recuerda|recuerdame|agenda|gaste|compre|escribele|mandale|dile)\b/;
export const TALLER = [
  { id: "comovamos", si: n => /^(como (vamos|nos va|estamos|va el negocio|va el mes|va la meta)( este mes| hoy)?|vamos bien)$/.test(n), f: comoVamos },
  { id: "animaciones", si: n => !NO_ES.test(n) && /\banimacion(es)?\b/.test(n) && !/\b(video|post|reel|historia|ideas?)\b/.test(n), f: animaciones },
  { id: "pintura", si: n => /^(ponte|pintate|vuelvete|cambia(te)?) (de |el |tu )*(color|blanc[oa]|plata|negr[oa]|roj[oa]|azul|lima|amarill[oa]|verde)\b|^(de que color (eres|te pinto|me pinto)|cambia(r)? (tu|de) color|tu color)\b/.test(n), f: pintura },
  { id: "funciona", si: n => /^((esta |estan )?funcionan? todo|todo (esta )?funciona(ndo)?|esta todo (bien|ok|funcionando|en orden)|(revisa|prueba|chequea|verifica) (todo|la app|el sistema|que todo\b.*|(mis |los |las )?automatic\w+|(mis |los )?avisos)|(mis |los )?automaticos|(mis |las )?automatizaciones|que (cosas )?(haces|hace|funciona|corre)n? sol[ao]s?)( friday)?$/.test(n), f: revisar },
  { id: "clases", si: n => /^(ensename|quiero aprender|aprender)( a usar| como usar| como se usa| como funciona)?( la| esta| tu)?( app| aplicacion)?$|\b(tutorial|leccion(es)?|clases? (de|para) (la|usar)( la)? app|como (se )?(usa|uso|usamos) (la|esta) app|soy nuev[oa]|primera vez que (entro|uso))\b/.test(n), f: () => pieza("Clases", { texto: "Clases cortas: un minuto cada una.", sub: "Te voy señalando dónde tocar. No se guarda nada." }) },
  { id: "practicar", si: n => /^(entrename|entrenar|entrenemos|practiquemos|practicar|practica|simula|simulemos)\b.*\b(clientes?|ventas?|vender|objecion(es)?|respuestas?)\b|^(cliente dificil|clientes dificiles)$/.test(n), f: () => pieza("Practica", { texto: "Yo hago de cliente. Tú eliges qué contestar.", mem: {} }) },
  { id: "mezclar", si: n => !NO_ES.test(n) && (/\b(diluy\w*|dilu(ir|cion|ido)|mezclador)\b/.test(n) || /^cuanto (producto|apc|shampoo|champu|quimico|limpiador)\b.*\b(pongo|echo|uso|va|le)\b/.test(n)), f: t => { const x = leerMezcla(t); return mezclar(x.r, x.v); } },
  { id: "resenanueva", si: (n, t) => RESENA.test(t || ""), f: resenaNueva },
  { id: "resenas", si: n => /^(agrega|anade|pon|sube|guarda)r?( una| la| mi)? resenas?( de google)?( en (mi|la) (pagina|web))?$/.test(n), f: () => ({ texto: "Cópiala de Google y escríbemela así:", sub: "Reseña 5 Carlos Medina: quedó como nuevo", lista: ["Primero las estrellas, luego el nombre, dos puntos y lo que escribió.", "Solo opiniones reales y tal como están en Google."] }) },
  { id: "preciofoto", si: n => !NO_ES.test(n) && /\b(foto|imagen)\b/.test(n) && /\b(precio|cuanto|cotiza\w*|cobr\w+|cuesta)\b/.test(n), f: () => deFotos("PrecioFoto", { texto: "El precio con una foto", sub: "Miro qué vehículo es y qué tan sucio está, y te armo el mensaje." }) },
  { id: "historiaad", si: n => !NO_ES.test(n) && !/\b(ideas?|guion|texto|escribe\w*)\b/.test(n) && /\bantes y despues\b/.test(n), f: () => deFotos("HistoriaFriday", { texto: "Tu historia de antes y después" }) },
  { id: "tapar", si: n => !NO_ES.test(n) && /\b(tap\w+|cubr\w+|borr\w+|difumin\w+|censur\w+|ocult\w+|pixel\w+)\b.*\b(placas?|caras?|rostros?)\b/.test(n), f: () => pieza("Tapar", { texto: "Tapar placas y caras", mem: {} }) },
  { id: "cupos", si: n => /\b(historia|imagen|estado|flyer|afiche|diseno|publicacion|post)\b.*\b(cupos?|horas?|horarios?|libres|disponibles)\b/.test(n), f: () => pieza("Cupos", { texto: "Tu historia con las horas libres", mem: {} }) },
  { id: "trucos", si: n => /^(ver )?(los |mis |mas |otro |otros |un )?(trucos?|tips)( (de|del|para) (lavado|lavar|limpieza|taller|detailing|limpiar))?$|^taller$/.test(n), f: listaTrucos },
  { id: "truco", si: n => !!trucoEn(n), f: (t, n) => verTruco(trucoEn(n)) }
];
