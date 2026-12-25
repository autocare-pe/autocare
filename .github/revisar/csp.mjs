// AUTOCARE · política de seguridad del sitio (Content-Security-Policy), escrita sola a partir de las páginas.
//
//   node .github/revisar/csp.mjs <carpeta>            la pone al día en _headers
//   node .github/revisar/csp.mjs <carpeta> --revisar  solo comprueba que esté al día
//
// Qué hace: el navegador solo ejecuta el código que salió de este sitio. Cada script escrito dentro de una página se permite por
// su huella (sha256): si alguien lograra meter otro (en un nombre, una reseña, un comentario), el navegador no lo corre.
// También limita a dónde puede enviar datos la página: aunque algo se colara, no tendría a dónde mandar lo que lee.
// Nunca muestra la dirección del servidor que está en config.js.

import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, relative } from "node:path";

const dir = process.argv[2], soloRevisar = process.argv.includes("--revisar");
const html = [];
(function andar(d) { for (const n of readdirSync(d).sort()) { if (/^(\.git|\.github|node_modules)$/.test(n)) continue; const p = join(d, n); if (statSync(p).isDirectory()) andar(p); else if (n.endsWith(".html")) html.push(relative(dir, p).split("\\").join("/")); } })(dir);

const huellas = pagina => [...readFileSync(join(dir, pagina), "utf8").matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  .filter(m => !/\bsrc\s*=/.test(m[1]) && !/application\/(ld\+)?json/i.test(m[1]) && m[2])
  .map(m => "'sha256-" + createHash("sha256").update(m[2], "utf8").digest("base64") + "'");
const unicas = l => [...new Set(l)];
const deApp = unicas(html.filter(p => p.startsWith("app/")).flatMap(huellas)), deWeb = unicas(html.filter(p => !p.startsWith("app/")).flatMap(huellas));

// Medición (opcional): solo se abre la puerta a lo que esté encendido en config.js
const cfg = readFileSync(join(dir, "config.js"), "utf8"), usa = k => !!((cfg.match(new RegExp("\\b" + k + ':\\s*"([^"]*)"')) || [])[1] || "").trim();
const M = { script: [], conecta: [], img: [] };
if (usa("GA4")) { M.script.push("https://www.googletagmanager.com"); M.conecta.push("https://*.google-analytics.com", "https://*.analytics.google.com", "https://www.googletagmanager.com"); M.img.push("https://*.google-analytics.com", "https://www.googletagmanager.com"); }
if (usa("META_PIXEL")) { M.script.push("https://connect.facebook.net"); M.conecta.push("https://www.facebook.com", "https://connect.facebook.net"); M.img.push("https://www.facebook.com"); }
if (usa("TIKTOK_PIXEL")) { M.script.push("https://analytics.tiktok.com"); M.conecta.push("https://analytics.tiktok.com"); }

const SERVIDOR = ["https://script.google.com", "https://script.googleusercontent.com"], FOTOS = ["data:", "blob:", "https://drive.google.com", "https://*.googleusercontent.com"];
const junta = o => Object.entries(o).map(([k, v]) => k + " " + v.join(" ")).join("; ") + "; upgrade-insecure-requests";
const web = junta({
  "default-src": ["'self'"], "script-src": ["'self'", ...deWeb, ...M.script], "style-src": ["'self'", "'unsafe-inline'"], "img-src": ["'self'", ...FOTOS, ...M.img], "font-src": ["'self'"],
  "connect-src": ["'self'", ...SERVIDOR, ...M.conecta], "media-src": ["'self'", "blob:", "https:"], "frame-src": ["https://www.youtube-nocookie.com", "https://www.instagram.com", "https://www.tiktok.com"],
  "object-src": ["'none'"], "base-uri": ["'self'"], "form-action": ["'self'"], "frame-ancestors": ["'self'"] });
const app = junta({
  "default-src": ["'self'"], "script-src": ["'self'", ...deApp], "style-src": ["'self'", "'unsafe-inline'"], "img-src": ["'self'", ...FOTOS, "https://*.cdninstagram.com", "https://*.fbcdn.net"], "font-src": ["'self'"],
  "connect-src": ["'self'", ...SERVIDOR, "https://api.met.no"], "media-src": ["'self'", "blob:"], "worker-src": ["'self'"], "manifest-src": ["'self'"], "frame-src": ["'none'"],
  "object-src": ["'none'"], "base-uri": ["'self'"], "form-action": ["'self'"], "frame-ancestors": ["'none'"] });
for (const [n, p] of [["web", web], ["app", app]]) if (p.length > 1900) { console.log(`✗ La política de la ${n} es demasiado larga para Cloudflare (${p.length} de 2000)`); process.exit(1); }

// En _headers, la línea de la web va en /* y la de la app en /app/*, que primero quita la de la web
const ruta = join(dir, "_headers"), antes = readFileSync(ruta, "utf8"), lineas = antes.split("\n"); let bloque = "", puestas = 0;
const despues = lineas.map(l => { if (/^\S/.test(l) && !l.startsWith("#")) bloque = l.trim(); const m = l.match(/^(\s+)Content-Security-Policy:/); if (!m) return l; puestas++; return m[1] + "Content-Security-Policy: " + (bloque.startsWith("/app") ? app : web); }).join("\n");
if (puestas !== 2) { console.log(`✗ _headers debería tener dos políticas (web y app) y tiene ${puestas}`); process.exit(1); }
if (despues === antes) console.log(`✓ Política de seguridad al día (${deWeb.length} scripts de la web y ${deApp.length} de la app, por su huella)`);
else if (soloRevisar) { console.log("✗ La política de seguridad no coincide con las páginas: corre «node .github/revisar/csp.mjs .»"); process.exit(1); }
else { writeFileSync(ruta, despues); console.log(`✓ Política de seguridad actualizada (web ${web.length} y app ${app.length} caracteres)`); }
