// AUTOCARE · trabaja sin señal. Si cambias cualquier archivo de la app, sube este número.
const VERSION = "4.8.0";
const CACHE = "autocare-" + VERSION;
const ARCHIVOS = ["./", "index.html", "manifest.webmanifest", "css/app.css", "css/friday.css", "vendor/preact-htm.js", "vendor/sortable.js",
  "js/main.js", "js/app.js", "js/api.js", "js/datos.js", "js/ui.js", "js/util.js", "js/esquema.js", "js/negocio.js", "js/piezas.js", "js/iconos.js", "js/friday.js", "js/friday-base.js", "js/friday-charla.js", "js/friday-agente.js", "js/friday-mas.js", "js/friday-voz.js", "js/friday-cerebro.js", "js/friday-tapar.js", "js/friday-hilo.js", "js/friday-cuerpo.js", "js/friday-ventana.js", "js/friday-taller.js", "js/friday-clases.js", "js/friday-piezas.js", "js/candado.js",
  "js/vistas/entrada.js", "js/vistas/inicio.js", "js/vistas/agenda.js", "js/vistas/ordenes.js", "js/vistas/clientes.js", "js/vistas/mas.js", "js/vistas/pronto.js", "js/vistas/config.js", "js/vistas/seguridad.js", "js/vistas/piloto.js", "js/vistas/finanzas.js", "js/vistas/tablero.js", "js/vistas/ventas.js", "js/vistas/campanas.js", "js/vistas/plan.js", "js/vistas/inventario.js", "js/vistas/activos.js", "js/vistas/fidelidad.js", "js/vistas/contenido.js", "js/vistas/resultados.js", "js/vistas/ayuda.js", "js/vistas/acceso.js", "js/imprimibles.js", "js/vistas/datos.js", "js/vistas/arranque.js", "js/vistas/merch.js", "js/guias.js", "js/practica.js", "js/semilla.js", "js/importar.js",
  "icons/icon-180.png", "icons/icon-192.png", "icons/favicon-32.png", "../assets/marca-chica.svg", "../assets/marca-chica-clara.svg", "../assets/logo-chico.svg", "../assets/logo-chico-claro.svg", "../assets/archivo.woff2", "../assets/movimiento.css", "../assets/movimiento.js", "../assets/marca.svg", "../assets/marca-clara.svg", "../assets/logo-horizontal.svg", "../assets/logo-horizontal-claro.svg", "../assets/logo-vertical.svg", "../assets/logo-vertical-claro.svg", "../assets/qr.js", "../assets/ruleta.js", "../config.js"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).catch(() => { })));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("autocare-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("message", e => { if (e.data === "activar") self.skipWaiting(); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/") || e.request.cache === "no-store") return;   // lo que contesta el servidor no se guarda; y lo que se pide «fresco» (¿funciona todo?) va directo a internet
  const red = () => fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; });
  // config.js: se usa la copia guardada al instante y se actualiza por detrás (antes se esperaba a internet en cada apertura)
  if (u.pathname.endsWith("/config.js")) { const n = red(); e.waitUntil(n.catch(() => { })); e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || n)); return; }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || red()).catch(() => caches.match("index.html")));
});
