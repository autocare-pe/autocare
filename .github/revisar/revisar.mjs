// AUTOCARE · revisión automática antes y después de publicar en Cloudflare.
//
//   node .github/revisar/revisar.mjs carpeta <carpeta>             revisa lo que se va a publicar
//   node .github/revisar/revisar.mjs funciones <raíz>              revisa lo que corre en Cloudflare (la IA de FRIDAY)
//   node .github/revisar/revisar.mjs informe <carpeta> <raíz>      revisa el historial de Git y las piezas de otros autores, y deja escrito
//                                                                  el resultado en app/revision.json: lo lee la app en Configuración › Seguridad
//   node .github/revisar/revisar.mjs en-linea <dirección> <versión>  revisa la web ya publicada
//
// Si algo falla, termina con error y GitHub no publica (o avisa que la web quedó mal).
// Nunca muestra la dirección del servidor que está en config.js.

import { readFileSync, readdirSync, statSync, existsSync, appendFileSync, writeFileSync } from "node:fs";
import { join, relative, resolve, extname, basename } from "node:path";
import { createRequire } from "node:module";
import { spawn, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createInterface } from "node:readline";

const require = createRequire(import.meta.url);
const fallas = [];
const ok = m => console.log("✓ " + m);
const falla = m => { fallas.push(m); console.log("✗ " + m); };
const resumen = m => { if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, m + "\n"); };
const dormir = ms => new Promise(r => setTimeout(r, ms));

function listar(dir) {
  const fuera = [];
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) fuera.push(...listar(p)); else fuera.push(p);
  }
  return fuera;
}

// Cómo se ve una clave de verdad de cada servicio. Si aparece una, no se publica (y nunca se escribe cuál es)
const LLAVES = [
  [/\b\d{8,12}:[A-Za-z0-9_-]{30,45}\b/, "llave de bot de Telegram"],
  [/AIza[0-9A-Za-z_-]{35}/, "llave de Google"],
  [/\bGOCSPX-[A-Za-z0-9_-]{20,}|\bya29\.[0-9A-Za-z_-]{20,}/, "acceso de Google"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "llave privada"],
  [/\bgh[pousr]_[A-Za-z0-9]{36,}\b|\bgithub_pat_[A-Za-z0-9_]{40,}/, "llave de GitHub"],
  [/\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}\b/, "llave de API"],
  [/\bcfut_[A-Za-z0-9_-]{30,}|\bv1\.0-[a-f0-9]{24}-[a-f0-9]{100,}/, "llave de Cloudflare"],
  [/\bEAA[A-Za-z0-9]{60,}\b/, "llave de Facebook o Instagram"],
  [/\bAKIA[0-9A-Z]{16}\b/, "llave de Amazon"],
  [/\bxox[baprs]-[A-Za-z0-9-]{10,}/, "llave de Slack"],
  [/\bnpm_[A-Za-z0-9]{36}\b/, "llave de npm"],
  [/\beyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}/, "sesión guardada (JWT)"],
];
// Las piezas de otros autores que van dentro de la app: su versión y su huella. Si el archivo cambia sin que cambie esto, no se publica
const PIEZAS = [
  { archivo: "app/vendor/preact-htm.js", huella: "85ac3529bc9539f60f27db8fcd9b1aff4b6a7a83b46b815dfe3be4e15401d9b2", trae: { preact: "10.5.14", htm: "3.1.1" } },
  { archivo: "app/vendor/sortable.js", huella: "8d70733591a596caf90d48f6ea4ce4851e93c3a100a805fe3ec863af233fee8e", trae: { sortablejs: "1.15.3" } },
];

// ───────────────────────── antes de publicar ─────────────────────────
/** Lo que corre en Cloudflare: escrito sin errores, sin llaves y con la IA conectada */
function revisarFunciones(raiz) {
  const dir = join(raiz, "functions"), l = existsSync(dir) ? listar(dir) : [], cfg = existsSync(join(raiz, "wrangler.jsonc")) ? readFileSync(join(raiz, "wrangler.jsonc"), "utf8") : "";
  if (!l.length) return ok("No hay funciones que revisar");
  let acorn = null; try { acorn = require(process.env.ACORN || "acorn"); } catch (e) { falla("No se pudo cargar el revisor de código (acorn)"); return; }
  for (const f of l) {
    const n = relative(raiz, f), t = readFileSync(f, "utf8"); if (extname(f) !== ".js") { falla(`En functions/ solo va código: ${n}`); continue; }
    try { acorn.parse(t, { ecmaVersion: "latest", sourceType: "module" }); } catch (e) { falla(`Error de escritura en ${n}: ${e.message}`); }
    for (const [r, que] of LLAVES) if (r.test(t)) falla(`Hay una llave escrita en ${n} (${que})`);
  }
  if (!/"ai"\s*:\s*\{\s*"binding"\s*:\s*"AI"\s*\}/.test(cfg)) falla("wrangler.jsonc: falta conectar la IA de FRIDAY (ai › AI)");
  if (!fallas.length) ok(`Funciones de Cloudflare revisadas (${l.length}) y la IA de FRIDAY conectada`);
}
function revisarCarpeta(dir) {
  const todos = listar(dir).map(f => relative(dir, f).split("\\").join("/")).sort();
  ok(`${todos.length} archivos para publicar`);

  // 1. Nada privado: plan con datos, código del servidor, respaldos, Excel, calendarios, notas u ocultos
  const PROHIBIDOS = [/\.gs$/i, /\.json$/i, /\.zip$/i, /\.xlsx?$/i, /\.csv$/i, /\.ics$/i, /\.txt$/i, /\.md$/i, /\.ya?ml$/i,
    /\.env/i, /\.pem$/i, /\.key$/i, /(^|\/)\./, /respaldo/i, /servidor/i, /subir-a-cloudflare/i, /node_modules/i];
  const PUBLICOS = ["robots.txt"];   // el único .txt que sí va: le dice a Google dónde está el mapa de la web
  const privados = todos.filter(f => !PUBLICOS.includes(f) && PROHIBIDOS.some(r => r.test(f)));
  if (privados.length) falla(`No van en la web (privados o de trabajo): ${privados.join(", ")}`);
  else ok("Ningún archivo privado: ni plan con datos, ni código del servidor, ni respaldos, ni ocultos");

  // 2. Límites de Cloudflare: 25 MB por archivo y 20.000 archivos
  const grandes = todos.filter(f => statSync(join(dir, f)).size > 25 * 1024 * 1024);
  if (grandes.length) falla(`Pesan más de 25 MB (Cloudflare no los acepta): ${grandes.join(", ")}`);
  else if (todos.length > 20000) falla("Son más de 20.000 archivos (límite de Cloudflare)");
  else ok("Tamaños dentro de lo que acepta Cloudflare");

  // 3. Ninguna llave escrita en el código
  const TEXTO = new Set([".html", ".js", ".mjs", ".css", ".svg", ".webmanifest", ""]);
  const conLlave = [];
  for (const f of todos) {
    if (!TEXTO.has(extname(f).toLowerCase())) continue;
    const t = readFileSync(join(dir, f), "utf8");
    for (const [r, que] of LLAVES) if (r.test(t)) conLlave.push(`${f} (${que})`);
  }
  if (conLlave.length) falla(`Hay una llave escrita en el código: ${conLlave.join(", ")}`);
  else ok("Ninguna llave ni clave escrita en el código");

  // 4. Páginas y archivos principales
  const BASE = ["index.html", "config.js", "_headers", "reclamos.html", "privacidad.html", "terminos.html", "cliente.html", "enlaces.html", "app/index.html", "app/sw.js", "app/manifest.webmanifest", "app/js/main.js", "app/js/friday.js"];
  const faltanBase = BASE.filter(f => !todos.includes(f));
  if (faltanBase.length) falla(`Faltan archivos principales: ${faltanBase.join(", ")}`);
  else ok("Están la web, la app, FRIDAY, el libro de reclamaciones, la privacidad, los términos y la página del cliente");
  // la ley pide que la política de privacidad sea fácil de encontrar (Ley 29733, art. 18): pie de la web y junto a cada formulario
  const sinEnlace = ["index.html", "reclamos.html", "cliente.html"].filter(f => todos.includes(f) && !readFileSync(join(dir, f), "utf8").includes('href="privacidad.html"'));
  if (sinEnlace.length) falla(`Falta el enlace a «Tu privacidad» en: ${sinEnlace.join(", ")}`);
  else ok("«Tu privacidad» está enlazada en la web, en el libro de reclamaciones y en la tarjeta del cliente");

  // el Libro de Reclamaciones se enlaza en cada página pública, siempre a la vista (Ley 29571, art. 150 y 151, con el cambio de la Ley 32495)
  const sinLibro = ["index.html", "cliente.html", "enlaces.html", "privacidad.html", "terminos.html"].filter(f => todos.includes(f) && !readFileSync(join(dir, f), "utf8").includes('href="reclamos.html"'));
  if (sinLibro.length) falla(`Falta el enlace al Libro de Reclamaciones en: ${sinLibro.join(", ")}`); else ok("El Libro de Reclamaciones está enlazado en todas las páginas públicas");
  if (todos.includes("index.html") && !readFileSync(join(dir, "index.html"), "utf8").includes('href="terminos.html"')) falla("Falta el enlace a los Términos del servicio en la web");

  // La app de gestión no se anuncia: ninguna página para clientes la enlaza, ni lo dice robots.txt ni el mapa del sitio
  const ENLAZA = /href=["'](?:https:\/\/[\w.-]+)?\.?\/?app\/?["'#?]/i;
  const delatan = todos.filter(f => /^[\w-]+\.html$/.test(f) || /^(assets\/[\w-]+\.js|robots\.txt|sitemap\.xml)$/.test(f)).filter(f => { const t = readFileSync(join(dir, f), "utf8"); return ENLAZA.test(t) || (/robots|sitemap/.test(f) && /\/app\b/.test(t)); });
  if (delatan.length) falla(`Una página para clientes enlaza la app de gestión: ${delatan.join(", ")}`); else ok("Ninguna página para clientes nombra la app de gestión");

  // Costos, proveedores y equipos viven en la hoja de Google: este código lo puede leer cualquiera
  const conCostos = todos.filter(f => /^app\/js\/(?!vistas\/|esquema\.js).*\.js$/.test(f) && /\b(?:costoProm|costo)\s*:\s*[1-9]/.test(readFileSync(join(dir, f), "utf8")));
  if (conCostos.length) falla(`Hay costos del negocio escritos en el código público: ${conCostos.join(", ")}`); else ok("Ningún costo del negocio en el código público");

  // 5. config.js: servidor con el formato de Google (sin mostrarlo) y WhatsApp de 9 dígitos
  let wa = "";
  if (todos.includes("config.js")) {
    const cfg = readFileSync(join(dir, "config.js"), "utf8");
    const api = (cfg.match(/API:\s*"([^"]*)"/) || [])[1] || "";
    wa = (cfg.match(/WHATSAPP:\s*"([^"]*)"/) || [])[1] || "";
    if (/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(api)) ok("config.js: la dirección del servidor tiene el formato correcto (no se muestra)");
    else falla("config.js: la dirección del servidor no tiene el formato de Google (…/exec)");
    if (/^9\d{8}$/.test(wa)) ok(`config.js: WhatsApp ${wa.replace(/(\d{3})(\d{3})(\d{3})/, "$1 $2 $3")}`);
    else falla("config.js: el WhatsApp debe tener 9 dígitos y empezar con 9");
  }

  // 6. Los botones de WhatsApp de la web llevan el mismo número que config.js
  if (wa && todos.includes("index.html")) {
    const idx = readFileSync(join(dir, "index.html"), "utf8");
    const nums = [...new Set([...idx.matchAll(/wa\.me\/(\d+)/g)].map(m => m[1]))];
    const otros = nums.filter(n => n !== "51" + wa);
    if (otros.length) falla(`index.html tiene botones de WhatsApp con otro número: ${otros.join(", ")}`);
    else ok(`Botones de WhatsApp de la web: ${nums.length ? "todos al " + wa.replace(/(\d{3})(\d{3})(\d{3})/, "$1 $2 $3") : "los pone la página al cargar"}`);
  }

  // 7. El código no tiene errores de escritura (archivos .js y los scripts dentro de cada página)
  let acorn = null;
  try { acorn = require(process.env.ACORN || "acorn"); } catch (e) { }
  if (!acorn) falla("No se pudo cargar el revisor de código (acorn)");
  else {
    const leer = (codigo, tipo) => {
      const tipos = tipo ? [tipo] : ["module", "script"];
      let error = null;
      for (const sourceType of tipos) {
        try { acorn.parse(codigo, { ecmaVersion: "latest", sourceType, allowHashBang: true }); return null; }
        catch (e) { error = error || e; }
      }
      return error;
    };
    const errores = [];
    let revisados = 0;
    for (const f of todos) {
      const ext = extname(f).toLowerCase();
      if (ext === ".js" || ext === ".mjs") {
        const e = leer(readFileSync(join(dir, f), "utf8"));
        revisados++;
        if (e) errores.push(`${f}: ${e.message}`);
      } else if (ext === ".html") {
        const html = readFileSync(join(dir, f), "utf8");
        let n = 0;
        for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
          const attrs = m[1], codigo = m[2];
          n++;
          if (/\bsrc\s*=/.test(attrs) || !codigo.trim()) continue;
          revisados++;
          if (/application\/ld\+json/i.test(attrs)) {
            try { JSON.parse(codigo); } catch (e) { errores.push(`${f} (script ${n}, datos para Google): ${e.message}`); }
            continue;
          }
          const e = leer(codigo, /type\s*=\s*["']?module/i.test(attrs) ? "module" : null);
          if (e) errores.push(`${f} (script ${n}): ${e.message}`);
        }
      }
    }
    if (errores.length) errores.forEach(e => falla(`Error de escritura en ${e}`));
    else ok(`Código sin errores de escritura (${revisados} archivos y scripts revisados)`);
  }

  // 8. La app sin señal: cada archivo que guarda el celular existe
  let version = "";
  if (todos.includes("app/sw.js")) {
    const sw = readFileSync(join(dir, "app/sw.js"), "utf8");
    version = (sw.match(/VERSION\s*=\s*"([^"]+)"/) || [])[1] || "";
    if (version) ok(`Versión de la app: ${version}`); else falla("app/sw.js no dice la versión (VERSION)");
    // la página dice su versión: así se da cuenta sola si quedó desfasada
    const enPagina = (readFileSync(join(dir, "app/index.html"), "utf8").match(/data-version="([^"]+)"/) || [])[1] || "";
    if (enPagina === version) ok("La página de la app y su copia sin señal tienen la misma versión"); else falla(`app/index.html dice ${enPagina || "nada"} en data-version y app/sw.js dice ${version}`);
    try {
      const lista = JSON.parse("[" + (sw.match(/ARCHIVOS\s*=\s*\[([\s\S]*?)\]/) || [])[1] + "]");
      const faltan = lista.filter(p => p !== "./" && !existsSync(resolve(dir, "app", p)));
      if (faltan.length) falla(`La app pide guardar archivos que no existen: ${faltan.join(", ")}`);
      else ok(`La app sin señal tiene sus ${lista.length} archivos`);
      const sueltos = todos.filter(f => /^app\/js\/.*\.js$/.test(f) && !lista.includes(f.slice(4)));
      if (sueltos.length) falla(`Archivos de la app que no se guardan para usarla sin señal: ${sueltos.join(", ")}`);
    } catch (e) { falla("No se pudo leer la lista de archivos de app/sw.js"); }
  }

  // 9. Nada de código dentro de los botones (onclick="…"): la política de seguridad lo bloquearía
  const enLinea = [];
  for (const f of todos.filter(f => /\.(html|js)$/.test(f) && !f.includes("vendor/"))) {
    const t = readFileSync(join(dir, f), "utf8"), m = t.match(/<[a-z][^<>`]*\son(?:click|load|error|submit|change|input|focus|blur)\s*=\s*["'][^"'$]/i);
    if (m) enLinea.push(`${f}: ${m[0].slice(0, 60)}`);
  }
  if (enLinea.length) falla(`Código dentro de una etiqueta (no va a funcionar): ${enLinea.join(" | ")}`); else ok("Ningún código suelto dentro de los botones");
  // ni mensajes de prueba, paradas o mapas del código que alguien olvidó quitar (los avisos de error sí se quedan)
  const prueba = todos.filter(f => /\.(html|js|css)$/.test(f) && !f.includes("vendor/")).map(f => [f, readFileSync(join(dir, f), "utf8").match(/\bconsole\.(?:log|debug|info|table|dir)\(|\bdebugger;|sourceMappingURL=|[^.\w]alert\(/)]).filter(x => x[1]);
  if (prueba.length) falla(`Quedó código de prueba: ${prueba.map(x => x[0] + " (" + x[1][0].trim() + ")").join(", ")}`); else ok("Ningún mensaje de prueba olvidado en el código");
  // las piezas de otros autores son las originales
  const otras = PIEZAS.filter(p => !todos.includes(p.archivo) || createHash("sha256").update(readFileSync(join(dir, p.archivo))).digest("hex") !== p.huella);
  if (otras.length) falla(`Cambió una pieza de otro autor sin anotarlo: ${otras.map(p => p.archivo).join(", ")}`);
  const sinAnotar = todos.filter(f => f.includes("vendor/") && !PIEZAS.some(p => p.archivo === f));
  if (sinAnotar.length) falla(`Hay una pieza de otro autor sin anotar en PIEZAS: ${sinAnotar.join(", ")}`);
  if (!otras.length && !sinAnotar.length) ok("Las piezas de otros autores son las originales");

  // 10. Protecciones de seguridad del sitio
  if (todos.includes("_headers")) {
    const h = readFileSync(join(dir, "_headers"), "utf8");
    const faltan = ["X-Content-Type-Options", "X-Frame-Options", "Strict-Transport-Security", "Content-Security-Policy", "Referrer-Policy", "Permissions-Policy"]
      .filter(c => !new RegExp("^\\s*" + c + "\\s*:", "mi").test(h));
    if (faltan.length) falla(`_headers: faltan protecciones: ${faltan.join(", ")}`);
    else ok("Protecciones de seguridad del sitio completas");
    if (/^\/\*\s*\n\s*! Access-Control-Allow-Origin\s*$/m.test(h)) ok("Otras páginas no pueden leer la nuestra"); else falla("_headers: falta cerrar la lectura desde otras páginas (! Access-Control-Allow-Origin)");
    if (/script-src[^;]*'unsafe-(inline|eval)'/i.test(h) || (h.match(/script-src 'self'/g) || []).length !== 2) falla("_headers: la política debe limitar los scripts en la web y en la app, sin permitir código suelto");
    else ok("Solo corre código de este sitio, en la web y en la app");
    if (/\/app\/\*[\s\S]*?X-Robots-Tag:\s*noindex/i.test(h)) ok("La app de gestión no aparece en Google (noindex)");
    else falla("_headers: falta que /app/* no aparezca en Google (X-Robots-Tag: noindex)");
  }

  if (process.env.GITHUB_OUTPUT && version) appendFileSync(process.env.GITHUB_OUTPUT, `version=${version}\n`);
  resumen(fallas.length ? `### ✗ Revisión: ${fallas.length} problema(s), no se publicó\n` + fallas.map(f => "- " + f).join("\n")
    : `### ✓ Revisión antes de publicar: todo bien (app ${version}, ${todos.length} archivos)`);
}

// ───────────────────────── el informe que lee la app ─────────────────────────
const num = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
/** Todo lo que alguna vez se guardó en Git, en todas las ramas: una clave borrada sigue en el historial */
async function revisarHistoria(raiz) {
  const git = (...a) => execFileSync("git", ["-C", raiz, ...a], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (git("rev-parse", "--is-shallow-repository").trim() === "true") return { ok: null, d: "Esta vez no llegó el historial completo." };
  const cambios = Number(git("rev-list", "--all", "--count")), malos = new Set();
  const nombres = [...new Set(git("log", "--all", "--diff-filter=AR", "--name-only", "--format=").split("\n").filter(Boolean))];
  nombres.filter(n => /(^|\/)\.env(\.|$)|\.(pem|p12|pfx|key|gs)$|(^|\/)(credentials?|secrets?)\./i.test(n)).forEach(n => malos.add(`archivo ${n}`));
  await new Promise((si, no) => {
    const p = spawn("git", ["-C", raiz, "log", "-p", "--all", "--no-color", "--text", "--unified=0", "--format=@@@%h"]);
    let commit = "", archivo = "", saltar = false;
    p.stdout.setEncoding("latin1");
    createInterface({ input: p.stdout, crlfDelay: Infinity }).on("line", l => {
      if (l.startsWith("@@@")) { commit = l.slice(3); return; }
      if (l.startsWith("+++ ")) { archivo = l.slice(6); saltar = /\.(png|jpe?g|webp|avif|gif|mp4|webm|woff2?|ico|zip|pdf|mp3)$/i.test(archivo); return; }
      if (saltar || l[0] !== "+") return;
      for (const [r, que] of LLAVES) if (r.test(l)) malos.add(`${que} en ${archivo} (cambio ${commit})`);
    }).on("close", si);
    p.on("error", no);
  });
  return malos.size ? { ok: 0, d: `En el historial de Git hay ${[...malos].slice(0, 3).join("; ")}. Hay que cambiar esa clave.` } : { ok: 1, d: `Revisé los ${num(cambios)} cambios guardados desde el primer día, en todas las ramas: ninguna clave.` };
}
/** ¿Alguna pieza de otro autor, o alguna herramienta con la que se publica, tiene una falla conocida? Lo dice el registro oficial de npm */
async function revisarPiezas(raiz) {
  const van = Object.assign({}, ...PIEZAS.map(p => p.trae)), pide = Object.fromEntries(Object.entries(van).map(([k, v]) => [k, [v]]));
  let j; try {
    const r = await fetch("https://registry.npmjs.org/-/npm/v1/security/advisories/bulk", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(pide), signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(r.status); j = await r.json();
  } catch (e) { return { ok: null, d: "El registro oficial no respondió esta vez." }; }
  const n = Object.keys(van), mal = n.filter(k => (j[k] || []).length);
  if (mal.length) return { ok: 0, d: `${mal.map(k => `${k} ${van[k]} tiene una falla conocida (${j[k][0].severity}): ${j[k][0].title}`).join("; ")}. Dile a Claude que la actualice.`.slice(0, 200) };
  return { ok: 1, d: `Las ${n.length} piezas de otros autores que usa la app son las originales y no tienen fallas conocidas en su registro oficial.` };
}
/** Archivos que ya nadie usa: ocupan sitio y son una cosa más que cuidar */
function revisarSobra(dir) {
  const todos = listar(dir).map(f => relative(dir, f).split("\\").join("/")), texto = todos.filter(f => /\.(html|js|css|webmanifest|xml|svg)$|^_/.test(f)).map(f => readFileSync(join(dir, f), "utf8")).join("\n");
  const raices = ["index.html", "404.html", "_headers", "_redirects", "robots.txt", "sitemap.xml", "app/revision.json"];
  const sobra = todos.filter(f => {
    if (raices.includes(f) || (/^[\w-]+\.html$/.test(f) && texto.includes(basename(f, ".html")))) return false;
    const b = basename(f); if (texto.includes(b)) return false;
    // las fotos salen en varios tamaños y formatos: «exterior-antes-1080.webp» se arma con el nombre y la medida
    const sin = b.replace(/\.[^.]+$/, "").replace(/\.(av1|hevc)$/, "").replace(/-\d{3,4}$/, ""), corto = sin.split("-")[0];
    if (/-v\d+$/.test(sin) || todos.some(x => basename(x).startsWith(sin + "-v") && /-v\d+\.\w+$/.test(x))) return true;      // una versión anterior de la misma imagen
    return !(texto.includes(sin) || texto.includes(corto + "-${") || texto.includes(`"${corto}"`) || texto.includes(`'${corto}'`));
  });
  return sobra.length ? { ok: 0, d: `${sobra.length === 1 ? "Sobra 1 archivo" : `Sobran ${sobra.length} archivos`} en la web: ${sobra.slice(0, 4).join(", ")}.` } : { ok: 1, d: "En la web no sobra ningún archivo." };
}
async function informe(dir, raiz) {
  const version = (readFileSync(join(dir, "app/sw.js"), "utf8").match(/VERSION\s*=\s*"([^"]+)"/) || [])[1] || "", bien = d => ({ ok: 1, d });
  // lo de «bien» directo es lo que ya revisó el paso «carpeta»: si no estuviera bien, no se llega hasta aquí
  const puntos = { api: bien("Ninguna clave escrita en el código."), env: bien("No hay archivo de claves."), xss: bien("Solo corre código de este sitio."), debug: bien("Ningún mensaje de prueba."), archivos: bien("Ningún archivo de trabajo en la web."),
    git: await revisarHistoria(raiz), aldia: await revisarPiezas(raiz), limpieza: revisarSobra(dir) };
  for (const [k, x] of Object.entries(puntos)) {
    console.log(`${x.ok === 1 ? "✓" : x.ok === 0 ? "✗" : "–"} ${k}: ${x.d}`);
    if (x.ok === 0) console.log(`::warning::${k}: ${x.d}`);                          // avisa sin frenar la publicación: la app y Telegram también lo dicen
  }
  writeFileSync(join(dir, "app/revision.json"), JSON.stringify({ en: new Date().toISOString(), version, puntos }));
  const mal = Object.values(puntos).filter(x => x.ok === 0).length;
  resumen(mal ? `### ⚠️ Seguridad del código: ${mal} punto(s) por ver` : "### ✓ Seguridad del código: todo bien");
}

// ───────────────────────── después de publicar ─────────────────────────
async function revisarEnLinea(base, version) {
  base = base.replace(/\/$/, "");
  const traer = async (ruta, opciones = {}) => {
    const r = await fetch(base + ruta + (ruta.includes("?") ? "&" : "?") + "nc=" + Date.now(), { redirect: "follow", headers: { "user-agent": "AUTOCARE-revision/1.0 (GitHub Actions)" }, ...opciones });
    return { r, t: await r.text() };
  };

  // 1. Sale la versión nueva (Cloudflare tarda unos segundos)
  let enLinea = "";
  for (let i = 0; i < 18; i++) {
    try { const { t } = await traer("/app/sw.js"); enLinea = (t.match(/VERSION\s*=\s*"([^"]+)"/) || [])[1] || ""; } catch (e) { }
    if (enLinea === version) break;
    await dormir(10000);
  }
  if (enLinea === version) ok(`En línea la app ${version}`);
  else falla(`En línea está la app ${enLinea || "(sin respuesta)"} y se esperaba ${version}`);

  // 2. La web responde con sus protecciones
  try {
    const { r, t } = await traer("/");
    if (r.ok) ok("La web responde"); else falla(`La web respondió ${r.status}`);
    const faltan = ["x-content-type-options", "x-frame-options", "strict-transport-security", "content-security-policy"].filter(c => !r.headers.get(c));
    if (faltan.length) falla(`En línea faltan protecciones: ${faltan.join(", ")}`); else ok("Protecciones de seguridad activas en línea");
    if (r.headers.get("access-control-allow-origin")) falla("En línea, otras páginas pueden leer la nuestra"); else ok("Otras páginas no pueden leer la nuestra");
    if (/href=["'](?:https:\/\/[\w.-]+)?\.?\/?app\/?["'#?]/i.test(t)) falla("La página de clientes enlaza la app de gestión"); else ok("La página de clientes no nombra la app de gestión");
  } catch (e) { falla("La web no respondió"); }

  // Las páginas que pide la ley responden
  for (const [ruta, dice] of [["/reclamos", "Libro de Reclamaciones"], ["/privacidad", "Tu privacidad"], ["/terminos", "Términos del servicio"]]) {
    try { const { r, t } = await traer(ruta); if (r.ok && t.includes(`<h1>${dice}</h1>`)) ok(`${dice}: responde`); else falla(`${ruta} no responde como debe (${r.status})`); } catch (e) { falla(`${ruta} no respondió`); }
  }

  // 3. La app de gestión no aparece en Google
  try {
    const { r } = await traer("/app/");
    if (/noindex/i.test(r.headers.get("x-robots-tag") || "")) ok("La app de gestión sigue fuera de Google");
    else falla("La app de gestión no tiene noindex en línea");
    // en la app rige su propia política, no la suma de las dos (se bloquearían entre sí)
    const csp = r.headers.get("content-security-policy") || "";
    if (/api\.met\.no/.test(csp) && (csp.match(/default-src/g) || []).length === 1) ok("La app tiene su propia política de seguridad"); else falla("La política de seguridad de la app no llegó bien en línea");
  } catch (e) { falla("La app no respondió"); }

  // 4. La IA de FRIDAY está, y no le contesta a quien no entró a la app
  if (existsSync("functions/api/friday.js")) try {
    const { r, t } = await traer("/api/friday"); let j = null; try { j = JSON.parse(t); } catch (e) { }
    if (r.ok && j && j.ok) ok("La IA de FRIDAY está conectada"); else falla("La IA de FRIDAY no contesta en línea");
    const p = await traer("/api/friday", { method: "POST", headers: { origin: base, "content-type": "application/json" }, body: JSON.stringify({ mensajes: [{ role: "user", content: "hola" }] }) });
    if (p.r.status === 401) ok("Sin entrar a la app, la IA no contesta"); else falla(`La IA de FRIDAY respondió ${p.r.status} a alguien que no entró a la app`);
  } catch (e) { falla("La IA de FRIDAY no respondió"); }

  // 5. Lo de trabajo nunca queda en línea (si no existe, Cloudflare devuelve la portada)
  for (const ruta of ["/.github/workflows/publicar.yml", "/.github/revisar/revisar.mjs", "/LEEME.md", "/.gitignore", "/.git/config", "/.git/HEAD", "/.env", "/.env.local", "/app/.env", "/package.json", "/wrangler.jsonc", "/functions/api/friday.js"]) {
    try {
      const { r, t } = await traer(ruta);
      const tipo = r.headers.get("content-type") || "";
      if (r.ok && (!/text\/html/i.test(tipo) || /Publicar en Cloudflare|revisión automática|\[core\]|onRequestPost|pages_build_output_dir/.test(t))) falla(`Está en línea algo que no debía: ${ruta}`);
    } catch (e) { }
  }
  if (!fallas.some(f => f.startsWith("Está en línea"))) ok("Nada de trabajo ni privado en línea");

  // 6. El informe de seguridad del código que lee la app
  try { const { r, t } = await traer("/app/revision.json"), j = r.ok ? JSON.parse(t) : null; if (j && j.puntos && Date.now() - Date.parse(j.en) < 3600000) ok("El informe de seguridad está en línea y es de hoy"); else falla("El informe de seguridad no llegó en línea"); } catch (e) { falla("El informe de seguridad no se pudo leer"); }

  resumen(fallas.length ? `### ✗ Revisión en línea: ${fallas.length} problema(s)\n` + fallas.map(f => "- " + f).join("\n")
    : `### ✓ Publicado y revisado: AUTOCARE ${version} en ${base}`);
}

const [modo, a, b] = process.argv.slice(2);
if (modo === "carpeta" && a) revisarCarpeta(a);
else if (modo === "funciones" && a) revisarFunciones(a);
else if (modo === "informe" && a && b) await informe(a, b);
else if (modo === "en-linea" && a && b) await revisarEnLinea(a, b);
else { console.log("Uso: revisar.mjs carpeta <carpeta> | funciones <raíz> | informe <carpeta> <raíz> | en-linea <dirección> <versión>"); process.exit(2); }

if (fallas.length) { console.log(`\n${fallas.length} problema(s). Revisa los ✗ de arriba.`); process.exit(1); }
console.log("\nTodo bien ✓");
