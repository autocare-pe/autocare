// AUTOCARE · movimiento compartido (movimiento.js). La lógica de las micro-interacciones y del agua; los dibujos están en movimiento.css.
// Lo usan la web (diseno.js), la tarjeta del cliente, el Libro de Reclamaciones y la app. Son funciones sueltas: no hacen nada hasta
// que alguien las llama y, si fallan o el navegador es viejo, el botón o la opción funcionan igual, sin animación.
// Respetan «Reducir movimiento» del celular y, en la app, lo que cada persona eligió en Mi cuenta (data-mov).

const raiz = document.documentElement, menos = matchMedia("(prefers-reduced-motion: reduce)");
export const quieto = () => { const m = raiz.dataset.mov; return m ? m === "suave" : menos.matches && !raiz.classList.contains("con-mov"); };
const sabe = typeof Element !== "undefined" && !!Element.prototype.animate;
const nada = Promise.resolve();
const listo = a => (a && a.finished ? a.finished.catch(() => { }) : nada);
export const VISTO = '<svg class="mi-visto" viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="m5 12.5 4.2 4.2L19 7"/></svg>';

// ------------------------------------------------------------------ 2 · Letter roll: el botón cambia de palabra letra por letra
// «el» es el <span class="mi-rodante"> que ya tiene el texto nuevo. Con los dos textos iguales sirve para el mouse encima.
export function rodar(el, antes, ahora, { izq = false, espera = 0 } = {}) {
  if (!el || !antes || !ahora || !sabe || quieto() || !el.offsetWidth || document.hidden) return nada;
  el.querySelectorAll(".mi-rueda").forEach(x => x.remove());
  const capa = document.createElement("span"); capa.className = "mi-rueda" + (izq ? " izq" : ""); capa.setAttribute("aria-hidden", "true");
  const pon = (texto, entra) => {
    const l = document.createElement("span"), letras = [...texto], cada = Math.min(16, 260 / letras.length); let ult = null;
    letras.forEach((c, i) => {
      const s = document.createElement("i"); s.textContent = c; l.append(s);
      ult = s.animate(entra ? [{ transform: "translateY(115%)" }, { transform: "none" }] : [{ transform: "none" }, { transform: "translateY(-115%)" }], { duration: 300, delay: espera + i * cada, easing: "cubic-bezier(.3,.8,.25,1)", fill: "both" });
    });
    capa.append(l); return ult;
  };
  const a = pon(antes, false), b = pon(ahora, true);
  el.append(capa); el.classList.add("rueda");
  return Promise.all([listo(a), listo(b)]).then(() => { if (capa.isConnected) { capa.remove(); el.classList.remove("rueda"); } });
}
/** Cambia el texto de un botón una sola vez, y lo rueda si de verdad cambió */
export function texto(el, nuevo, op) {
  const antes = el.dataset.dice || el.textContent; if (antes === nuevo) return;
  el.dataset.dice = nuevo; el.classList.remove("rueda"); el.textContent = nuevo; rodar(el, antes, nuevo, op);
}

// ------------------------------------------------------------------ 3 · Square fill: el botón con borde se llena desde donde lo tocas
export function cuadros(el) {
  if (!el || el.dataset.cuadros) return; el.dataset.cuadros = "1";
  let capa = null, reloj = 0;
  const llena = e => {
    if (quieto()) return; clearTimeout(reloj);
    const r = el.getBoundingClientRect(), c = Math.max(6, Math.round(r.width / 17)), lado = r.width / c, f = Math.ceil(r.height / lado);
    if (!capa || !capa.isConnected || capa.childElementCount !== c * f) {
      if (capa) capa.remove(); capa = document.createElement("span"); capa.className = "mi-cuadros"; capa.setAttribute("aria-hidden", "true"); capa.style.setProperty("--c", c);
      for (let i = 0; i < c * f; i++) capa.append(document.createElement("i")); el.append(capa);
    }
    const x = (e.clientX - r.left) / lado, y = (e.clientY - r.top) / lado, lejos = Math.hypot(Math.max(x, c - x), f) || 1;
    [...capa.children].forEach((q, i) => q.style.setProperty("--d", Math.round(Math.hypot(i % c + .5 - x, Math.floor(i / c) + .5 - y) / lejos * 210) + "ms"));
    void capa.offsetWidth; el.classList.add("llena");
  };
  const vacia = ms => { clearTimeout(reloj); reloj = setTimeout(() => el.classList.remove("llena"), ms); };
  el.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") llena(e); });
  el.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") vacia(0); });
  el.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") llena(e); });
  ["pointerup", "pointercancel"].forEach(k => el.addEventListener(k, e => { if (e.pointerType !== "mouse") vacia(k === "pointerup" ? 420 : 0); }));
}

// ------------------------------------------------------------------ 7 · To Sent: el avión sale por la esquina y vuelve a entrar, listo para el siguiente mensaje
export function despega(ico) {
  if (!ico || !sabe || quieto()) return;
  ico.animate([{ transform: "none", opacity: 1, easing: "cubic-bezier(.5,0,.8,.4)" }, { transform: "translate(17px,-17px) scale(.7)", opacity: 0, offset: .42, easing: "step-end" }, { transform: "translate(-14px,14px) scale(.7)", opacity: 0, offset: .5, easing: "cubic-bezier(.2,.8,.3,1)" }, { transform: "none", opacity: 1 }], { duration: 640 });
}

// ------------------------------------------------------------------ 4 · Tracing line: una línea recorre el borde
// vuelta: da una vuelta y se va (señala algo). Sin vuelta: dibuja el borde completo (algo quedó elegido).
export function trazar(el, { color = "currentColor", grosor = 2, ms = 900, vuelta = false } = {}) {
  if (!el || !sabe || quieto() || !el.offsetWidth) return nada;
  el.querySelectorAll(":scope > .mi-traza").forEach(x => x.remove());
  const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"), q = document.createElementNS(NS, "rect"), e = getComputedStyle(el);
  const w = el.offsetWidth, h = el.offsetHeight, b = parseFloat(e.borderTopWidth) || 0, r = Math.max(0, (parseFloat(e.borderTopLeftRadius) || 0) - grosor / 2);
  s.setAttribute("class", "mi-traza"); s.setAttribute("aria-hidden", "true"); s.style.left = s.style.top = -b + "px"; s.style.width = w + "px"; s.style.height = h + "px";
  for (const [k, v] of Object.entries({ x: grosor / 2, y: grosor / 2, width: w - grosor, height: h - grosor, rx: r, pathLength: 1, stroke: color, "stroke-width": grosor, "stroke-linecap": "round" })) q.setAttribute(k, v);
  q.style.strokeDasharray = vuelta ? ".26 .74" : "1 1"; s.append(q); el.append(s);
  const a = q.animate(vuelta ? [{ strokeDashoffset: .26, opacity: 0 }, { opacity: 1, offset: .12 }, { opacity: 1, offset: .82 }, { strokeDashoffset: -.98, opacity: 0 }] : [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
    { duration: ms, easing: vuelta ? "cubic-bezier(.45,.05,.3,1)" : "cubic-bezier(.4,.1,.2,1)", fill: "both" });
  return listo(a).then(() => s.remove());
}

// ------------------------------------------------------------------ 5 · Lift and tilt: se levanta y se inclina hacia la mano
export function inclinar(el, { max = 8, alza = 5 } = {}) {
  if (!el || el.dataset.incl) return; el.dataset.incl = "1"; el.classList.add("mi-incl");
  let id = null;
  const va = e => {
    const r = el.getBoundingClientRect(), x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    el.style.setProperty("--ry", ((x - .5) * 2 * max).toFixed(2)); el.style.setProperty("--rx", ((.5 - y) * 2 * max * .8).toFixed(2)); el.style.setProperty("--alza", -alza + "px");
    el.style.setProperty("--gx", (x * 100).toFixed(1) + "%"); el.style.setProperty("--gy", (y * 100).toFixed(1) + "%"); el.classList.add("toca");
  };
  const deja = () => { id = null; el.classList.remove("toca"); ["--rx", "--ry", "--alza"].forEach(k => el.style.removeProperty(k)); };
  el.addEventListener("pointermove", e => { if (!quieto() && (e.pointerType === "mouse" || e.pointerId === id)) va(e); });
  el.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse" && !quieto()) { id = e.pointerId; va(e); } });
  ["pointerleave", "pointercancel", "pointerup"].forEach(k => el.addEventListener(k, e => { if (k !== "pointerup" || e.pointerType !== "mouse") deja(); }));
}

// ------------------------------------------------------------------ 8 · Selection hop: la elección salta de una opción a otra
// «nueva» lleva su color en ::before. «de» es dónde estaba la anterior (getBoundingClientRect de antes de tocar).
export function saltar(nueva, de, { alto = 12, tinta = "" } = {}) {
  if (!nueva || !de || !de.width || !sabe || quieto()) return nada;
  const a = nueva.getBoundingClientRect(); if (!a.width) return nada;
  const x = de.left - a.left, y = de.top - a.top, d = Math.hypot(x, y); if (d < 2 || d > 1000) return nada;
  const sx = de.width / a.width, sy = de.height / a.height, sube = Math.min(alto, d * .2), ms = Math.min(430, 270 + d * .35), curva = "cubic-bezier(.35,.1,.25,1)";
  let anima; nueva.classList.add("mi-salta");
  try {
    anima = nueva.animate([{ transform: `translate(${x}px,${y}px) scale(${sx},${sy})`, easing: "cubic-bezier(.4,0,.7,.6)" },
      { transform: `translate(${x * .42}px,${y * .42 - sube}px) scale(${(sx + 1) / 2 * (alto ? .98 : 1.1)},${(sy + 1) / 2 * (alto ? .98 : .92)})`, offset: .5, easing: "cubic-bezier(.3,.5,.3,1.25)" }, { transform: "none" }], { duration: ms, pseudoElement: "::before" });
    if (tinta) nueva.animate([{ color: tinta }, { color: tinta, offset: .45 }, {}], { duration: ms, easing: curva });
  } catch (e) { nueva.classList.remove("mi-salta"); return nada; }
  return listo(anima).then(() => nueva.classList.remove("mi-salta"));
}

// ------------------------------------------------------------------ Liquid Fill: el botón se llena de agua mientras el servidor contesta
// No finge un avance: sube rápido y se va frenando cerca del 88 %. Se llena del todo solo cuando la hora quedó separada.
export function agua(btn, dice) {
  dice = dice || (btn.textContent || "").trim(); btn.classList.add("cg-agua"); btn.setAttribute("aria-busy", "true");
  const quita = () => { btn.classList.remove("cg-agua"); btn.removeAttribute("aria-busy"); btn.querySelectorAll(".cg-ag").forEach(x => x.remove()); };
  const conMascara = window.CSS && CSS.supports && (CSS.supports("mask-repeat", "repeat-x") || CSS.supports("-webkit-mask-repeat", "repeat-x"));
  if (quieto() || !conMascara) return { llena: () => nada, quita };
  const capa = document.createElement("span"), b = document.createElement("b"); capa.className = "cg-ag"; capa.setAttribute("aria-hidden", "true"); b.textContent = dice; capa.append(b); btn.append(capa);
  const alto = btn.offsetHeight || 52, t0 = performance.now(); let nivel = 0, fin = 0, desde = 0, tf = 0, ok = null, vivo = true;
  const pinta = t => {
    if (!vivo) return; const s = (t - t0) / 1000;
    if (!fin) nivel = .88 * (1 - Math.exp(-Math.max(0, s) / 1.15)); else { const u = Math.min(1, (t - tf) / 260); nivel = desde + (fin - desde) * (1 - Math.pow(1 - u, 2)); if (u >= 1) { vivo = false; ok && ok(); } }
    const y = alto - nivel * (alto + 16), x = s * 64 % 120, p = `${x.toFixed(1)}px ${y.toFixed(1)}px`; capa.style.webkitMaskPosition = p; capa.style.maskPosition = p;
    if (vivo) requestAnimationFrame(pinta);
  };
  requestAnimationFrame(pinta);
  // con la pestaña escondida no hay cuadros: el reloj de respaldo evita que la reserva se quede esperando a un dibujo
  const termina = meta => new Promise(r => { fin = meta; desde = nivel; tf = performance.now(); ok = r; setTimeout(r, 420); });
  return { llena: () => termina(1.05).then(() => { vivo = false; }), quita: () => { vivo = false; quita(); } };
}

// ------------------------------------------------------------------ 11 · Cursor ring: solo con mouse
// donde: [selector, texto] para lo que tiene algo que decir (por ejemplo, «Arrastra» en la foto de antes y después)
export function anillo({ donde = [] } = {}) {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches || document.querySelector(".mi-anillo")) return;
  const a = document.createElement("div"), s = document.createElement("span"); a.className = "mi-anillo"; a.setAttribute("aria-hidden", "true"); a.append(s); document.body.append(a);
  let x = 0, y = 0, tx = 0, ty = 0, raf = 0, ya = false;
  const paso = () => { x += (tx - x) * .24; y += (ty - y) * .24; a.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; raf = Math.abs(tx - x) + Math.abs(ty - y) > .3 ? requestAnimationFrame(paso) : 0; };
  addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse" || quieto()) { a.classList.remove("ya"); return; }
    tx = e.clientX; ty = e.clientY; if (!ya) { x = tx; y = ty; ya = true; } a.classList.add("ya");
    const z = e.target.closest ? e.target : document.body, d = donde.find(([sel]) => z.closest(sel)), t = d && !z.closest("button,a") ? d[1] : "";
    if (s.textContent !== t) { s.textContent = t; a.classList.toggle("dice", !!t); }
    a.classList.toggle("abre", !t && !!z.closest("a,button,summary,label,[role=button]"));
    if (!raf) raf = requestAnimationFrame(paso);
  }, { passive: true });
  addEventListener("pointerdown", () => a.classList.add("aprieta"), { passive: true }); addEventListener("pointerup", () => a.classList.remove("aprieta"), { passive: true });
  raiz.addEventListener("mouseleave", () => a.classList.remove("ya"));
}
