// AUTOCARE · guarda los precios de hoy dentro de la página, para que quien entra por primera vez los vea al instante.
//
//   node .github/revisar/precios.mjs <carpeta>     (la carpeta que se va a publicar)
//
// Pide al servidor lo mismo que ve cualquier visita (servicios, zonas y la regla de la tarjeta) y lo escribe en assets/precios.js.
// La página lo muestra de inmediato y enseguida lo confirma con el servidor, así que un precio que cambió se corrige solo.
// Si el servidor no contesta, se publica igual y la página pide los precios como siempre. Nunca muestra la dirección del servidor.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2] || ".";
try {
  const window = {}; new Function("window", readFileSync(join(dir, "config.js"), "utf8"))(window);
  const r = await fetch((window.AUTOCARE || {}).API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ a: "publico", d: {} }), signal: AbortSignal.timeout(30000) });
  const P = await r.json();
  if (!P.ok || !(P.servicios || []).some(s => Number(s.precio) > 0)) throw new Error("vacío");
  for (const k of ["yape", "plin", "correo", "email"]) delete (P.negocio || {})[k];   // no hace falta en la primera vista
  writeFileSync(join(dir, "assets", "precios.js"), "window.AC_PRECIOS = " + JSON.stringify({ v: 1, t: Date.now(), P }).replace(/</g, "\\u003c") + ";\n");
  console.log(`✓ Precios de hoy guardados en la página (${P.servicios.length} servicios)`);
} catch (e) { console.log("· El servidor no contestó ahora: la página pedirá los precios sola, como siempre"); }
