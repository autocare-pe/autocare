// AUTOCARE · la tarjeta de regalo (tarjeta.js). La usan index.html (al tocar el regalo de la cabecera) y cliente.html.
// · Llega con espuma y se lava con el dedo (o la limpia el jalador si nadie la toca): el producto, en dos segundos.
// · Se inclina con la mano, se voltea para ver el premio y los sellos se estampan uno por uno.
// · Con 2 sellos de regalo, 34 % completó la tarjeta frente a 19 % sin regalo (Nunes y Drèze, 2006): por eso se ven caer.
// · Todo se apaga con «reducir movimiento»: la tarjeta sale limpia, con los mismos datos.

const RM = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const espera = ms => new Promise(ok => setTimeout(ok, ms));
const vibra = p => { try { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(p); } catch (e) { } };
const LIMA = "#D0FF14", NEGRO = "#0A0A0A";

// la marca, como sello de tinta (assets/marca.svg)
const MARCA = `<g transform="translate(11.4 13.2) scale(.0905)"><path fill="${NEGRO}" fill-rule="evenodd" d="M400 6L143 155L230 332L291 296L400 75Z M326 106L208 174L251 259L296 172Z"/><path fill="${NEGRO}" d="M6 6L6 75L116 297L200 345L79 106L92 110L138 136L190 107Z"/></g>`;
export const REGALO = `<g class="caja-r"><rect x="17" y="29" width="26" height="16" rx="3" fill="${LIMA}"/><rect x="14.5" y="22.5" width="31" height="8.6" rx="2.6" fill="${LIMA}"/><rect x="27.2" y="22.5" width="5.6" height="22.5" fill="${NEGRO}"/><path d="M30 22.6c-1.4-4.2-6.9-7-8.6-4.1-1.3 2.4 3.1 4.1 8.6 4.1zM30 22.6c1.4-4.2 6.9-7 8.6-4.1 1.3 2.4-3.1 4.1-8.6 4.1z" fill="none" stroke="${LIMA}" stroke-width="2.4" stroke-linejoin="round"/></g>`;

/** El premio en opciones: «Tu regalo a elegir: un Express gratis o 40% de descuento en el Exposición» → 2 textos */
export function opcionesPremio(premio) {
  return String(premio || "Un servicio gratis").replace(/^\s*tu regalo( a elegir)?\s*:\s*/i, "").replace(/en el exposici[oó]n(?!\s+autocare)/i, "en la Exposición AUTOCARE")
    .replace(/\.\s*$/, "").split(/\s+o\s+/i).map(x => x.trim()).filter(Boolean);
}
const mayus = t => t.charAt(0).toUpperCase() + t.slice(1);

/** HTML de la tarjeta. «actuales» sellos de «cada»; si después se anima, los sellos entran solos. */
export function tarjetaHtml({ nombre = "", actuales = 0, cada = 8, premio = "", disponibles = 0 } = {}) {
  cada = Math.max(2, Math.min(12, Number(cada) || 8)); actuales = Math.max(0, Math.min(cada, Number(actuales) || 0));
  const op = opcionesPremio(premio), giros = [-9, 7, -5, 11, -12, 6, -7, 9, -4, 8, -10, 5];
  const sellos = Array.from({ length: cada }, (_, i) => {
    const meta = i === cada - 1;
    return `<li class="tj-s${i < actuales ? " si" : ""}${meta ? " meta" : ""}" style="--g:${giros[i % 12]}deg"><svg viewBox="0 0 60 60" aria-hidden="true"><circle class="aro" cx="30" cy="30" r="27"/>${meta && i >= actuales ? REGALO : ""}<g class="tinta"><circle cx="30" cy="30" r="28.4" fill="${LIMA}"/><circle cx="30" cy="30" r="25" fill="none" stroke="${NEGRO}" stroke-width="1.1" stroke-dasharray="1.2 2.4" opacity=".55"/>${MARCA}</g></svg>${meta ? "" : `<span aria-hidden="true">${i + 1}</span>`}</li>`;
  }).join("");
  return `<div class="tj${disponibles || actuales >= cada ? " completa" : ""}" data-actuales="${actuales}" data-cada="${cada}" style="--cols:${Math.ceil(cada / 2)}">
    <div class="tj-sombra" aria-hidden="true"></div>
    <div class="tj-caja"><div class="tj-mueve"><div class="tj-giro">
      <div class="tj-cara tj-frente"><span class="tj-escama" aria-hidden="true"></span><span class="tj-luz" aria-hidden="true"></span>
        <div class="tj-cab"><img src="assets/logo-chico-claro.svg" alt="AUTOCARE" width="105" height="26"><span class="tj-num" aria-hidden="true"><b>${actuales}</b>/${cada}</span></div>
        <ol class="tj-sellos" aria-label="${actuales} de ${cada} sellos">${sellos}</ol>
        <div class="tj-pie" aria-hidden="true"><span>${esc(nombre || "Tu tarjeta de sellos")}</span><span>Arequipa</span></div>
        <span class="tj-barrido" aria-hidden="true"></span></div>
      <div class="tj-cara tj-dorso" aria-hidden="true"><span class="tj-d-t">Al completar ${cada} sellos, ${op.length > 1 ? "eliges tu regalo" : "tu regalo"}:</span><ul class="tj-d-l">${op.map(t => `<li>${esc(op.length > 1 ? t : mayus(t))}</li>`).join("")}</ul><span class="tj-d-n">Un sello por cada servicio.</span></div>
    </div></div></div></div>`;
}

// ------------------------------------------------------------------ materiales: escama metálica y espuma, dibujadas una sola vez
let ESCAMA = "";
function escama() {   // puntitos sueltos, como la pintura metalizada: se ven solo donde cae la luz
  if (ESCAMA) return ESCAMA;
  try {
    const c = document.createElement("canvas"), n = 300; c.width = c.height = n; const x = c.getContext("2d");
    for (let i = 0; i < 2600; i++) { const a = Math.pow(Math.random(), 3) * .95; x.fillStyle = Math.random() < .3 ? `rgba(222,255,110,${a})` : `rgba(255,255,255,${a})`; const s = Math.random() < .08 ? 2 : 1; x.fillRect(Math.random() * n | 0, Math.random() * n | 0, s, s); }
    ESCAMA = `url(${c.toDataURL()})`;
  } catch (e) { ESCAMA = "none"; }
  return ESCAMA;
}
// La espuma se dibuja una sola vez, por partes y en ratos libres: al tocar el regalo ya está lista (en un celular lento toma 0,4 s)
let ESPUMA = null, obra = null;
export function prepararEspuma() {
  if (ESPUMA || obra || RM()) return;
  const cv = document.createElement("canvas"); obra = { cv, pasos: dibujarEspuma(cv, 426, 296) };
  const libre = window.requestIdleCallback || (f => setTimeout(f, 40));
  const sigue = () => { if (!obra) return; if (obra.pasos.next().done) { ESPUMA = obra.cv; obra = null; } else libre(sigue); };
  libre(() => { escama(); libre(sigue); });
}
function espumaLista() { if (!ESPUMA) { if (!obra) { const cv = document.createElement("canvas"); obra = { cv, pasos: dibujarEspuma(cv, 426, 296) }; } while (!obra.pasos.next().done); ESPUMA = obra.cv; obra = null; } return ESPUMA; }
function* dibujarEspuma(cv, w, h) {   // espuma activa: densa, con volumen, y con los hilos por donde ya bajó el agua
  const d = 2; cv.width = Math.round(w * d); cv.height = Math.round(h * d);
  const x = cv.getContext("2d"); x.scale(d, d);
  let s = 11; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, G = () => (R() + R() + R()) / 1.5 - 1;   // G: alrededor de 0, casi siempre cerca
  const mx = w * .0496, my = h * .0727, W = w - mx * 2, H = h - my * 2;   // el lienzo es un poco más grande que la tarjeta: la espuma se sale del borde
  const bola = (cx, cy, r, a = 1) => { const g = x.createRadialGradient(cx - r * .3, cy - r * .42, r * .05, cx, cy, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(.58, `rgba(250,252,252,${a})`); g.addColorStop(.86, `rgba(228,234,236,${a})`); g.addColorStop(1, "rgba(214,223,226,0)"); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 6.3); x.fill(); };
  x.fillStyle = "#F4F7F7"; x.beginPath(); if (x.roundRect) x.roundRect(mx, my, W, H, W * .056); else x.rect(mx, my, W, H); x.fill();
  const vuelta = 2 * (W + H), n = Math.round(vuelta / 9);
  for (let i = 0; i < n; i++) {   // el borde, abultado
    const t = i / n * vuelta, r = 6 + R() * 7; let cx, cy;
    if (t < W) { cx = mx + t; cy = my; } else if (t < W + H) { cx = mx + W; cy = my + t - W; } else if (t < 2 * W + H) { cx = mx + W - (t - W - H); cy = my + H; } else { cx = mx; cy = my + H - (t - 2 * W - H); }
    bola(cx + G() * 3, cy + G() * 3, r);
  }
  yield;
  for (let i = 0; i < 260; i++) { bola(mx + R() * W, my + R() * H, 5 + R() * R() * 22, .9); if (i % 90 === 89) yield; }
  yield;
  const hueco = (cx, cy, r, a) => { x.globalAlpha = a; x.beginPath(); x.arc(cx, cy, r, 0, 6.3); x.fill(); };
  x.globalCompositeOperation = "destination-out"; x.fillStyle = "#000";
  for (let i = 0; i < 8; i++) {   // los hilos: muchos agujeritos seguidos, como un encaje
    let cx = mx + W * (.09 + (i + R() * .7) / 8 * .86); const y0 = my + H * (.1 + R() * .3), l = H * (.3 + R() * .38), an = 3.5 + R() * 6.5;
    for (let y = 0; y < l; y += 1.5) { const u = y / l, f = Math.sin(Math.PI * Math.min(1, u * 1.15 + .06)); cx += G() * .7; hueco(cx + G() * an * f, y0 + y, (.6 + R() * R() * 4.6) * f, .55 + R() * .45); if (R() < .16) hueco(cx + G() * an * 2.6, y0 + y, .5 + R() * 1.7, .8); }
  }
  for (let i = 0; i < 90; i++) hueco(mx + R() * W, my + R() * H, .5 + R() * 1.5, .5);
  x.globalCompositeOperation = "source-over"; x.globalAlpha = 1;
  for (let i = 0; i < 900; i++) {   // burbujas finas, con su brillo
    if (i % 300 === 0) yield;
    const cx = mx + R() * W, cy = my + R() * H, r = .7 + Math.pow(R(), 3) * 6; x.lineWidth = .6; x.strokeStyle = `rgba(96,112,120,${.1 + R() * .2})`; x.fillStyle = `rgba(255,255,255,${.25 + R() * .3})`; x.beginPath(); x.arc(cx, cy, r, 0, 6.3); x.fill(); x.stroke();
    if (r > 1.8) { x.fillStyle = "rgba(255,255,255,.95)"; x.beginPath(); x.arc(cx - r * .36, cy - r * .38, r * .24, 0, 6.3); x.fill(); }
  }
}
/** Un copo de espuma que se desprende al frotar */
function copo(cont, px, py) {
  if (!cont.animate) return;
  const g = document.createElement("span"), t = 5 + Math.random() * 11, dx = (Math.random() - .5) * 70; g.className = "tj-gota";
  g.style.cssText = `width:${t}px;height:${t}px;border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff 40%,#E3EAEC 100%)`; cont.appendChild(g);
  g.animate([{ transform: `translate(${px}px,${py}px) scale(.5)`, opacity: 1 }, { transform: `translate(${px + dx * .5}px,${py - 14 - Math.random() * 18}px) scale(1)`, opacity: 1, offset: .25, easing: "cubic-bezier(.4,0,1,.7)" }, { transform: `translate(${px + dx}px,${py + 130 + Math.random() * 90}px) scale(.55)`, opacity: 0 }], { duration: 700 + Math.random() * 350 }).onfinish = () => g.remove();
}

/** Salpicadura: gotas lima, blancas y negras que saltan y caen */
export function salpicar(cont, px, py, n = 20, fuerza = 1) {
  if (RM() || !cont.animate) return;
  for (let i = 0; i < n; i++) {
    const g = document.createElement("span"), a = -Math.PI / 2 + (Math.random() - .5) * 2.6, v = (70 + Math.random() * 130) * fuerza, t = 5 + Math.random() * 8, est = Math.random() < .28;
    g.className = "tj-gota";
    g.style.cssText = est ? `width:${t * 1.7}px;height:${t * 1.7}px;background:#fff;clip-path:polygon(50% 0,60% 40%,100% 50%,60% 60%,50% 100%,40% 60%,0 50%,40% 40%)` : `width:${t}px;height:${t}px;border-radius:0 50% 50% 50%;background:${Math.random() < .68 ? LIMA : "#fff"}`;
    cont.appendChild(g);
    const dx = Math.cos(a) * v, dy = Math.sin(a) * v, giro = (Math.random() - .5) * 520;
    g.animate([{ transform: `translate(${px}px,${py}px) rotate(45deg) scale(.4)`, opacity: 1 }, { transform: `translate(${px + dx * .72}px,${py + dy}px) rotate(${45 + giro * .5}deg) scale(1)`, opacity: 1, offset: .42, easing: "cubic-bezier(.4,0,.9,.6)" }, { transform: `translate(${px + dx * 1.15}px,${py + dy * .2 + 130 * fuerza}px) rotate(${45 + giro}deg) scale(.7)`, opacity: 0 }],
      { duration: 780 + Math.random() * 520, easing: "cubic-bezier(.1,.8,.4,1)" }).onfinish = () => g.remove();
  }
}

/** Le da vida a una tarjeta ya puesta en la página.
 *  espuma: llega sucia y se lava · animar: los sellos se estampan · desde: los que ya estaban (caen solo los nuevos)
 *  alLimpiar: se llama cuando queda limpia */
export function vivirTarjeta(raiz, { espuma = false, animar = true, desde = 0, alLimpiar = null, auto = 2900 } = {}) {
  const el = raiz && (raiz.classList.contains("tj") ? raiz : raiz.querySelector(".tj")); if (!el || el.dataset.viva) return null;
  el.dataset.viva = "1";
  const caja = el.querySelector(".tj-caja"), giro = el.querySelector(".tj-giro"), num = el.querySelector(".tj-num b"), casillas = [...el.querySelectorAll(".tj-s")];
  const total = Number(el.dataset.actuales) || 0, quieto = RM();
  el.style.setProperty("--escama", escama());
  const poner = (rx, ry, mx, my) => { el.style.setProperty("--rx", rx.toFixed(2)); el.style.setProperty("--ry", ry.toFixed(2)); el.style.setProperty("--mx", mx.toFixed(1) + "%"); el.style.setProperty("--my", my.toFixed(1) + "%"); };
  const reposo = () => { el.classList.remove("toca"); poner(0, 0, 72, 0); };

  // ---------------------------------------------------------------- sellos
  async function estampar() {
    if (quieto || !animar) { casillas.forEach((c, i) => c.classList.toggle("si", i < total)); if (num) num.textContent = total; return; }
    for (let i = Math.min(desde, total); i < total; i++) {
      const c = casillas[i]; c.classList.add("si", "golpe");
      if (desde) { const a = c.getBoundingClientRect(), b = el.getBoundingClientRect(); setTimeout(() => salpicar(el, a.left - b.left + a.width / 2, a.top - b.top + a.height / 2, 16, .8), 180); }
      setTimeout(() => { el.classList.remove("retumba"); void el.offsetWidth; el.classList.add("retumba"); if (num) { num.textContent = i + 1; num.classList.remove("sube"); void num.offsetWidth; num.classList.add("sube"); } vibra(9); }, 170);
      await espera(total > 4 ? 170 : 300);
    }
    if (el.classList.contains("completa")) { await espera(320); const m = casillas[casillas.length - 1], a = m.getBoundingClientRect(), b = el.getBoundingClientRect(); salpicar(el, a.left - b.left + a.width / 2, a.top - b.top + a.height / 2, 30, 1.25); vibra([20, 40, 60]); }
  }
  const brillar = () => { if (quieto) return; el.classList.remove("brilla"); void el.offsetWidth; el.classList.add("brilla"); };

  // ---------------------------------------------------------------- espuma
  let sucia = false, cv = null, cx = null, celdas = null, limpias = 0, ultimo = null, reloj = 0, mano = null, tramo = 0;
  const COL = 18, FIL = 12;
  function ensuciar() {
    cv = document.createElement("canvas"); cv.className = "tj-espuma"; cv.setAttribute("aria-hidden", "true"); giro.appendChild(cv);
    const d = Math.min(2, devicePixelRatio || 1), w = caja.clientWidth * 1.11, h = caja.clientHeight * 1.17; cv.width = Math.round(w * d); cv.height = Math.round(h * d);
    cx = cv.getContext("2d"); cx.scale(d, d); cx.drawImage(espumaLista(), 0, 0, w, h); celdas = new Uint8Array(COL * FIL); sucia = true; el.classList.add("sucia");
  }
  function pista() {   // una mano que muestra qué hacer; si nadie toca, el jalador la limpia solo
    if (!sucia) return;
    mano = document.createElement("span"); mano.className = "tj-mano"; mano.setAttribute("aria-hidden", "true");
    mano.innerHTML = `<svg viewBox="0 0 72 60"><rect x="6" y="12" width="60" height="38" rx="13" fill="${LIMA}" stroke="${NEGRO}" stroke-width="3"/><path d="M8.5 35c14 6 41 6 55 0v3c0 6-5 10.5-11 10.5h-33c-6 0-11-4.500-11-10.500z" fill="#9FC400"/><g fill="#7D9A00"><circle cx="20" cy="24" r="3.400"/><circle cx="33" cy="20" r="2"/><circle cx="43" cy="27" r="3.800"/><circle cx="55" cy="21" r="2.200"/><circle cx="29" cy="31" r="2.200"/><circle cx="54" cy="32" r="1.700"/></g><g fill="#fff" stroke="${NEGRO}" stroke-width="1.600"><circle cx="62" cy="10" r="6"/><circle cx="52" cy="5.500" r="3.400"/><circle cx="7" cy="48" r="5"/></g></svg>`;
    caja.appendChild(mano); reloj = setTimeout(jalar, auto);
  }
  function frotar(e) {
    if (!sucia || !cx) return;
    clearTimeout(reloj); if (mano) { mano.remove(); mano = null; }
    const r = cv.getBoundingClientRect(), d = cv.width / r.width, px = (e.clientX - r.left), py = (e.clientY - r.top), g = Math.max(46, r.width * .17), k = cv.width / (cx.getTransform().a * r.width);
    cx.save(); cx.globalCompositeOperation = "destination-out"; cx.lineCap = "round"; cx.lineJoin = "round"; cx.strokeStyle = "#000";
    const a = ultimo || { x: px - .1, y: py };
    cx.lineWidth = g * k; cx.beginPath(); cx.moveTo(a.x * k, a.y * k); cx.lineTo(px * k, py * k); cx.stroke();
    const pasos = Math.max(1, Math.ceil(Math.hypot(px - a.x, py - a.y) / 14)), rad = g / 2; cx.fillStyle = "#000";
    for (let i = 0; i < pasos * 7; i++) {   // el borde queda irregular, como espuma apartada con la mano
      const u = Math.random(), an = Math.random() * 6.3, r = 2 + Math.random() * Math.random() * 8, l = rad + (Math.random() - .35) * 5;
      cx.globalAlpha = .55 + Math.random() * .45; cx.beginPath(); cx.arc((a.x + (px - a.x) * u + Math.cos(an) * l) * k, (a.y + (py - a.y) * u + Math.sin(an) * l) * k, r * k, 0, 6.3); cx.fill();
    }
    cx.restore();
    for (let i = 0; i <= pasos; i++) { const x = a.x + (px - a.x) * i / pasos, y = a.y + (py - a.y) * i / pasos;
      for (let f = 0; f < FIL; f++) for (let c = 0; c < COL; c++) { const n = f * COL + c; if (celdas[n]) continue; if (Math.hypot((c + .5) / COL * r.width - x, (f + .5) / FIL * r.height - y) < rad) { celdas[n] = 1; limpias++; } } }
    ultimo = { x: px, y: py }; tramo += Math.hypot(px - a.x, py - a.y);
    if (tramo > 24) { tramo = 0; const b = el.getBoundingClientRect(); copo(el, e.clientX - b.left, e.clientY - b.top); }
    if (limpias / (COL * FIL) > .52) jalar();
    else reloj = setTimeout(jalar, 1150);
  }
  let jalando = false;
  function jalar() {   // el jalador (la herramienta con que se seca el vidrio) pasa una vez y deja todo limpio
    if (!sucia || jalando) return; jalando = true; clearTimeout(reloj); if (mano) { mano.remove(); mano = null; }
    const j = document.createElement("span"); j.className = "tj-jalador"; j.setAttribute("aria-hidden", "true"); giro.appendChild(j); j.style.opacity = "1";
    const t0 = performance.now(), D = 620, W = cv.width, H = cv.height, ancho = caja.clientWidth; vibra(14);
    const paso = t => {
      const u = Math.min(1, (t - t0) / D), e = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2, x = -.06 + 1.12 * e;
      j.style.transform = `translate(${(x * ancho * 1.11 - ancho * .055).toFixed(1)}px,0) translateZ(2px) rotate(${(Math.sin(u * Math.PI) * -2.5).toFixed(2)}deg)`;
      cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, Math.max(0, x * W), H); cx.restore();
      if (u < 1 && el.isConnected) requestAnimationFrame(paso); else { j.animate && j.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "forwards" }); setTimeout(() => j.remove(), 170); quedoLimpia(); }
    };
    requestAnimationFrame(paso);
  }
  function quedoLimpia() { sucia = false; ultimo = null; if (cv) cv.remove(); cv = cx = null; el.classList.remove("sucia"); brillar(); setTimeout(estampar, 260); if (alLimpiar) alLimpiar(); flotar(); }

  // ---------------------------------------------------------------- inclinar, voltear
  let id = null, x0 = 0, y0 = 0, movio = false, flota = 0;
  const inclinar = e => { const r = caja.getBoundingClientRect(), px = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), py = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)); el.classList.add("toca"); poner((.5 - py) * 17, (px - .5) * 24, px * 100, py * 100); };
  const voltear = () => { cancelAnimationFrame(flota); el.classList.toggle("vuelta"); el.querySelector(".tj-dorso").setAttribute("aria-hidden", String(!el.classList.contains("vuelta"))); vibra(8); };
  caja.addEventListener("pointerdown", e => { if (e.button) return; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; movio = false; cancelAnimationFrame(flota); try { caja.setPointerCapture(id); } catch (x) { } if (sucia) { ultimo = null; frotar(e); } });
  caja.addEventListener("pointermove", e => {
    if (id != null && Math.hypot(e.clientX - x0, e.clientY - y0) > 9) movio = true;
    if (sucia) { if (id != null || e.pointerType === "mouse") frotar(e); return; }
    if (!quieto && (id != null || e.pointerType === "mouse")) { cancelAnimationFrame(flota); inclinar(e); }
  });
  const soltar = e => { const era = id != null; id = null; if (sucia) { ultimo = null; return; } if (era && e.type === "pointerup" && !movio) voltear(); if (e.pointerType !== "mouse" || e.type === "pointercancel") reposo(); };
  caja.addEventListener("pointerup", soltar); caja.addEventListener("pointercancel", soltar);
  caja.addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && !sucia) reposo(); if (e.pointerType === "mouse") ultimo = null; });
  function flotar() {   // un vaivén corto que enseña que se mueve (menos de 5 s: WCAG 2.2.2)
    if (quieto) return; cancelAnimationFrame(flota); const t0 = performance.now(); el.classList.add("toca");
    const paso = t => { const s = (t - t0) / 1000, f = Math.sin(Math.min(1, s / 4.4) * Math.PI); poner(Math.sin(s * 1.7) * 5 * f, Math.sin(s * 1.25) * 11 * f, 50 + Math.sin(s * 1.25) * 42 * f + 22 * (1 - f), 10 * f); if (s < 4.4 && el.isConnected) flota = requestAnimationFrame(paso); else reposo(); };
    flota = requestAnimationFrame(paso);
  }
  // en Android la tarjeta sigue la inclinación del celular; el iPhone pediría permiso, así que ahí responde solo al dedo
  if (!quieto && window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission !== "function" && matchMedia("(pointer: coarse)").matches) {
    let b0 = null; const lim = (v, m) => Math.max(-m, Math.min(m, v));
    const mira = e => { if (!el.isConnected) { removeEventListener("deviceorientation", mira); return; } if (id != null || sucia || e.gamma == null || document.hidden) return; if (b0 == null) b0 = e.beta; b0 += (e.beta - b0) * .01; const ry = lim(e.gamma * .55, 15), rx = lim((b0 - e.beta) * .45, 11); cancelAnimationFrame(flota); el.classList.add("toca"); poner(rx, ry, 50 + ry * 3.2, 30 - rx * 3); };
    addEventListener("deviceorientation", mira, { passive: true });
  }

  // ---------------------------------------------------------------- arranque
  if (!quieto && animar) { casillas.forEach((c, i) => c.classList.toggle("si", i < desde)); if (num) num.textContent = Math.min(desde, total); }
  if (espuma && !quieto) ensuciar();
  return {
    el, voltear, brillar, estampar, flotar, jalar, pista, salpicar: (n, f) => salpicar(el, el.clientWidth / 2, el.clientHeight / 2, n, f),
    empezar() { if (sucia) pista(); else { brillar(); estampar(); flotar(); } }
  };
}

// ------------------------------------------------------------------ la escena: se abre desde el regalo de la cabecera
let escena = null;
/** origen: el ícono tocado · datos: { cada, regalo, premio } · alReservar(): abre la reserva · regalar: enlace de WhatsApp */
export function abrirRegalo({ origen, datos = {}, alReservar, regalar = "", tarjeta = "cliente.html?src=web" }) {
  if (escena) return escena;
  const cada = Number(datos.cada) || 8, regalo = Number(datos.regalo) || 2, op = opcionesPremio(datos.premio), rm = RM();
  const d = document.createElement("dialog"); d.className = "rg"; d.id = "regalo"; d.setAttribute("aria-labelledby", "rg-t");
  d.innerHTML = `<button type="button" class="rg-x" aria-label="Cerrar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    <div class="rg-escena">${tarjetaHtml({ actuales: regalo, cada, premio: datos.premio })}<p class="rg-pista" aria-hidden="true">${rm ? "" : "Lávala con el dedo"}</p></div>
    <div class="rg-txt"><h2 id="rg-t" tabindex="-1" style="--i:0">Tu primer lavado trae ${regalo} sellos de regalo</h2>
      <p style="--i:1">Después, cada lavado suma uno. Al llegar a ${cada}, ${op.length > 1 ? "eliges" : "tu regalo es"} ${op.map(t => `<b>${esc(t)}</b>`).join(" o ")}.</p>
      <button type="button" class="btn prim grande bloque" style="--i:2">Quiero mi auto impecable</button>
      <div class="rg-mas" style="--i:3"><a href="${esc(tarjeta)}">Ya tengo mi tarjeta</a>${regalar ? `<a href="${esc(regalar)}" target="_blank" rel="noopener">Regalar un lavado</a>` : ""}</div></div>`;
  document.body.appendChild(d);
  const c = origen ? origen.getBoundingClientRect() : { left: innerWidth - 60, top: 20, width: 40, height: 40 }, ox = c.left + c.width / 2, oy = c.top + c.height / 2;
  d.style.setProperty("--ox", ox + "px"); d.style.setProperty("--oy", oy + "px");
  const raiz = document.documentElement, pista = d.querySelector(".rg-pista"), tj = d.querySelector(".tj");
  let apilado = false, cerrando = null;
  try { d.showModal(); } catch (e) { d.setAttribute("open", ""); }
  raiz.classList.add("con-hoja"); d.classList.add("abre");
  try { history.pushState({ regalo: 1 }, ""); apilado = true; } catch (e) { }
  const viva = vivirTarjeta(tj, { espuma: true, alLimpiar: () => { pista.textContent = "Tócala y mira tu regalo"; } });
  if (!rm && tj.animate) {   // sale de la caja: chica y girando, y cae en su sitio
    const r = tj.getBoundingClientRect(), dx = ox - (r.left + r.width / 2), dy = oy - (r.top + r.height / 2);
    tj.animate([{ transform: `translate(${dx}px,${dy}px) scale(.06) rotate(-34deg)`, opacity: .2 }, { transform: `translate(${dx * .3}px,${dy * .12 - 46}px) scale(.82) rotate(11deg)`, opacity: 1, offset: .5 }, { transform: "translate(0,0) scale(1.035) rotate(-1.6deg)", offset: .8 }, { transform: "none" }], { duration: 820, delay: 90, fill: "backwards", easing: "cubic-bezier(.25,.75,.3,1)" });
    setTimeout(() => viva.empezar(), 930);
  } else viva.empezar();
  setTimeout(() => d.querySelector("#rg-t").focus({ preventScroll: true }), 60);

  const quitar = () => { if (d.open) d.close(); d.remove(); raiz.classList.remove("con-hoja"); removeEventListener("popstate", vuelve); escena = null; if (origen) { origen.classList.remove("abre"); origen.focus({ preventScroll: true }); } };
  function cerrar() {
    if (cerrando) return cerrando;
    cerrando = new Promise(ok => { if (rm) { quitar(); ok(); return; } d.classList.remove("abre"); d.classList.add("cierra"); setTimeout(() => { quitar(); ok(); }, 290); });
    return cerrando;
  }
  function vuelve() { apilado = false; cerrar(); }   // el botón «atrás» del celular la cierra
  addEventListener("popstate", vuelve);
  const salir = async () => { if (apilado) { const listo = new Promise(ok => addEventListener("popstate", ok, { once: true })); history.back(); await Promise.race([listo, espera(400)]); } await cerrar(); };
  d.querySelector(".rg-x").onclick = salir;
  d.addEventListener("cancel", e => { e.preventDefault(); salir(); });
  d.querySelector(".btn.prim").onclick = async () => { await salir(); if (alReservar) alReservar(); };
  escena = { cerrar: salir, el: d };
  return escena;
}
