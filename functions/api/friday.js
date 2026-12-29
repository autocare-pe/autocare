// AUTOCARE · la IA de FRIDAY por internet. Corre en Cloudflare, donde ya vive la web, dentro de su cuota gratis: 10.000 «neuronas»
// al día, unas 400 preguntas. En el plan gratis, cuando se acaban responde con un error y no cobra nada; vuelve a las 7 p. m. de Lima.
//
//  · Solo contesta a quien tiene la app abierta con su clave: se lo pregunta al servidor de AUTOCARE.
//  · No guarda ni registra las frases ni las respuestas. La app ya manda tapados los nombres, teléfonos, placas y direcciones.
//  · No hace nada en el negocio: devuelve un texto y la app decide, con las mismas confirmaciones de siempre.
//  · También mira una foto (precio con una foto): la foto viaja dentro de la pregunta, no se guarda ni se registra. Los dos modelos
//    son de «cero retención de datos» en la ficha de Cloudflare.
// Precios y modelos: developers.cloudflare.com/workers-ai/platform/pricing

// El primero escribe muy bien en español y rinde unas 400 preguntas al día. Si está ocupado o lo retiran, contesta el siguiente.
const MODELOS = [
  ["@cf/google/gemma-4-26b-a4b-it", { chat_template_kwargs: { enable_thinking: false } }],
  ["@cf/mistralai/mistral-small-3.1-24b-instruct", {}]
];
const MAX = { cuerpo: 40000, foto: 700000, mensajes: 14, texto: 9000, salida: 800, porRato: 40, rato: 10 * 60000, sesion: 3600000 };
const dar = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex", "Referrer-Policy": "no-referrer" } });
const no = (codigo, status) => dar({ ok: false, codigo }, status);

// Se recuerda un rato en la memoria del servidor: quién ya demostró su sesión y cuánto ha preguntado
const VIVAS = new Map(), USOS = new Map();
const huella = async t => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t))), b => b.toString(16).padStart(2, "0")).join("");
/** ¿Esa sesión está abierta? Le pregunta al servidor de AUTOCARE, el mismo que usa la app. Devuelve su huella o "" */
async function sesionViva(llave, url, env) {
  if (!/^[A-Za-z0-9]{40,100}$/.test(llave || "")) return "";
  const id = await huella(llave), hasta = VIVAS.get(id); if (hasta > Date.now()) return id;
  const cfg = await (await env.ASSETS.fetch(new URL("/config.js", url))).text(), api = (cfg.match(/API:\s*"(https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec)"/) || [])[1];
  if (!api) return "";
  const r = await fetch(api, { method: "POST", redirect: "follow", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ a: "equipo", d: {}, t: llave }), signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => null); if (!j || j.ok !== true) return "";
  if (VIVAS.size > 200) VIVAS.clear(); VIVAS.set(id, Date.now() + MAX.sesion); return id;
}
/** Freno: 40 preguntas cada 10 minutos por equipo. Una persona no llega; un programa sí. */
function frenar(id) { const a = Date.now(), l = (USOS.get(id) || []).filter(x => a - x < MAX.rato); l.push(a); if (USOS.size > 200) USOS.clear(); USOS.set(id, l); return l.length > MAX.porRato; }
const textoDe = r => { const c = r && (r.response ?? (r.choices && r.choices[0] && ((r.choices[0].message && r.choices[0].message.content) ?? r.choices[0].text)) ?? r.output_text); return typeof c === "string" ? c.trim() : c && typeof c === "object" ? JSON.stringify(c) : ""; };

/** La app pregunta si hay IA antes de ofrecerla */
export const onRequestGet = ({ env }) => dar({ ok: !!env.AI });

export async function onRequestPost({ request, env }) {
  if (!env.AI) return no("SIN_IA", 503);
  const url = new URL(request.url), origen = request.headers.get("Origin"), sitio = request.headers.get("Sec-Fetch-Site");
  if (!(origen === url.origin || ((!origen || origen === "null") && sitio === "same-origin")) || (sitio && sitio !== "same-origin")) return no("ORIGEN", 403);
  if (Number(request.headers.get("Content-Length")) > MAX.cuerpo + MAX.foto) return no("GRANDE", 413);
  const crudo = await request.text(); if (crudo.length > MAX.cuerpo + MAX.foto) return no("GRANDE", 413);
  let c = null; try { c = JSON.parse(crudo); } catch (e) { }
  const foto = c && c.foto !== undefined ? c.foto : "";
  if (foto && !(typeof foto === "string" && foto.length <= MAX.foto && /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(foto))) return no("FORMATO", 400);
  if (crudo.length - (foto ? foto.length : 0) > MAX.cuerpo) return no("GRANDE", 413);
  const l = c && Array.isArray(c.mensajes) ? c.mensajes : [];
  if (!l.length || l.length > MAX.mensajes || l.some(m => !m || !/^(system|user|assistant)$/.test(m.role) || typeof m.content !== "string" || !m.content || m.content.length > MAX.texto) || l[l.length - 1].role !== "user") return no("FORMATO", 400);
  let id = ""; try { id = await sesionViva(request.headers.get("X-Sesion"), url, env); } catch (e) { return no("SERVIDOR", 502); }
  if (!id) return no("SESION", 401);
  if (frenar(id)) return no("FRENO", 429);
  const messages = l.map((m, i) => ({ role: m.role, content: foto && i === l.length - 1 ? [{ type: "text", text: m.content }, { type: "image_url", image_url: { url: foto } }] : m.content }));
  for (const [modelo, extra] of MODELOS) {
    try {
      const r = await env.AI.run(modelo, { messages, max_tokens: MAX.salida, temperature: foto ? .1 : .5, ...extra }), texto = textoDe(r);
      if (texto) return dar({ ok: true, texto });
    } catch (e) {
      const m = String((e && e.message) || e);
      if (/\b(3036|4006)\b|daily free allocation|neurons/i.test(m)) return no("CUOTA", 429);   // se acabó lo gratis de hoy: ningún modelo contesta
      console.error("FRIDAY", modelo, m.slice(0, 160));   // el error del modelo, nunca la frase
    }
  }
  return no("IA", 502);
}
