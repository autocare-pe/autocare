// AUTOCARE · web pública · diseño v7 · lo que se mueve (diseno.js)
// Se carga después del código de la reserva y no lo toca. Si este archivo falla, la web y la reserva funcionan igual.
// · Un solo momento automático: la historia de la portada (antes, lavado, después). Lo demás responde a lo que hace la persona
//   (Val Head, Designing Interface Animation).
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

// ================================================================== 2 · ANTES Y DESPUÉS: un botón y la foto cambia
function antesDespues() {
  const marco = $("#ad-marco"), minis = $("#ad-minis"); if (!marco || !minis) return;
  const et = $("#ad-et"), tog = $$(".ad-tog button", marco);
  let tocado = false, txt = { antes: "Antes", despues: "Después" };
  const fijar = estado => {
    marco.dataset.estado = estado;
    tog.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === estado)));
    et.textContent = txt[estado];
  };
  // cada par dice lo que muestra: el aro se fotografió con espuma, así que dice «Con espuma», no «Antes»
  const rotular = b => { txt = { antes: b.dataset.ea || "Antes", despues: b.dataset.ed || "Después" }; tog.forEach(x => { x.textContent = txt[x.dataset.v]; }); };
  const primero = $("button[aria-pressed=true]", minis); if (primero) rotular(primero);
  tog.forEach(b => b.addEventListener("click", e => { e.stopPropagation(); tocado = true; fijar(b.dataset.v); }));
  marco.addEventListener("click", e => { if (e.target.closest(".ad-tog")) return; tocado = true; fijar(marco.dataset.estado === "antes" ? "despues" : "antes"); });
  // deslizar de lado también cambia (hacia la izquierda: después)
  let x0 = null, y0 = 0;
  marco.addEventListener("pointerdown", e => { x0 = e.clientX; y0 = e.clientY; });
  marco.addEventListener("pointerup", e => { if (x0 == null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) { tocado = true; fijar(dx < 0 ? "despues" : "antes"); e.preventDefault(); } });
  const juego = (k, op = {}) => {
    const src = (lado, w, ext) => `${M}${k}-${lado}-${w}.${ext}`;
    const pon = (pic, lado) => {
      const s = $("source", pic), img = $("img", pic);
      if (op.antes) { if (s) s.remove(); img.removeAttribute("srcset"); img.src = lado === "antes" ? op.antes : op.despues; return; }
      if (s) s.srcset = `${src(lado, 720, "avif")} 720w, ${src(lado, 1080, "avif")} 1080w, ${src(lado, 1440, "avif")} 1440w`;
      img.srcset = `${src(lado, 720, "webp")} 720w, ${src(lado, 1080, "webp")} 1080w, ${src(lado, 1440, "webp")} 1440w`; img.src = src(lado, 720, "webp");
    };
    return { pon };
  };
  minis.addEventListener("click", e => {
    const b = e.target.closest("button[data-k]"); if (!b || b.getAttribute("aria-pressed") === "true") return;
    $$("button", minis).forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    const op = b.dataset.antes ? { antes: b.dataset.antes, despues: b.dataset.despues } : {};
    const precarga = op.antes ? [op.antes, op.despues] : ["antes", "despues"].map(l => `${M}${b.dataset.k}-${l}-720.webp`);
    marco.classList.add("cambia");
    Promise.all(precarga.map(s => new Promise(ok => { const i = new Image(); i.onload = i.onerror = ok; i.src = s; }))).then(() => {
      const j = juego(b.dataset.k, op);
      j.pon($(".ad-antes", marco), "antes"); j.pon($(".ad-despues", marco), "despues");
      $(".ad-antes img", marco).alt = b.dataset.xa || `${b.dataset.n}, antes del servicio`; $(".ad-despues img", marco).alt = b.dataset.xd || `${b.dataset.n}, después del servicio`;
      rotular(b);
      $("#ad-nombre").textContent = b.dataset.n; $("#ad-auto").textContent = b.dataset.a || "";
      fijar("antes"); requestAnimationFrame(() => requestAnimationFrame(() => marco.classList.remove("cambia")));
    });
  });
  // la primera vez que se ve, la foto pasa sola al «después»: así se entiende qué hace el botón
  ver(marco, () => setTimeout(() => { if (!tocado) fijar("despues"); }, 1100), .6);
  // fotos de antes y después subidas en la app (Configuración › Mi web): se suman a la fila
  const app = () => {
    const P = window.ACWEB && window.ACWEB.P; if (!P || minis.dataset.app) return;
    const gal = (P.galeria || []).filter(g => g && g.antes && g.despues).slice(0, 4); if (!gal.length) return;
    minis.dataset.app = "1";
    if (gal.length + 4 > 4) minis.classList.add("muchas");
    minis.insertAdjacentHTML("beforeend", gal.map((g, i) => {
      const n = esc(g.txt || `Trabajo ${i + 1}`);
      return `<button type="button" aria-pressed="false" data-k="app${i}" data-antes="${esc(g.antes)}" data-despues="${esc(g.despues)}" data-n="${n}" data-a=""><img src="${esc(g.despues)}" alt="" width="80" height="100" loading="lazy"><span>${n}</span></button>`;
    }).join(""));
  };
  app(); document.addEventListener("ac:datos", app);
}

// ================================================================== 3 · PRECIOS: las cifras ruedan al cambiar el tamaño
const previos = new Map();
function odometro(el, texto, previo) {
  if (!el || reduce.matches || !previo || previo === texto || previo.length !== texto.length) return;
  const nuevos = [], viejos = [];
  const html = [...texto].map((c, i) => {
    if (!/\d/.test(c)) return `<span>${c === " " ? "&nbsp;" : esc(c)}</span>`;
    nuevos.push(c); viejos.push(/\d/.test(previo[i]) ? previo[i] : c);
    return `<span class="od-c"><span class="od-t">${"0123456789".split("").map(d => `<span>${d}</span>`).join("")}</span></span>`;
  }).join("");
  el.setAttribute("aria-label", texto);
  el.innerHTML = `<span class="od" aria-hidden="true">${html}</span>`;
  const tiras = $$(".od-t", el);
  tiras.forEach((t, j) => t.style.setProperty("--n", viejos[j]));
  requestAnimationFrame(() => requestAnimationFrame(() => tiras.forEach((t, j) => t.style.setProperty("--n", nuevos[j]))));
}
function cifras() {
  ["#lista-paquetes", "#r-paquetes"].forEach(sel => {
    const caja = $(sel); if (!caja) return;
    const mirar = () => $$(".precio[data-precio]", caja).forEach(el => {
      const k = sel + el.dataset.precio, t = el.textContent.trim(), antes = previos.get(k);
      if (antes && antes !== t) odometro(el, t, antes);
      previos.set(k, t);
    });
    mirar(); new MutationObserver(mirar).observe(caja, { childList: true });
  });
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

// ================================================================== arranque
function iniciar() {
  [portada, barra, antesDespues, cifras, proceso].forEach(f => { try { f(); } catch (e) { console.error("diseno:", f.name, e); } });
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar); else iniciar();
