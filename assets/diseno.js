// AUTOCARE · web pública · diseño v14 · lo que se mueve (diseno.js)
// Se carga después del código de la reserva y no lo toca. Si este archivo falla, la web y la reserva funcionan igual: lo que
// empieza escondido lo esconde este archivo, nunca la hoja de estilos.
// · La idea es una sola: aquí el movimiento limpia. El jalador destapa las fotos y los títulos, la tarjeta se lava con el dedo.
// · Se mueve solo la historia de la portada; lo demás responde a lo que hace la persona (Val Head, Designing Interface Animation).
// · Videos solo a la vista, después de que la página cargó, y nunca con ahorro de datos: de 1 a 3 s de carga, el rebote
//   sube 32 % (Google/SOASTA, 2017). Un botón los pausa (WCAG 2.2, 2.2.2) y se respeta «reducir movimiento».

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const M = "assets/medios/";
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const red = navigator.connection || {};
const ahorro = !!(red.saveData || /(^|-)2g$/.test(red.effectiveType || ""));
const leer = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const poner = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
let quieto = leer("ac_quieto") ? leer("ac_quieto") === "1" : reduce.matches;   // la persona pidió videos quietos
let permiso = false;                                                            // tocó «Ver videos»: se bajan aunque haya ahorro de datos
const puedeSolo = () => !quieto && (!ahorro || permiso);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const I = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
  pausa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>',
};
const V = "14", VM = "16";   // versión de los archivos que se bajan después: la tarjeta (tarjeta.js y tarjeta.css) y movimiento.js
let MOV = null;              // movimiento.js: llega cuando la página ya cargó. Sin él todo funciona igual, sin esas animaciones
const pausa = ms => new Promise(ok => setTimeout(ok, ms));
const suave = u => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
function ver(el, fn, umbral = .2) {
  if (!el) return;
  if (!("IntersectionObserver" in window)) { fn(); return; }
  let hecho = false;
  const o = new IntersectionObserver(es => es.forEach(e => { if (!hecho && e.isIntersecting && e.intersectionRatio >= umbral) { hecho = true; o.disconnect(); fn(); } }), { threshold: [0, umbral] });
  o.observe(el);
}
// Formatos de video en orden de preferencia para este equipo: AV1 (Chrome y Android), HEVC (iPhone y Safari) y H.264,
// que todos leen. Mismo video y misma calidad, menos megas. Si uno falla al cargar, se prueba el siguiente.
const FORMATOS = (() => {
  const f = [];
  try {
    const v = document.createElement("video");
    if (v.canPlayType('video/mp4; codecs="av01.0.08M.10"') === "probably") f.push("av1");
    if (v.canPlayType('video/mp4; codecs="hvc1.1.6.L120.90"')) f.push("hevc");
  } catch (e) { }
  f.push("mp4"); return f;
})();
const EXT = { av1: ".av1.mp4", hevc: ".hevc.mp4", mp4: ".mp4" };
const cargado = new Promise(ok => { if (document.readyState === "complete") ok(); else addEventListener("load", ok, { once: true }); });

// ================================================================== 1 · PORTADA: la historia del auto en unos 15 segundos
// La foto de portada es el «poster» del video: se ve al instante y el video la reemplaza cuando ya puede correr.
function portada() {
  const heroe = $("#heroe"), v = $("#h-video"), btn = $("#h-pausa"); if (!heroe || !v) return;
  const cortes = String(v.dataset.cortes || "0").split(",").map(Number);
  const barras = $$(".h-barras i", heroe), etis = $$(".h-etis span", heroe);
  let visible = true, empezo = false, raf = 0, fi = 0;
  const pintarBoton = () => { const mov = puedeSolo(); btn.innerHTML = mov ? I.pausa : I.play; btn.setAttribute("aria-label", mov ? "Pausar el video" : "Ver el video"); };
  const tramo = t => { let i = 0; cortes.forEach((c, j) => { if (t >= c) i = j; }); return i; };
  const avance = () => {
    const t = v.currentTime, d = v.duration || 15.5, i = tramo(t);
    barras.forEach((b, j) => { const ini = cortes[j], fin = cortes[j + 1] ?? d; b.style.setProperty("--p", j < i ? 1 : j > i ? 0 : Math.min(1, (t - ini) / (fin - ini))); });
    etis.forEach((e, j) => e.classList.toggle("ya", j === i));
    raf = requestAnimationFrame(avance);
  };
  const fuente = () => { v.src = v.dataset[FORMATOS[fi]] || v.dataset.mp4; v.load(); };
  v.addEventListener("error", () => { if (fi < FORMATOS.length - 1) { fi++; fuente(); if (puedeSolo() && visible) v.play().catch(() => { }); } });
  v.addEventListener("playing", () => { v.classList.add("corre"); heroe.classList.add("historia"); cancelAnimationFrame(raf); avance(); });
  v.addEventListener("pause", () => cancelAnimationFrame(raf));
  const actualizar = () => {
    if (heroe.classList.contains("con-foto")) return;
    if (puedeSolo() && visible) {
      if (!empezo) { empezo = true; fuente(); }
      // solo si el navegador no deja correr videos solos se queda quieto; si el formato falló, el aviso «error» prueba el siguiente
      const p = v.play(); if (p && p.catch) p.catch(e => { if (e && e.name === "NotAllowedError") { quieto = true; pintarBoton(); } });
    } else if (!v.paused) v.pause();
    pintarBoton();
  };
  btn.addEventListener("click", () => {
    if (puedeSolo()) { quieto = true; poner("ac_quieto", "1"); }
    else { quieto = false; permiso = true; poner("ac_quieto", "0"); }
    actualizar(); reels.todos(); botonPausa();
  });
  if ("IntersectionObserver" in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; if (empezo || puedeSolo()) actualizar(); }, { threshold: .25 }).observe(heroe);
  // el video espera a que la página termine de cargar: primero la foto (LCP), después el movimiento
  cargado.then(() => { btn.classList.remove("oculto"); pintarBoton(); setTimeout(actualizar, 150); });
  portada.actualizar = actualizar;
}

// La barra de abajo se aparta mientras el botón de la portada está a la vista: un solo botón por pantalla
function barra() {
  const cta = $("#cta-heroe"), b = $("#barra");
  if (cta && b && "IntersectionObserver" in window) new IntersectionObserver(es => b.classList.toggle("escondida", es[0].isIntersecting)).observe(cta);
}

// ================================================================== 2 · ANTES Y DESPUÉS: el jalador destapa la foto limpia
// Sucio y limpio a la vez, en la misma foto: se compara de un vistazo. Se arrastra con el dedo, y los botones hacen lo mismo sin
// arrastrar (WCAG 2.2, 2.5.7).
function antesDespues() {
  const marco = $("#ad-marco"), minis = $("#ad-minis"); if (!marco || !minis) return;
  const et = $("#ad-et"), tog = $$(".ad-tog button", marco), la = $(".ad-l-a", marco), ld = $(".ad-l-d", marco);
  let tocado = false, txt = { antes: "Antes", despues: "Después" }, x = 50, raf = 0, turno = 0;   // x: dónde va el jalador (100, todo sucio; 0, todo limpio)
  const poner = v => {
    x = Math.max(0, Math.min(100, v)); marco.style.setProperty("--x", x.toFixed(2) + "%");
    const e = x > 50 ? "antes" : "despues"; if (marco.dataset.estado === e) return;
    const era = MOV && tog.find(b => b.getAttribute("aria-pressed") === "true"), de = era && era.getBoundingClientRect();
    marco.dataset.estado = e; tog.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === e)));
    if (de) MOV.saltar(tog.find(b => b.dataset.v === e), de, { alto: 0 });   // el fondo salta de «Antes» a «Después»
  };
  const mover = (a, ms) => new Promise(ok => {
    cancelAnimationFrame(raf); if (reduce.matches) { poner(a); return ok(); }
    const de = x, t0 = performance.now(); marco.classList.add("mueve");
    const paso = t => { const u = Math.max(0, Math.min(1, (t - t0) / ms)); poner(de + (a - de) * suave(u)); if (u < 1) raf = requestAnimationFrame(paso); else { marco.classList.remove("mueve"); ok(); } };
    raf = requestAnimationFrame(paso);
  });
  const toque = () => { tocado = true; turno++; };
  const ir = e => { mover(e === "antes" ? 100 : 0, 820); et.textContent = txt[e]; };
  // sucia, pasa el jalador, limpia, y se queda a la mitad para comparar
  async function pasada(antes) {
    const n = ++turno, sigo = () => n === turno; if (reduce.matches) { poner(50); return; }
    poner(100); await pausa(antes); if (!sigo()) return;
    await mover(0, 1300); if (!sigo()) return; await pausa(900); if (!sigo()) return; mover(50, 760);
  }
  // cada par dice lo que muestra: el aro se fotografió con espuma, así que dice «Con espuma», no «Antes»
  const rotular = b => { txt = { antes: b.dataset.ea || "Antes", despues: b.dataset.ed || "Después" }; tog.forEach(z => { z.textContent = txt[z.dataset.v]; }); if (la) la.textContent = txt.antes; if (ld) ld.textContent = txt.despues; };
  const primero = $("button[aria-pressed=true]", minis); if (primero) rotular(primero);
  tog.forEach(b => b.addEventListener("click", e => { e.stopPropagation(); toque(); ir(b.dataset.v); }));

  let id = null, x0 = 0, y0 = 0, lleva = false, meta = 50, fin = 0;
  const enX = e => { const r = marco.getBoundingClientRect(); return (e.clientX - r.left) / r.width * 100; };
  const sigue = () => { if (!lleva) return; poner(x + (meta - x) * .4); raf = requestAnimationFrame(sigue); };
  marco.addEventListener("pointerdown", e => { if (e.button || e.target.closest(".ad-tog")) return; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; lleva = false; });
  marco.addEventListener("pointermove", e => {
    if (e.pointerId !== id) return; meta = enX(e);
    if (lleva) return;
    const dx = Math.abs(e.clientX - x0); if (dx < 6 || dx < Math.abs(e.clientY - y0)) return;
    lleva = true; toque(); cancelAnimationFrame(raf); marco.classList.add("mueve", "mano"); try { marco.setPointerCapture(id); } catch (z) { } sigue();
  });
  const soltar = e => {
    if (e.pointerId !== id) return; id = null; if (!lleva) return;
    lleva = false; fin = Date.now(); marco.classList.remove("mueve", "mano"); const m = Math.max(0, Math.min(100, meta)); mover(m < 9 ? 0 : m > 91 ? 100 : m, 180);
  };
  marco.addEventListener("pointerup", soltar); marco.addEventListener("pointercancel", soltar);
  marco.addEventListener("dragstart", e => e.preventDefault());
  marco.addEventListener("click", e => { if (e.target.closest(".ad-tog") || Date.now() - fin < 350) return; toque(); ir(x > 50 ? "despues" : "antes"); });

  const src = (k, lado, w, ext) => `${M}${k}-${lado}-${w}.${ext}`;
  const pon = (pic, lado, k, op) => {
    const s = $("source", pic), img = $("img", pic);
    if (op.antes) { if (s) s.remove(); img.removeAttribute("srcset"); img.src = lado === "antes" ? op.antes : op.despues; return; }
    if (s) s.srcset = `${src(k, lado, 720, "avif")} 720w, ${src(k, lado, 1080, "avif")} 1080w, ${src(k, lado, 1440, "avif")} 1440w`;
    img.srcset = `${src(k, lado, 720, "webp")} 720w, ${src(k, lado, 1080, "webp")} 1080w, ${src(k, lado, 1440, "webp")} 1440w`; img.src = src(k, lado, 720, "webp");
  };
  minis.addEventListener("click", e => {
    const b = e.target.closest("button[data-k]"); if (!b || b.getAttribute("aria-pressed") === "true") return;
    $$("button", minis).forEach(z => z.setAttribute("aria-pressed", String(z === b))); toque();
    const op = b.dataset.antes ? { antes: b.dataset.antes, despues: b.dataset.despues } : {}, pa = $(".ad-antes", marco), pd = $(".ad-despues", marco);
    const precarga = op.antes ? [op.antes, op.despues] : ["antes", "despues"].map(l => src(b.dataset.k, l, 720, "webp"));
    Promise.all(precarga.map(s => new Promise(ok => { const i = new Image(); i.onload = i.onerror = ok; i.src = s; }))).then(() => {
      if (b.getAttribute("aria-pressed") !== "true") return;   // ya tocó otra
      pon(pa, "antes", b.dataset.k, op); pon(pd, "despues", b.dataset.k, op);
      $("img", pa).alt = b.dataset.xa || `${b.dataset.n}, antes del servicio`; $("img", pd).alt = b.dataset.xd || `${b.dataset.n}, después del servicio`;
      rotular(b); $("#ad-nombre").textContent = b.dataset.n; $("#ad-auto").textContent = b.dataset.a || "";
      if (!reduce.matches && marco.animate) marco.animate([{ opacity: .35 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
      pasada(420);
    });
  });
  // la primera vez que se ve, el jalador pasa solo: así se entiende qué hace
  if (!reduce.matches) { poner(100); ver(marco, () => { if (!tocado) pasada(450); }, .5); }
  // fotos de antes y después subidas en la app (Configuración › Mi web): se suman a la fila
  const app = () => {
    const P = window.ACWEB && window.ACWEB.P; if (!P || minis.dataset.app) return;
    const gal = (P.galeria || []).filter(g => g && g.antes && g.despues).slice(0, 4); if (!gal.length) return;
    minis.dataset.app = "1"; minis.classList.add("muchas");
    minis.insertAdjacentHTML("beforeend", gal.map((g, i) => {
      const n = esc(g.txt || `Trabajo ${i + 1}`);
      return `<button type="button" aria-pressed="false" data-k="app${i}" data-antes="${esc(g.antes)}" data-despues="${esc(g.despues)}" data-n="${n}" data-a=""><span class="mi-esq"><img src="${esc(g.despues)}" alt="" width="80" height="100" loading="lazy"></span><span>${n}</span></button>`;
    }).join(""));
  };
  app(); document.addEventListener("ac:datos", app);
}

// ================================================================== 3 · PRECIOS: las cifras ruedan al cambiar el tamaño
const previos = new Map();
function odometro(el, texto, previo) {
  if (!el || reduce.matches || !previo || previo === texto) return;
  const dig = t => (t.match(/\d/g) || []), nue = dig(texto), vie = dig(previo); if (!nue.length || !vie.length) return;
  while (vie.length < nue.length) vie.unshift("0"); while (vie.length > nue.length) vie.shift();   // de S/ 70 a S/ 105: el 1 entra rodando desde el 0
  const html = [...texto].map(c => /\d/.test(c) ? `<span class="od-c"><span class="od-t">${"0123456789".split("").map(d => `<span>${d}</span>`).join("")}</span></span>` : `<span>${c === " " ? "&nbsp;" : esc(c)}</span>`).join("");
  el.innerHTML = `<span class="vh">${esc(texto)}</span><span class="od" aria-hidden="true">${html}</span>`;
  const tiras = $$(".od-t", el);
  tiras.forEach((t, j) => { t.style.setProperty("--n", vie[j]); t.style.transitionDelay = j * 45 + "ms"; });
  requestAnimationFrame(() => requestAnimationFrame(() => tiras.forEach((t, j) => t.style.setProperty("--n", nue[j]))));
}
function cifras() {
  ["#lista-paquetes", "#r-paquetes"].forEach(sel => {
    const caja = $(sel); if (!caja) return;
    const mirar = () => $$(".precio[data-precio]", caja).forEach(el => {
      if (el.querySelector(".od")) return;
      const k = sel + el.dataset.precio, t = el.textContent.trim(), antes = previos.get(k);
      if (antes && antes !== t) odometro(el, t, antes);
      previos.set(k, t);
    });
    mirar(); new MutationObserver(mirar).observe(caja, { childList: true });
  });
  document.addEventListener("ac:total", e => { const { el, antes, ahora } = e.detail; odometro(el, ahora, antes); });
}

// ================================================================== 4 · ASÍ TRABAJAMOS: videos cortos que se mueven a la vista
const reels = (() => {
  const lista = new Map();
  const obs = "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(e => {
    const r = lista.get(e.target); if (!r) return; r.visible = e.isIntersecting && e.intersectionRatio >= .5; actualizar(r);
  }), { threshold: [0, .5, .9] }) : null;
  function actualizar(r) {
    if (r.visible && puedeSolo()) {
      if (!r.listo) { r.listo = true; r.el.preload = "auto"; r.el.src = `${M}${r.el.dataset.base}${EXT[FORMATOS[r.fi]]}`; }
      const p = r.el.play(); if (p && p.catch) p.catch(() => { });
    } else if (!r.el.paused) r.el.pause();
  }
  function registrar(el) {
    const r = { el, visible: false, listo: false, fi: 0 };
    el.addEventListener("error", () => { if (r.fi < FORMATOS.length - 1) { r.fi++; r.listo = false; actualizar(r); } });
    lista.set(el, r); el.muted = true; el.defaultMuted = true; el.playsInline = true; el.loop = true;
    if (obs) obs.observe(el); else r.visible = true;
    // con ahorro de datos o videos quietos: tocar uno lo enciende
    el.parentElement.addEventListener("click", () => { if (!puedeSolo()) { quieto = false; permiso = true; poner("ac_quieto", "0"); todos(); portada.actualizar && portada.actualizar(); botonPausa(); } });
  }
  function todos() { lista.forEach(actualizar); }
  return { registrar, todos };
})();
function botonPausa() {
  const b = $("#pausa"); if (!b) return;
  const mov = puedeSolo();
  b.innerHTML = (mov ? I.pausa : I.play) + `<span>${mov ? "Pausar videos" : "Ver videos"}</span>`;
  b.setAttribute("aria-pressed", String(!mov));
}
function proceso() {
  const vids = $$("#reels video"); if (!vids.length) return;
  cargado.then(() => vids.forEach(reels.registrar));
  const b = $("#pausa");
  if (b) b.addEventListener("click", () => {
    if (puedeSolo()) { quieto = true; poner("ac_quieto", "1"); } else { quieto = false; permiso = true; poner("ac_quieto", "0"); }
    botonPausa(); reels.todos(); portada.actualizar && portada.actualizar();
  });
  botonPausa();
}

// ================================================================== 5 · LA TARJETA DE REGALO
// El regalo de la cabecera se abre y sale la tarjeta (tarjeta.js). Quien ya tiene la suya entra directo a sus sellos, y el ícono le
// dice cuántos lleva. Si algo falla, el enlace de siempre: cliente.html.
let modTarjeta = null;
function pedirTarjeta() {
  if (modTarjeta) return modTarjeta;
  const css = new Promise(ok => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "assets/tarjeta.css?v=" + V; l.onload = l.onerror = ok; document.head.appendChild(l); });
  modTarjeta = Promise.all([import("./tarjeta.js?v=" + V), css]).then(r => r[0]); modTarjeta.catch(() => { modTarjeta = null; });
  return modTarjeta;
}
const fidelidad = () => { const P = window.ACWEB && window.ACWEB.P; return (P && P.fidelidad) || {}; };
function regalo() {
  const a = $("#mi-tarjeta"), mini = $("#mini-tj"), n = $("#mt-n"); if (!a) return;
  const llave = leer("autocare_tarjeta");
  if (llave && n) {   // ya es cliente: cuántos sellos lleva, de lo último que vio
    try { const f = JSON.parse(leer("ac_p_" + llave.slice(0, 12)) || "null").v.fidelidad; if (f && f.activo && f.actuales >= 0) { n.textContent = f.disponibles ? f.disponibles : `${f.actuales}/${f.cada}`; n.classList.toggle("lista", !!f.disponibles); n.classList.remove("oculto"); a.setAttribute("aria-label", f.disponibles ? "Mis recompensas: tienes un regalo" : `Mis recompensas: ${f.actuales} de ${f.cada} sellos`); } } catch (e) { }
  }
  if (mini) {
    const pintar = () => { const F = fidelidad(), cada = Math.min(12, Number(F.cada) || 8), van = Number(F.regalo) || 2; $("#mini-s").innerHTML = Array.from({ length: cada }, (_, i) => `<i class="${i < van ? "si" : i === cada - 1 ? "meta" : ""}" style="--k:${i}">${i === cada - 1 ? '<svg viewBox="0 0 24 24"><path d="M4 11h16v8.500a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 19.500zM3 7h18v3H3z" fill="#D0FF14"/><path d="M12 7v14M12 7C11 4 7.500 2.500 6.500 4.500S9 7 12 7zm0 0c1-3 4.500-4.500 5.500-2.500S15 7 12 7z" fill="none" stroke="#0A0A0A" stroke-width="1.300"/></svg>' : ""}</i>`).join(""); mini.classList.toggle("oculto", F.activo === false); };
    pintar(); document.addEventListener("ac:datos", pintar); ver(mini, () => mini.classList.add("ya"), .6);
  }
  const abrir = async (e, origen) => {
    if (llave) { if (origen !== a) location.href = a.href; return; }         // ya tiene su tarjeta: va a verla
    if (e.metaKey || e.ctrlKey || e.shiftKey || fidelidad().activo === false) { if (origen !== a) location.href = a.href; return; }
    e.preventDefault(); if (document.querySelector("dialog[open]")) return;
    origen.classList.add("abre");
    try {
      const F = fidelidad(), [m] = await Promise.all([pedirTarjeta(), pausa(reduce.matches ? 0 : 300)]);
      const wa = $("#wa-cierre"), num = wa && !wa.classList.contains("oculto") ? (wa.href.match(/wa\.me\/(\d+)/) || [])[1] : "";
      m.abrirRegalo({ origen, datos: F, tarjeta: a.getAttribute("href"), regalar: num ? `https://wa.me/${num}?text=${encodeURIComponent("Hola, quiero regalar un lavado. ¿Cómo hacemos?")}` : "",
        alReservar: () => { const b = $("#cta-heroe"); if (b) b.click(); } });
    } catch (x) { origen.classList.remove("abre"); location.href = a.href; }
  };
  a.addEventListener("click", e => abrir(e, a)); if (mini) mini.addEventListener("click", e => abrir(e, mini));
  // se baja cuando la página ya cargó (con ahorro de datos, recién al tocar)
  if (!ahorro && !llave) cargado.then(() => setTimeout(() => pedirTarjeta().then(m => m.prepararEspuma()).catch(() => { }), 2500));
  // la reserva hecha: su tarjeta, con los sellos que ganará, y una salpicadura desde el visto
  document.addEventListener("ac:reservado", async e => {
    const caja = $("#listo-tj"), F = e.detail.F || {};
    try {
      const m = await pedirTarjeta(), ok = $("#r-listo .ok-ani");
      if (ok) { const r = ok.getBoundingClientRect(), c = $("#r-listo").getBoundingClientRect(); $("#r-listo").style.position = "relative"; setTimeout(() => m.salpicar($("#r-listo"), r.left - c.left + r.width / 2, r.top - c.top + r.height / 2, 34, 1.3), 260); }
      if (caja) { caja.innerHTML = m.tarjetaHtml({ nombre: e.detail.nombre || "", actuales: Number(F.regalo) || 2, cada: F.cada, premio: F.premio }); const v = m.vivirTarjeta(caja, {}); setTimeout(() => v && v.empezar(), reduce.matches ? 0 : 750); }
    } catch (x) { if (caja) caja.remove(); }
  });
}

// ================================================================== 6 · TÍTULOS, FILAS Y PASOS: entran una vez, al verse
function titulos() {
  if (reduce.matches || !("IntersectionObserver" in window)) return;
  $$(".seccion h2, .cierre-t").forEach(t => {   // el jalador los destapa
    const s = document.createElement("span"); s.className = "jt"; s.append(...t.childNodes); t.append(s); t.classList.add("jala");
    ver(t, () => t.classList.add("ya"), .4);
  });
}
function entradas() {
  if (reduce.matches || !("IntersectionObserver" in window)) return;
  const entra = (el, ms, umbral, listo = () => true, luego = true) => {
    if (!el) return; el.classList.add("espera");
    const ya = () => { el.classList.remove("espera"); el.classList.add("entra"); setTimeout(() => el.classList.remove("entra"), ms); };
    ver(el, () => { if (listo()) ya(); else { el.classList.remove("espera"); if (luego) document.addEventListener("ac:datos", () => requestAnimationFrame(ya), { once: true }); } }, umbral);
  };
  // si se llega a los precios antes que ellos, las filas ya están a la vista: no vuelven a entrar, solo rueda el precio
  const lista = $("#lista-paquetes"); entra(lista, 1700, .1, () => !!$(".fila:not(.espera-p)", lista), false);
  entra($("#reels"), 1300, .15);
  const pr = $(".promesas"); if (pr) { $$("svg > *", pr).forEach(x => x.setAttribute("pathLength", "1")); pr.classList.add("dibuja"); $$("li", pr).forEach((li, i) => { li.style.setProperty("--k", i); ver(li, () => li.classList.add("ya"), .5); }); }
}

// ================================================================== 7 · LA HOJA DE RESERVA: se baja con el dedo y responde al elegir
function hojaGestos() {
  const hoja = $("#reserva"), cab = hoja && $(".hoja-cab", hoja); if (!cab) return;
  let id = null, y0 = 0, t0 = 0, dy = 0;
  cab.addEventListener("pointerdown", e => { if (innerWidth >= 980 || e.button || e.target.closest("button")) return; id = e.pointerId; y0 = e.clientY; t0 = performance.now(); dy = 0; hoja.classList.add("tira"); try { cab.setPointerCapture(id); } catch (x) { } });
  cab.addEventListener("pointermove", e => { if (e.pointerId !== id) return; dy = Math.max(0, e.clientY - y0); hoja.style.transform = dy ? `translateY(${dy}px)` : ""; });
  const fin = e => {
    if (e.pointerId !== id) return; id = null; hoja.classList.remove("tira");
    if (e.type === "pointerup" && (dy > 150 || (dy > 45 && dy / Math.max(1, performance.now() - t0) > .55))) { hoja.style.transform = "translateY(100%)"; setTimeout(() => { $("#h-cerrar").click(); setTimeout(() => { hoja.style.transform = ""; }, 420); }, reduce.matches ? 0 : 200); }
    else hoja.style.transform = "";
  };
  cab.addEventListener("pointerup", fin); cab.addEventListener("pointercancel", fin);
  // un golpecito en lo que se acaba de tocar (la lista se vuelve a pintar, por eso se busca de nuevo)
  hoja.addEventListener("click", e => {
    const b = e.target.closest("[data-s], [data-t]"); if (!b || reduce.matches) return;
    const zona = b.closest(".combo-l, .opciones, .chips"), sel = b.dataset.s ? `[data-s="${CSS.escape(b.dataset.s)}"]` : `[data-t="${CSS.escape(b.dataset.t)}"]`; if (!zona) return;
    const donde = zona.classList.contains("combo-l") ? "#combo-l " : zona.classList.contains("opciones") ? "#r-paquetes " : "";
    requestAnimationFrame(() => $$(donde + sel, hoja).forEach(x => {
      x.classList.add("golpecito");
      if (MOV && x.matches(".opcion.si")) { x.classList.add("traza"); MOV.trazar(x, { color: "#0A0A0A", grosor: 2, ms: 600 }).then(() => x.classList.remove("traza")); }   // el borde de lo elegido se dibuja
    }));
  });
}

// ================================================================== 8 · RESPUESTAS A LA MANO: cada una en un solo tipo de cosa, para que siempre signifique lo mismo
//  Arrow relay     lo que lleva a otro paso: filas de precios y «Continuar» (diseno.css)      Tracing line   el recomendado, una vez, y lo que elegiste
//  Letter roll     un botón que cambia de palabra; en la laptop, los botones de reservar      Lift and tilt  la tarjeta de regalo y, en la laptop, los videos
//  Square fill     botones con borde, desde donde los tocas                                   Brackets       la foto que estás mirando (diseno.css)
//  To Sent         «Avisar por WhatsApp», cuando ya se abrió                                  Selection hop  tamaño, día, hora, distrito, Antes y Después
//  Plus to cross   preguntas y «Agregar» (diseno.css)                                         Pen underline  «sin moverte», el menú y los enlaces (diseno.css)
//  Cursor ring     solo con mouse
function manos() {
  const GRUPOS = "#tamanos, #r-tamanos, .r-tam2, #r-distritos, #r-dias, #r-horas";
  cargado.then(() => import("./movimiento.js?v=" + VM)).then(M => {
    MOV = window.ACMOV = M;   // la reserva usa ACMOV.agua mientras separa la hora
    const mouse = matchMedia("(hover: hover) and (pointer: fine)").matches, raiz = document.documentElement;

    // las listas se vuelven a pintar al elegir: antes del toque se mira dónde está lo elegido y después, adónde fue
    document.addEventListener("click", e => {
      const b = e.target.closest(".chip, .dia, .hora"), g = b && b.closest(GRUPOS); if (!g || b.disabled) return;
      const v = $(".si", g), de = v && v.getBoundingClientRect(), sel = g.id ? "#" + g.id : ".r-tam2";
      requestAnimationFrame(() => { const n = $(sel + " .si"); if (!n) return;
        if (de && n !== v) M.saltar(n, de, { alto: sel === "#r-dias" ? 0 : 12, tinta: n.matches(".hora") ? "" : "#0E0F0C" });
        else if (!de && n.animate && !M.quieto()) n.animate([{ transform: "scale(.4)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 260, easing: "cubic-bezier(.2,1.4,.4,1)", pseudoElement: "::before" }); });
    }, true);

    // el botón de la barra cambia mientras la reserva lo tapa: se guarda la palabra vieja y rueda al cerrarla, cuando se ve
    let vieja = ""; const hoja = $("#reserva");
    document.addEventListener("ac:texto", e => { const { el, antes, ahora } = e.detail; if (el.id === "barra-t" && raiz.classList.contains("con-hoja")) { vieja = vieja || antes; return; } if (el.id !== "r-sig-t" || ahora !== "Separando tu hora…") M.rodar(el, antes, ahora); });
    if (hoja) hoja.addEventListener("close", () => { const b = $("#barra-t"), a = vieja; vieja = ""; if (a && b && b.dataset.dice && a !== b.dataset.dice) M.rodar(b, a, b.dataset.dice, { espera: 520 }); });
    if (mouse) $$(".btn.prim[data-reserva]").forEach(b => {
      let s = $(".mi-rodante", b); if (!s) { s = document.createElement("span"); s.className = "mi-rodante"; s.append(...b.childNodes); b.append(s); } s.dataset.dice = s.dataset.dice || s.textContent;
      b.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") M.rodar(s, s.dataset.dice, s.dataset.dice); });
    });

    // los botones con borde se preparan la primera vez que alguien se acerca (algunos nacen después, como «Agregar a mi calendario»)
    const borde = e => { const b = e.target.closest && e.target.closest(".btn.borde"); if (b) M.cuadros(b); };
    document.addEventListener("pointerover", borde, { capture: true, passive: true }); document.addEventListener("pointerdown", borde, { capture: true, passive: true });

    M.inclinar($("#mini-tj"), { max: 9, alza: 6 });
    if (mouse) { $$(".reel").forEach(r => M.inclinar(r, { max: 6, alza: 4 })); M.anillo({ donde: [["#ad-marco", "Arrastra"]] }); }

    // una sola vez, cuando el recomendado ya se ve completo: una línea lo recorre
    let ya = false; const mira = () => { const f = !ya && $("#lista-paquetes .destacada:not(.espera-p)"); if (f) ver(f, () => { if (ya || !f.isConnected) return; ya = true; setTimeout(() => M.trazar(f, { color: "#0A0A0A", grosor: 3, ms: 1500, vuelta: true }), 750); }, .8); };
    mira(); document.addEventListener("ac:datos", () => requestAnimationFrame(mira));

    // al volver de WhatsApp, el botón dice que ya se abrió (no que se envió: eso solo lo sabe la persona)
    document.addEventListener("ac:reservado", () => { const a = $("#r-avisar"), s = a && $(".mi-rodante", a); if (!s) return;
      a.addEventListener("click", () => { if (a.dataset.abierto) return; a.dataset.abierto = "1"; setTimeout(() => { M.texto(s, "Abrir WhatsApp otra vez"); a.insertAdjacentHTML("afterbegin", M.VISTO); }, 900); }); });
  }).catch(() => { });
}

// ================================================================== arranque
function iniciar() {
  [portada, barra, antesDespues, cifras, proceso, regalo, titulos, entradas, hojaGestos, manos].forEach(f => { try { f(); } catch (e) { console.error("diseno:", f.name, e); } });
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar); else iniciar();
