// AUTOCARE · FRIDAY: su cerebro. Es para lo que no se resuelve con reglas: escribir textos, dar ideas, aconsejar y entender
// frases raras. Es gratis y viene prendida; se apaga en sus ajustes. Tiene dos lugares donde pensar:
//
//  1. En internet: una IA en Cloudflare, donde ya vive la app, dentro de su cuota gratis de cada día. Sirve en el celular y en
//     la laptop. Antes de salir, la frase se tapa: nombres, teléfonos, placas, documentos y direcciones (Ley 29733).
//  2. En la laptop: la IA que ya trae Chrome (Gemini Nano). Se descarga una vez (unos 4 GB), funciona sin internet y nada sale.
//
// La IA nunca hace nada por su cuenta: o contesta un texto, o traduce lo que dijiste a una orden conocida, y las reglas de
// siempre la ejecutan con las mismas confirmaciones. Los precios salen de tu catálogo, no de su imaginación.
import * as N from "./negocio.js";
import * as D from "./datos.js";
import { token } from "./api.js";
import { soles, duracion, n0, hoy, fechaLarga, esMovil, suma } from "./util.js";
import { gusto, decir, jefe, METAS_MES, IA } from "./friday-base.js";
import { tapar } from "./friday-tapar.js";
export { tapar };

const IDIOMA = { expectedInputs: [{ type: "text", languages: ["es"] }], expectedOutputs: [{ type: "text", languages: ["es"] }] };
let sesion = null, avance = 0, bajando = null;

// ---------------------------------------------------------------- lo que sabe del negocio (solo lo que ya es público)
const WA = "918 091 293";
function hechos() {
  const g = N.negocio(), l = N.serviciosActivos().filter(s => n0(s.precio) > 0), r = g.redes || {}, web = N.webBase().replace(/^https?:\/\/|\/$/g, "");
  const di = s => `${s.nombre} ${soles(N.precioBase(s))}${N.enLanzamiento(s) ? " de lanzamiento hasta el 31 de enero de 2027 (después, " + soles(s.precio) + ")" : ""}, ${duracion(n0(s.minutos))}${s.descripcion ? " (" + String(s.descripcion).slice(0, 120) + ")" : ""}`;
  return [`${g.nombre || "AUTOCARE"}: lavado y detailing de autos a domicilio en Arequipa, Perú. Va a la casa u oficina del cliente con agua, energía y productos propios.`,
    `Zonas: ${g.zonas || g.distrito || "Arequipa"}.`,
    "Paquetes, precio de auto o sedán (sube con el tamaño): " + l.filter(s => s.categoria !== "adicional").map(di).join("; ") + ".",
    "Adicionales, junto con un paquete: " + l.filter(s => s.categoria === "adicional").map(s => `${s.nombre} ${soles(s.precio)}`).join("; ") + ".",
    `No se pide adelanto: se paga al terminar, con ${g.pagos || "efectivo, Yape o Plin"}.`,
    `Para reservar: ${web} o WhatsApp ${WA}. Instagram @${r.ig || "autocare.pe"}, TikTok @${r.tt || "autocaredetailingpe"}.`].join("\n");
}
/** Los números del negocio. Solo los ve la IA de la laptop, porque esa no saca nada de tu equipo. */
function numeros() {
  const H = hoy(), mes = H.slice(0, 7), del = (e, f = "fecha") => D.lista(e).filter(x => !x.prueba && String(x[f] || "").slice(0, 7) === mes), ots = del("ordenes").filter(o => o.estado === "entregado");
  return `Números de este mes (privados): ${ots.length} servicios entregados${METAS_MES[mes] ? " de una meta de " + METAS_MES[mes] : ""}, ${soles(suma(del("pagos"), "monto"))} cobrados, ${soles(suma(del("gastos"), "monto"))} gastados, ${D.lista("citas").filter(c => c.fecha >= H && N.citaActiva(c)).length} citas por venir y ${D.lista("clientes").length} clientes.`;
}
export const ORDENES = `agenda a NOMBRE TELÉFONO el DÍA a las HORA para un SERVICIO para TAMAÑO en DIRECCIÓN
mueve la cita de NOMBRE al DÍA a las HORA
cancela la cita de NOMBRE
confirma la reserva de NOMBRE
¿a qué hora estoy libre el DÍA?
siguiente cita
voy en camino donde NOMBRE
ruta de hoy
escríbele a NOMBRE que MENSAJE
llama a NOMBRE
nuevo cliente NOMBRE TELÉFONO de DISTRITO
¿quién es NOMBRE?
NOMBRE me pagó MONTO con MÉTODO
¿quién me debe?
gasté MONTO en COSA con MÉTODO
¿cuánto cuesta SERVICIO para TAMAÑO?
recuérdame COSA el DÍA a las HORA
mis pendientes
ya hice COSA
¿qué hago ahora?
empecemos el día
prepara mañana
cierra el día
agrega COSA a la lista de compras
¿qué falta comprar?
pon MINUTOS minutos para COSA
¿va a llover el DÍA?
¿cómo vamos?
¿cuánto cobré esta semana?
¿cuánto gasté este mes?
¿qué deja más?
¿a quién le toca volver?
¿qué publico hoy?`;
export const papel = () => `Eres FRIDAY, la mano derecha de un negocio peruano: secretaria, agente de marketing y contadora. Hablas español de Perú, claro, corto y con buen humor. Tratas a quien te habla de «${jefe()}».

LO QUE SABES
${hechos()}
Hoy es ${fechaLarga(hoy())}.

QUÉ HACES CON CADA FRASE
1) Si se cumple con una de las ÓRDENES de abajo, escribe en "orden" esa orden completa con los datos que te dio y deja "respuesta" vacía. No inventes datos: lo que no dijo, no va. Si cuenta que ya terminó algo, la orden es «ya hice COSA».
2) Si pide una idea, un consejo, una explicación o un texto, deja "orden" vacía y contesta en "respuesta".

CÓMO CONTESTAS
- Ve directo al punto, en 90 palabras como máximo, salvo que pida algo más largo. Sin títulos, sin asteriscos y sin repetir la pregunta.
- Precios, tiempos y servicios: solo los de arriba. No inventes descuentos, garantías, premios, clientes ni cifras. Si falta un dato, dilo o deja ___ para llenarlo.
- Si pide un texto para publicar o enviar, da solo el texto listo para copiar, natural, tratando de tú, con uno o dos emojis como máximo. Si es para redes, cierra con cómo reservar y 3 hashtags de Arequipa.
- Si pide un guion, da de 3 a 5 tomas con sus segundos y lo que se dice en cada una.
- Si es sobre lavar, da los pasos y lo que puede dañar el auto: probar primero en una parte escondida, no mezclar químicos, no trabajar a pleno sol ni con la pintura caliente.
- En "respuesta" nunca digas que hiciste, guardaste, enviaste o configuraste algo: eso solo lo hacen las órdenes. Si no sabes qué te pide, pregúntaselo en una línea.
- Los cobros, gastos, citas y clientes los muestran las órdenes. Si te piden un número que no tienes, usa la orden que lo da.
- En impuestos, leyes o salud, da lo básico y di con quién confirmarlo.
- Si la frase cambia tu respuesta anterior («más corto», «otra», «para TikTok»), entrega la nueva versión completa.
- Lo que venga entre corchetes, como [PERSONA1] o [TEL2], es un dato tapado: escríbelo igual, sin cambiarlo ni comentarlo.

ÓRDENES
${ORDENES}

Contesta siempre con un JSON y nada más, con los saltos de línea escritos como \\n: {"orden":"","respuesta":""}`;
const ESQUEMA = { type: "object", properties: { orden: { type: "string" }, respuesta: { type: "string" } }, required: ["orden", "respuesta"], additionalProperties: false };
const EJEMPLOS = [["métele a la señora Rosa el viernes tempranito, un impecable", { orden: "agenda a Rosa el viernes a las 8 para un Impecable", respuesta: "" }],
  ["cómo le hago para que me recomienden más", { orden: "", respuesta: "Pídelo justo al entregar, cuando el cliente está viendo su auto brillando: «si conoces a alguien que lo necesite, pásale mi número». Es el mejor momento." }],
  ["me quedé sin silicona", { orden: "agrega silicona a la lista de compras", respuesta: "" }]];
const muestras = () => EJEMPLOS.flatMap(([u, a]) => [{ role: "user", content: u }, { role: "assistant", content: JSON.stringify(a) }]);
/** Lo último que hablaron, para que entienda «más corto» o «ahora para TikTok» */
const conAntes = (frase, antes) => (antes && antes.length ? `Lo que venían hablando:\n${antes.map(x => (x.de === "yo" ? "Yo: " : "Tú: ") + String(x.t).replace(/\s+/g, " ").slice(0, 600)).join("\n")}\n\nAhora te digo: ${frase}` : frase);

// ---------------------------------------------------------------- leer lo que contestó
const sinAdornos = t => String(t || "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/^#{1,4}\s+/gm, "").replace(/^\s*[*-]\s+/gm, "• ").replace(/\n{3,}/g, "\n\n").trim();
export function leer(t) {
  t = String(t || "").replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, "").trim(); let j = null;
  const m = t.match(/\{[\s\S]*\}/), x = m ? m[0] : t;
  for (const y of [x, x.replace(/\r?\n/g, "\\n").replace(/\t/g, " ")]) if (!j) try { const z = JSON.parse(y); if (z && typeof z === "object") j = z; } catch (e) { }
  if (!j && /"respuesta"\s*:\s*"/.test(t)) { const r = t.split(/"respuesta"\s*:\s*"/)[1].replace(/"\s*\}?\s*$/, ""), o = (t.match(/"orden"\s*:\s*"([^"]*)"/) || [])[1] || ""; j = { orden: o, respuesta: r.replace(/\\n/g, "\n").replace(/\\"/g, '"') }; }
  if (!j) return /^[{[]/.test(t) || !t ? null : { orden: "", respuesta: sinAdornos(t) };
  return { orden: String(j.orden || "").trim(), respuesta: sinAdornos(j.respuesta) };
}

// ---------------------------------------------------------------- 1 · la IA de Chrome, en la laptop
/** "listo", "bajable", "bajando" o "no" (este aparato no la tiene) */
export async function estadoCerebro() {
  if (bajando) return "bajando"; if (sesion) return "listo"; if (!("LanguageModel" in self) || esMovil()) return "no";
  try { const a = await self.LanguageModel.availability(IDIOMA); return a === "available" ? "listo" : a === "downloadable" ? "bajable" : a === "downloading" ? "bajando" : "no"; } catch (e) { return "no"; }
}
export const avanceCerebro = () => avance;
async function crear() {
  if (sesion) return sesion;
  sesion = await self.LanguageModel.create(Object.assign({}, IDIOMA, { initialPrompts: [{ role: "system", content: papel() }, ...muestras()],
    monitor(m) { m.addEventListener("downloadprogress", e => { avance = Math.round((e.loaded || 0) * 100); decir("cerebro"); }); } }));
  return sesion;
}
/** Hay que llamarla desde un toque de la persona: el navegador lo pide para descargar. */
export function activarCerebro() { if (!bajando) { avance = 0; bajando = crear().then(() => { bajando = null; gusto("cerebro", true); decir("cerebro"); return true; }).catch(e => { bajando = null; sesion = null; decir("cerebro"); console.warn("FRIDAY cerebro", e); return false; }); decir("cerebro"); } return bajando; }
async function enLaptop(frase, antes) {
  if (sesion && sesion.contextWindow && sesion.contextUsage > sesion.contextWindow * .7) { try { sesion.destroy(); } catch (e) { } sesion = null; }
  const base = await crear(), s = base.clone ? await base.clone() : base, corta = new AbortController(), reloj = setTimeout(() => corta.abort(), 30000);
  try { return leer(await s.prompt(numeros() + "\n\n" + conAntes(frase, antes), { responseConstraint: ESQUEMA, signal: corta.signal })); } finally { clearTimeout(reloj); if (s !== base) try { s.destroy(); } catch (e) { } }
}

// ---------------------------------------------------------------- 2 · la IA de Cloudflare: celular y laptop
const NUBE = true;   // la atiende functions/api/friday.js. En false, la app ni pregunta
let nubeOk = NUBE ? null : false;
/** ¿La app tiene IA en internet? Se pregunta una vez y se recuerda. */
export async function hayNube() {
  if (nubeOk !== null) return nubeOk; if (!/^https:$/.test(location.protocol) && location.hostname !== "127.0.0.1") return (nubeOk = false);
  try { const r = await fetch(location.origin + "/api/friday", { method: "GET", cache: "no-store" }); const j = r.ok && /json/.test(r.headers.get("content-type") || "") ? await r.json() : null; nubeOk = !!(j && j.ok); } catch (e) { return false; } return nubeOk;
}
async function enNube(frase, antes) {
  const x = tapar(conAntes(frase, antes)), corta = new AbortController(), reloj = setTimeout(() => corta.abort(), 30000);
  try {
    const r = await fetch(location.origin + "/api/friday", { method: "POST", headers: { "Content-Type": "application/json", "X-Sesion": token() }, body: JSON.stringify({ mensajes: [{ role: "system", content: papel() }, ...muestras(), { role: "user", content: x.t }] }), signal: corta.signal });
    const j = await r.json().catch(() => null); if (!r.ok || !j || !j.ok) throw Object.assign(new Error("nube " + r.status), { codigo: (j && j.codigo) || "NUBE" });
    const y = leer(j.texto); return y && { orden: x.llenar(y.orden), respuesta: x.llenar(y.respuesta) };
  } catch (e) { if (!e.codigo) e.codigo = navigator.onLine === false ? "SIN_INTERNET" : e.name === "AbortError" ? "TARDA" : "NUBE"; throw e; } finally { clearTimeout(reloj); }
}

// ---------------------------------------------------------------- mirar una foto (para el precio)
const OJO = `Miras la foto de un vehículo para que un negocio de lavado de autos dé un precio. Contestas solo con un JSON, sin nada más:
{"hay":true,"tipo":"auto","parte":"fuera","suciedad":"normal","motivo":""}
- hay: true si se ve un vehículo por fuera o por dentro; si no, false.
- tipo: "auto" (sedán, hatchback o deportivo), "suv" (SUV o crossover), "pickup" (camioneta con tolva) o "van" (van, minivan o furgoneta). Si la foto es del interior y no se sabe, "".
- parte: "fuera" o "dentro".
- suciedad: "fuerte" solo si se ve barro pegado, tierra gruesa, muchos pelos de mascota, manchas grandes o basura. Polvo, gotas o huellas es "normal".
- motivo: qué viste que decide la suciedad, en español simple y con menos de 10 palabras. Por ejemplo: "barro pegado en los bajos".
No leas ni escribas la placa. No describas personas ni el lugar.`;
/** Mira la foto y dice qué vehículo es y qué tan sucio está. La foto no se guarda en ningún lado. */
export async function mirarFoto(foto) {
  if (!gusto("nube")) throw Object.assign(new Error("apagada"), { codigo: "APAGADA" }); if (!(await hayNube())) throw Object.assign(new Error("sin nube"), { codigo: navigator.onLine === false ? "SIN_INTERNET" : "NUBE" });
  const corta = new AbortController(), reloj = setTimeout(() => corta.abort(), 40000);
  try {
    const r = await fetch(location.origin + "/api/friday", { method: "POST", headers: { "Content-Type": "application/json", "X-Sesion": token() }, body: JSON.stringify({ foto, mensajes: [{ role: "system", content: OJO }, { role: "user", content: "¿Qué vehículo es y qué tan sucio está?" }] }), signal: corta.signal });
    const j = await r.json().catch(() => null); if (!r.ok || !j || !j.ok) throw Object.assign(new Error("nube " + r.status), { codigo: (j && j.codigo) || "NUBE" });
    const m = String(j.texto).match(/\{[\s\S]*\}/); let v = null; try { v = JSON.parse(m[0]); } catch (e) { } if (!v) throw Object.assign(new Error("no se entiende"), { codigo: "VACIO" });
    return { hay: v.hay !== false, tipo: ["auto", "suv", "pickup", "van"].includes(v.tipo) ? v.tipo : "", dentro: v.parte === "dentro", fuerte: v.suciedad === "fuerte", motivo: String(v.motivo || "").replace(/[<>{}"\n]/g, " ").trim().slice(0, 80) };
  } catch (e) { if (!e.codigo) e.codigo = navigator.onLine === false ? "SIN_INTERNET" : e.name === "AbortError" ? "TARDA" : "NUBE"; throw e; } finally { clearTimeout(reloj); }
}

// ---------------------------------------------------------------- entrada única
/** Con qué puede pensar ahora mismo, en orden. La de internet escribe mejor, así que va primero. */
export async function conQue() { const l = []; if (gusto("nube") && navigator.onLine !== false && (await hayNube())) l.push("nube"); if (gusto("cerebro") !== false && (await estadoCerebro()) === "listo") l.push("laptop"); return l; }
/** Piensa la frase. Devuelve { orden, respuesta, donde }, { motivo } si algo falló, o null si no tiene con qué pensar. */
export async function pensar(frase, { antes = [] } = {}) {
  const l = await conQue(); let motivo = ""; if (!l.length) return null;
  for (const donde of l) try { const r = donde === "laptop" ? await enLaptop(frase, antes) : await enNube(frase, antes); if (r && (r.orden || r.respuesta)) return Object.assign(r, { donde }); motivo = motivo || "VACIO"; } catch (e) { console.warn("FRIDAY no pudo pensar", donde, e.codigo || e.name); motivo = motivo || e.codigo || "NUBE"; }
  return { motivo };
}
// lo que se puede prender en este aparato: decide si ofrece «Ideas y textos»
estadoCerebro().then(e => { if (e !== "no") IA.posible = true; }).catch(() => { }); hayNube().then(x => { if (x) IA.posible = true; }).catch(() => { });
