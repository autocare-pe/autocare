// AUTOCARE · FRIDAY: su cerebro para lo que no está en las reglas. Gratis y opcional.
//
//  1. En la laptop, la IA que ya trae Chrome (Gemini Nano): se descarga una vez (unos 4 GB) y corre en la propia
//     laptop. Funciona sin internet, no tiene costo y nada sale de tu equipo.
//  2. En el celular, una IA pequeña en Cloudflare, donde ya vive la app, dentro de su cuota gratis de cada día. Solo si
//     tú la activas, y viaja la frase sin nombres, teléfonos ni placas: se tapan antes de salir (Ley 29733).
//
// La IA nunca hace nada por su cuenta: traduce lo que dijiste a una orden conocida y las reglas de siempre la ejecutan,
// con las mismas confirmaciones. Los precios salen de tu catálogo, no de su imaginación.
import * as N from "./negocio.js";
import * as D from "./datos.js";
import { soles, duracion, n0, hoy, fechaLarga, nombreDe, esMovil, norm } from "./util.js";
import { gusto, decir, jefe, clientesEn, telEn, placaEn } from "./friday-base.js";
import { nombreEn } from "./friday-agente.js";

const IDIOMA = { expectedInputs: [{ type: "text", languages: ["es"] }], expectedOutputs: [{ type: "text", languages: ["es"] }] };
let sesion = null, avance = 0, bajando = null;

// ---------------------------------------------------------------- lo que sabe del negocio (solo datos públicos)
const hechos = () => { const g = N.negocio(); return [`Negocio: ${g.nombre || "AUTOCARE"}, lavado y detailing de autos a domicilio en Arequipa, Perú. Va a la casa u oficina del cliente con agua, energía y productos propios.`, `Zonas: ${g.zonas || g.distrito || "Arequipa"}.`, "Servicios (precio de auto o sedán, sube con el tamaño): " + N.serviciosActivos().map(s => `${s.nombre} ${soles(s.precio)} (${duracion(n0(s.minutos))})${s.descripcion ? ": " + String(s.descripcion).slice(0, 110) : ""}`).join("; ") + ".", `Pagos: ${g.pagos || "efectivo, Yape o Plin"}. Reservas: ${N.webBase()}`].join("\n"); };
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
¿qué deja más?
¿a quién le toca volver?
¿qué publico hoy?`;
const PAPEL = () => `Eres FRIDAY, la asistente de un negocio peruano. Hablas español de Perú, claro, corto y con buen humor. Tratas a quien te habla de «${jefe()}».
${hechos()}
Hoy es ${fechaLarga(hoy())}.

Tu trabajo tiene dos partes:
1) Si la persona pide algo que se puede hacer con una de estas ÓRDENES, escribe en "orden" esa orden completa, con sus datos, y deja "respuesta" vacía. No inventes datos que no dijo: omite esa parte de la orden.
2) Si no hay una orden que sirva (una pregunta, un consejo, escribir un texto), deja "orden" vacía y contesta en "respuesta". Usa solo los datos del negocio de arriba; si no sabes algo, dilo. No inventes precios, descuentos ni promesas.

ÓRDENES:
${ORDENES}`;
const ESQUEMA = { type: "object", properties: { orden: { type: "string" }, respuesta: { type: "string" } }, required: ["orden", "respuesta"], additionalProperties: false };
const EJEMPLOS = [["métele a la señora Rosa el viernes tempranito, un impecable", { orden: "agenda a Rosa el viernes a las 8 para un Impecable", respuesta: "" }], ["cómo le hago para que me recomienden más", { orden: "", respuesta: "Pídelo justo al entregar, cuando el cliente está viendo su auto brillando: «si conoces a alguien que lo necesite, pásale mi número». Es el mejor momento." }], ["me quedé sin silicona", { orden: "agrega silicona a la lista de compras", respuesta: "" }]];

// ---------------------------------------------------------------- 1 · la IA de Chrome, en la laptop
/** "listo", "bajable", "bajando" o "no" (este aparato no la tiene) */
export async function estadoCerebro() {
  if (bajando) return "bajando"; if (sesion) return "listo"; if (!("LanguageModel" in self) || esMovil()) return "no";
  try { const a = await self.LanguageModel.availability(IDIOMA); return a === "available" ? "listo" : a === "downloadable" ? "bajable" : a === "downloading" ? "bajando" : "no"; } catch (e) { return "no"; }
}
export const avanceCerebro = () => avance;
async function crear() {
  if (sesion) return sesion;
  sesion = await self.LanguageModel.create(Object.assign({}, IDIOMA, { initialPrompts: [{ role: "system", content: PAPEL() }, ...EJEMPLOS.flatMap(([u, a]) => [{ role: "user", content: u }, { role: "assistant", content: JSON.stringify(a) }])],
    monitor(m) { m.addEventListener("downloadprogress", e => { avance = Math.round((e.loaded || 0) * 100); decir("cerebro"); }); } }));
  return sesion;
}
/** Hay que llamarla desde un toque de la persona: el navegador lo pide para descargar. */
export function activarCerebro() { if (!bajando) { avance = 0; bajando = crear().then(() => { bajando = null; gusto("cerebro", true); decir("cerebro"); return true; }).catch(e => { bajando = null; sesion = null; decir("cerebro"); console.warn("FRIDAY cerebro", e); return false; }); decir("cerebro"); } return bajando; }
const leerJson = t => { try { return JSON.parse(t); } catch (e) { const m = String(t).match(/\{[\s\S]*\}/); try { return m ? JSON.parse(m[0]) : null; } catch (x) { return null; } } };
async function enLaptop(frase, libre) {
  if (sesion && sesion.contextWindow && sesion.contextUsage > sesion.contextWindow * .7) { try { sesion.destroy(); } catch (e) { } sesion = null; }
  const base = await crear(), s = base.clone ? await base.clone() : base, corta = new AbortController(), reloj = setTimeout(() => corta.abort(), 25000);
  try { const t = await s.prompt(frase, libre ? { signal: corta.signal } : { responseConstraint: ESQUEMA, signal: corta.signal }); return libre ? { respuesta: String(t).trim() } : leerJson(t); } finally { clearTimeout(reloj); if (s !== base) try { s.destroy(); } catch (e) { } }
}

// ---------------------------------------------------------------- 2 · la IA de Cloudflare, para el celular
/** Cambia nombres, teléfonos y placas por fichas. La respuesta se vuelve a llenar aquí, en el aparato. */
export function tapar(frase) {
  const fichas = {}; let t = frase, k = 0; const tapa = (txt, tipo) => { if (!txt) return; const f = `[${tipo}${++k}]`; fichas[f] = txt; t = t.split(txt).join(f); };
  const tel = String(t).match(/(?:\+?51[\s-]?)?\b9(?:[\s-]?\d){8}\b/); if (tel) tapa(tel[0], "TEL"); const dni = t.match(/\b\d{8}\b/); if (dni) tapa(dni[0], "NUM");
  const pl = placaEn(t); if (pl) { const m = t.match(new RegExp(pl.replace("-", "[- ]?"), "i")); if (m) tapa(m[0], "PLACA"); }
  const n = norm(t), partes = new Set(); D.lista("clientes").forEach(c => [nombreDe(c), c.nombre, c.apellido, ...String(nombreDe(c)).split(" ")].filter(x => x && x.length > 2).forEach(x => partes.add(x)));
  Array.from(partes).sort((a, b) => b.length - a.length).forEach(x => { const re = new RegExp("(^|[^\\p{L}])(" + x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")(?![\\p{L}])", "iu"), m = t.match(re); if (m && !/^\[/.test(m[2])) tapa(m[2], "PERSONA"); });
  const otro = n && nombreEn(t); if (otro) { const m = t.match(new RegExp(otro.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i")); if (m && !m[0].includes("[")) tapa(m[0], "PERSONA"); }
  const dir = t.match(/\b(?:calle|av\.?|avenida|jr\.?|jir[oó]n|urb\.?|urbanizaci[oó]n|pasaje|residencial|condominio|mz\.?)\s+[^,.;]{3,60}/i); if (dir) tapa(dir[0], "DIRECCION");
  return { t, llenar: x => Object.keys(fichas).reduce((a, f) => a.split(f).join(fichas[f]).split(f.toLowerCase()).join(fichas[f]), String(x || "")) };
}
let nubeOk = null;
/** ¿La app tiene IA en la nube? Se pregunta una vez y se recuerda. */
export async function hayNube() {
  if (nubeOk !== null) return nubeOk; if (!/^https:$/.test(location.protocol)) return (nubeOk = false);
  try { const r = await fetch(location.origin + "/api/friday", { method: "GET", cache: "no-store" }); const j = r.ok && /json/.test(r.headers.get("content-type") || "") ? await r.json() : null; nubeOk = !!(j && j.ok); } catch (e) { return false; } return nubeOk;
}
async function enNube(frase, libre) {
  const x = tapar(frase), corta = new AbortController(), reloj = setTimeout(() => corta.abort(), 20000);
  try { const r = await fetch(location.origin + "/api/friday", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ frase: x.t, hechos: hechos().slice(0, 2600), hoy: fechaLarga(hoy()), trato: /^(jefe|jefa)$/.test(jefe()) ? jefe() : "jefe", libre: !!libre }), signal: corta.signal }); const j = await r.json().catch(() => null); if (!r.ok || !j) throw new Error((j && j.error) || "nube " + r.status); return { orden: x.llenar(j.orden), respuesta: x.llenar(j.respuesta) }; } finally { clearTimeout(reloj); }
}

// ---------------------------------------------------------------- entrada única
/** Con qué puede pensar ahora mismo: "laptop", "nube" o "" */
export async function conQue() { if ((await estadoCerebro()) === "listo" && gusto("cerebro") !== false) return "laptop"; return gusto("nube") && navigator.onLine !== false && (await hayNube()) ? "nube" : ""; }
/** Piensa la frase. Devuelve { orden, respuesta, donde } o null. */
export async function pensar(frase, { libre } = {}) {
  const donde = await conQue(); if (!donde) return null;
  try { const r = donde === "laptop" ? await enLaptop(frase, libre) : await enNube(frase, libre); return r ? Object.assign(r, { donde }) : null; } catch (e) { console.warn("FRIDAY no pudo pensar", e); if (donde === "laptop" && gusto("nube")) try { return Object.assign(await enNube(frase, libre), { donde: "nube" }); } catch (x) { } return null; }
}
