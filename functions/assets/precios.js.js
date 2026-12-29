// AUTOCARE · los precios del día, siempre frescos. Corre en Cloudflare, donde ya vive la web, dentro de su plan gratis.
// La página lo pide como a cualquier archivo (assets/precios.js) y aquí se le contesta al instante con lo último que se guardó. Si eso ya
// tiene 10 minutos, se le pregunta al servidor por detrás, sin hacer esperar a nadie, y queda listo para el siguiente que entre.
// Así, un precio que se cambia en la app se ve en la web en minutos, sin depender de la hora en que GitHub vuelve a publicar.
//
//  · Si todavía no hay nada guardado o el servidor no contesta, entrega los precios que se guardaron al publicar.
//  · Es lo mismo que ve cualquier visita: no lleva datos de nadie. Nunca muestra la dirección del servidor.
//  · La página, como siempre, confirma cada precio con el servidor; el de la reserva lo pone el servidor.
// La caja (Cache API) funciona en las direcciones pages.dev: developers.cloudflare.com/workers/runtime-apis/cache

const FRESCO = 10 * 60000, PAUSA = 60000, GUARDA = 86400;
let pregunte = 0;   // en este servidor, como mucho una pregunta por minuto: si alguien insiste, no llega a Google

/** Le pide al servidor de AUTOCARE lo que ve cualquier visita y lo deja escrito como archivo. Devuelve "" si no se pudo */
async function traer(url, env) {
  const cfg = await (await env.ASSETS.fetch(new URL("/config.js", url))).text(), api = (cfg.match(/API:\s*"(https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec)"/) || [])[1];
  if (!api) return "";
  const r = await fetch(api, { method: "POST", redirect: "follow", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ a: "publico", d: {} }), signal: AbortSignal.timeout(25000) });
  const P = await r.json().catch(() => null);
  if (!P || P.ok !== true || !(P.servicios || []).some(s => Number(s.precio) > 0)) return "";
  for (const k of ["yape", "plin", "correo", "email"]) delete (P.negocio || {})[k];   // no hace falta en la primera vista
  return "window.AC_PRECIOS = " + JSON.stringify({ v: 1, t: Date.now(), P }).replace(/</g, "\\u003c") + ";\n";
}
async function renovar(url, env, caja, llave) {
  try {
    const t = await traer(url, env);
    if (t) await caja.put(llave, new Response(t, { headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "public, max-age=" + GUARDA } }));
  } catch (e) { }   // si falla, el que sigue lo vuelve a intentar
}

export async function onRequestGet({ request, env, waitUntil }) {
  const url = new URL(request.url), llave = new Request(url.origin + "/_precios-del-dia"); let caja = null, texto = "";
  try { caja = caches.default; const g = await caja.match(llave); if (g) texto = await g.text(); } catch (e) { }
  const de = Number((texto.match(/"t":(\d{13})/) || [])[1]) || 0, ahora = Date.now();
  if (caja && ahora - de > FRESCO && ahora - pregunte > PAUSA) { pregunte = ahora; waitUntil(renovar(url, env, caja, llave)); }
  if (!texto) return env.ASSETS.fetch(request);
  return new Response(texto, { headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "public, max-age=60", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin", "Strict-Transport-Security": "max-age=31536000", "X-Precios": "nube" } });
}
