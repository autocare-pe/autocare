// AUTOCARE · la tarjeta de sellos (sellos.js). La usan index.html (la franja lima y «Reserva lista») y cliente.html.
// · Se entiende sin leer: un autito salta de sello en sello, cada salto es un lavado, y al llegar al último se abre el regalo.
// · El primer lavado vale por 2 sellos: con 2 de regalo, 34 % completó la tarjeta frente a 19 % sin regalo (Nunes y Drèze, 2006).
// · La muestra dura menos de 5 segundos y corre una vez, cuando se ve; tocarla la repite (WCAG 2.2, 2.2.2).
// · Con «reducir movimiento» la tarjeta sale completa y quieta, con los mismos datos.

const RM = () => matchMedia("(prefers-reduced-motion: reduce)").matches && !document.documentElement.classList.contains("con-mov");
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const espera = ms => new Promise(ok => setTimeout(ok, ms));
const vibra = p => { try { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(p); } catch (e) { } };
const LIMA = "#D0FF14", NEGRO = "#0A0A0A";
const mayus = t => t.charAt(0).toUpperCase() + t.slice(1);

// ------------------------------------------------------------------ dibujos
const MARCA = `<svg class="tj-marca" viewBox="22 18 406 353" aria-hidden="true"><path fill="${NEGRO}" fill-rule="evenodd" d="M422 24L165 173L252 350L313 314L422 93Z M348 124L230 192L273 277L318 190Z"/><path fill="${NEGRO}" d="M28 24L28 93L138 315L222 363L101 124L114 128L160 154L212 125Z"/></svg>`;
const rueda = x => `<g class="tj-rueda"><circle cx="${x}" cy="37" r="8.300" fill="${NEGRO}" stroke="#fff" stroke-width="1.300"/><circle cx="${x}" cy="37" r="4.700" fill="${LIMA}"/><path d="M${x} 32.800v8.400M${x - 3.6} 34.900l7.200 4.200M${x + 3.6} 34.900l-7.200 4.200" stroke="${NEGRO}" stroke-width="1.100"/></g>`;
export const AUTO = `<svg viewBox="0 0 84 48" aria-hidden="true"><g stroke="${NEGRO}" stroke-width="2.400" stroke-linejoin="round" stroke-linecap="round"><path d="M4.500 34.500V27c0-1.300.3-2.300.8-3.400L9.600 13.300C10.800 10.400 13 9 16.200 9H40c5.300 0 8.900 1.500 12.600 5.200l6.600 6.700 14.200 2.200c4.300.7 6.600 3.100 6.600 7.300v4.100c0 1.500-.9 2.400-2.400 2.400H7c-1.600 0-2.500-.9-2.500-2.400z" fill="#fff"/><path d="M11.600 20.800l2.600-6.300c.5-1.200 1.300-1.700 2.600-1.700H28v8zM32 12.800h8c4 0 6.700 1.100 9.500 3.900l4.100 4.100H32z" fill="#23261C" stroke-width="1.700"/></g><path d="M14.800 20l2.600-6.200h3.200L17.900 20zM35 20l4.200-6.300h2.900L38 20z" fill="#fff" opacity=".22"/><path d="M4.900 27.300h5.600c.8 0 1.300-.5 1.300-1.300v-1.700H5.700z" fill="#FF3B30" stroke="${NEGRO}" stroke-width="1.300" stroke-linejoin="round"/><path d="M71.500 27.700c0-1.700 1-2.600 2.700-2.600h3.700c1 .9 1.600 2 1.800 3.600v1h-6.200c-1.300 0-2-.7-2-2z" fill="${LIMA}" stroke="${NEGRO}" stroke-width="1.300" stroke-linejoin="round"/><path d="M30 23v11M34 25.500h4" stroke="${NEGRO}" stroke-width="1.300" stroke-linecap="round"/>${rueda(20)}${rueda(65)}</svg>`;
const CAJA = `<svg class="tj-regalo" viewBox="0 0 64 64" aria-hidden="true"><path class="tj-rayos" d="M32 30L10 2M32 30L22-8M32 30L42-8M32 30L54 2" stroke="${LIMA}" stroke-width="3.400" stroke-linecap="round"/><g class="tj-c-caja"><rect x="13" y="30" width="38" height="25" rx="4" fill="#fff"/><path d="M27.500 30h9v25h-9z" fill="${LIMA}"/><path d="M13 34h38" stroke="${NEGRO}" stroke-opacity=".16" stroke-width="3"/></g><g class="tj-c-tapa"><path d="M32 20c-2-6.500-10.500-10.500-13-6.200-2 3.700 4.500 6.200 13 6.200zM32 20c2-6.500 10.500-10.500 13-6.200 2 3.700-4.500 6.200-13 6.200z" fill="none" stroke="${LIMA}" stroke-width="3.800" stroke-linejoin="round"/><rect x="9.500" y="20" width="45" height="12" rx="3.600" fill="#fff"/><path d="M27.500 20h9v12h-9z" fill="${LIMA}"/></g></svg>`;

/** El premio en opciones: «Tu regalo a elegir: un Express gratis o 40% de descuento en el Exposición» → 2 textos */
export function opcionesPremio(premio) {
  return String(premio || "Un servicio gratis").replace(/^\s*tu regalo( a elegir)?\s*:\s*/i, "").replace(/en el exposici[oó]n(?!\s+autocare)/i, "en la Exposición AUTOCARE")
    .replace(/(\d)\s*%/g, "$1 %").replace(/\.\s*$/, "").split(/\s+o\s+/i).map(x => x.trim()).filter(Boolean);
}
/** Los vales: lo que se gana, en grande. Uno por opción */
export function valesHtml(premio) {
  const op = opcionesPremio(premio);
  return op.map(t => { const [a, ...b] = t.split(/\s+(?=en (?:la|el|tu) )/i), chico = b.join(" ") || (/express/i.test(t) ? "Lavado exterior a domicilio" : ""); return `<span class="vale"><b>${esc(mayus(a))}</b>${chico ? `<small>${esc(chico)}</small>` : ""}</span>`; }).join(`<i class="vale-o">o</i>`);
}
/** Cuántos lavados la completan: el primero trae «regalo» sellos; los demás, uno */
export const lavadosPara = (cada, regalo) => Math.max(1, (Number(cada) || 8) - Math.max(1, Number(regalo) || 1) + 1);

/** HTML de la tarjeta. «actuales» sellos de «cada»; si después se anima, los sellos entran solos. */
export function tarjetaHtml({ nombre = "", actuales = 0, cada = 8, disponibles = 0, muestra = false } = {}) {
  cada = Math.max(2, Math.min(12, Number(cada) || 8)); actuales = Math.max(0, Math.min(cada, Number(actuales) || 0));
  const llena = disponibles || actuales >= cada, giros = [-9, 7, -5, 11, -12, 6, -7, 9, -4, 8, -10, 5];
  const s = Array.from({ length: cada }, (_, i) => `<li class="tj-s${i < actuales ? " si" : ""}${i === cada - 1 ? " meta" : ""}" style="--g:${giros[i % 12]}deg"><span class="tj-hueco">${i + 1}</span>${i === cada - 1 ? CAJA : `<span class="tj-tinta">${MARCA}</span>`}</li>`).join("");
  return `<div class="tj${llena ? " completa" : ""}" data-actuales="${actuales}" data-cada="${cada}" style="--cols:${Math.ceil(cada / 2)}"><div class="tj-caja">
      <div class="tj-cab"><img src="assets/logo-chico-claro.svg" alt="AUTOCARE" width="97" height="24"><span class="tj-num" aria-hidden="true"><b>${actuales}</b> de ${cada} sellos</span></div>
      <div class="tj-pista"><ol class="tj-sellos" aria-label="${muestra ? `Tarjeta de ${cada} sellos; el último es tu regalo` : `${actuales} de ${cada} sellos`}">${s}</ol>
        <span class="tj-auto" aria-hidden="true"><span class="tj-salto"><b class="tj-dice"></b><span class="tj-giro">${AUTO}</span></span></span></div>
      ${nombre ? `<div class="tj-pie" aria-hidden="true"><span>${esc(nombre)}</span><span>Arequipa</span></div>` : ""}
    </div></div>`;
}

/** Salpicadura: gotas lima, blancas y destellos que saltan y caen */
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
 *  muestra: enseña cómo funciona, de cero a llena (web) · animar: false, sale como está · desde: los sellos que ya estaban; el autito salta solo a los nuevos
 *  regalo: cuántos sellos trae el primer lavado · vales: la caja de los vales, que salen volando del regalo
 *  alLavar(n): empieza el lavado número n · alTerminar() */
export function vivirTarjeta(raiz, { muestra = false, animar = true, desde = 0, regalo = 2, vales = null, alLavar = null, alTerminar = null } = {}) {
  const el = raiz && (raiz.classList.contains("tj") ? raiz : raiz.querySelector(".tj")); if (!el || el.dataset.viva) return null;
  el.dataset.viva = "1";
  const $ = s => el.querySelector(s), caja = $(".tj-caja"), pista = $(".tj-pista"), auto = $(".tj-auto"), salto = $(".tj-salto"), giro = $(".tj-giro"), dice = $(".tj-dice"), num = $(".tj-num b"), casillas = [...el.querySelectorAll(".tj-s")];
  const cada = casillas.length, total = muestra ? cada : Number(el.dataset.actuales) || 0, quieto = RM() || !animar || !el.animate, listaVales = vales ? [...vales.querySelectorAll(".vale")] : [];
  let turno = 0, corriendo = false, aqui = null, saluda = 0;

  // dónde apoya las ruedas, medido desde la pista: en un sello, o estacionado sobre el borde de la tarjeta
  const ancho = () => auto.offsetWidth || 74;
  const enSello = i => { const a = casillas[i].getBoundingClientRect(), p = pista.getBoundingClientRect(); return { x: a.left - p.left + a.width / 2, y: a.top - p.top + a.height * .74 }; };
  const enBorde = der => { const c = caja.getBoundingClientRect(), p = pista.getBoundingClientRect(), m = ancho() * .78; return { x: der ? c.right - p.left - m : c.left - p.left + m, y: c.top - p.top + 2 }; };
  const donde = p => { const w = ancho(); return `translate(${(p.x - w / 2).toFixed(1)}px,${(p.y - w * .536).toFixed(1)}px)`; };
  const poner = p => { aqui = p; auto.style.transform = donde(p); };
  const decir = t => { dice.textContent = t; dice.classList.toggle("ve", !!t); };
  const marcar = n => { if (num) num.textContent = n; };

  async function brincar(a, { alto = 44, ms = 380, vuelta = 0 } = {}) {   // un salto: se encoge, vuela en arco y aterriza aplastándose
    const de = aqui; aqui = a; auto.style.transform = donde(a);
    auto.animate([{ transform: donde(de) }, { transform: donde(a) }], { duration: ms, easing: "linear" });
    salto.animate([{ transform: "none", easing: "cubic-bezier(.2,.7,.4,1)" }, { transform: `translateY(${-alto}px)`, offset: .48, easing: "cubic-bezier(.6,0,.85,.4)" }, { transform: "none" }], { duration: ms });
    await giro.animate([{ transform: "scale(1.1,.84)" }, { transform: `rotate(${vuelta ? -vuelta * .18 : -13}deg) scale(.95,1.07)`, offset: .2 }, { transform: `rotate(${vuelta ? -vuelta * .8 : 7}deg) scale(1)`, offset: .8 }, { transform: `rotate(${-vuelta}deg) scale(1)` }], { duration: ms, easing: "linear" }).finished.catch(() => { });
    giro.animate([{ transform: "scale(1.13,.8)" }, { transform: "scale(.97,1.05)", offset: .55 }, { transform: "none" }], { duration: 210, easing: "ease-out" });
  }
  function estampar(i) {
    const c = casillas[i], a = c.getBoundingClientRect(), b = el.getBoundingClientRect(), px = a.left - b.left + a.width / 2, py = a.top - b.top + a.height / 2;
    c.classList.add("si", "golpe"); marcar(i + 1); vibra(8);
    caja.animate([{ transform: "none" }, { transform: "translateY(3px)" }, { transform: "none" }], { duration: 170, easing: "ease-out" });
    salpicar(el, px, py, 7, .55);
  }
  function limpiar() { casillas.forEach(c => c.classList.remove("si", "golpe")); el.classList.remove("completa", "abre"); listaVales.forEach(v => v.classList.add("falta")); marcar(0); decir(""); poner(enBorde(false)); }
  function llena() { casillas.forEach((c, i) => c.classList.toggle("si", i < total)); marcar(total); el.classList.toggle("completa", total >= cada); listaVales.forEach(v => v.classList.remove("falta")); decir(""); poner(enBorde(total >= cada)); }

  async function abrir() {   // el regalo se abre, lanza el autito y suelta los vales
    const m = casillas[cada - 1], a = m.getBoundingClientRect(), b = el.getBoundingClientRect();
    el.classList.add("completa", "abre"); vibra([18, 40, 50]); decir("");
    salpicar(el, a.left - b.left + a.width / 2, a.top - b.top + a.height * .4, 30, 1.2);
    listaVales.forEach((v, i) => {
      const r = v.getBoundingClientRect(), dx = a.left + a.width / 2 - (r.left + r.width / 2), dy = a.top + a.height / 2 - (r.top + r.height / 2); v.classList.remove("falta");
      v.animate([{ transform: `translate(${dx}px,${dy}px) scale(.12) rotate(-40deg)`, opacity: 0, easing: "cubic-bezier(.2,.7,.4,1)" }, { transform: `translate(${dx * .55}px,${dy - 34}px) scale(.8) rotate(${i ? 12 : -14}deg)`, opacity: 1, offset: .45, easing: "cubic-bezier(.5,0,.7,.5)" }, { transform: "translate(0,0) scale(1.06,.9)", offset: .8 }, { transform: "translateY(-9px) scale(.99,1.02)", offset: .9 }, { transform: "none" }], { duration: 820, delay: 90 + i * 130, fill: "backwards" });
    });
    await brincar(enBorde(true), { alto: 74, ms: 640, vuelta: 360 });
  }
  function saludar() {   // al terminar da unos saltitos sobre el borde y se queda quieto
    clearInterval(saluda); let n = 0; saluda = setInterval(() => { if (!el.isConnected || corriendo || ++n > 3) return clearInterval(saluda); salto.animate([{ transform: "none", easing: "cubic-bezier(.2,.7,.4,1)" }, { transform: "translateY(-17px)", offset: .45, easing: "cubic-bezier(.6,0,.85,.4)" }, { transform: "none", offset: .8 }, { transform: "translateY(-4px)", offset: .9 }, { transform: "none" }], { duration: 520 }); }, 2400);
  }

  async function empezar(pedida = false) {   // «pedida»: la persona tocó para verla; entonces se mueve aunque el equipo pida menos movimiento
    if (quieto && !(pedida && el.animate)) { llena(); return; }
    if (corriendo) return; corriendo = true; clearInterval(saluda);
    const n = ++turno, sigo = () => n === turno && el.isConnected, primero = muestra ? 0 : Math.min(desde, total);
    if (muestra) limpiar(); else { casillas.forEach((c, i) => c.classList.toggle("si", i < primero)); marcar(primero); el.classList.remove("completa"); poner(enBorde(false)); }
    let i = primero, lavado = 0; await espera(260);
    while (i < total && sigo()) {
      lavado++; const varios = muestra ? (lavado === 1 ? Math.min(regalo, total) : 1) : total - i;
      if (muestra) { decir(`Lavado ${lavado}`); if (alLavar) alLavar(lavado); }
      for (let k = 0; k < varios && sigo(); k++, i++) {
        const abajo = i > 0 && Math.abs(enSello(i).y - aqui.y) > 30 && i !== primero;   // cambia de fila: salto largo, con vuelta
        await brincar(enSello(i), abajo ? { alto: 46, ms: 560, vuelta: 360 } : { alto: i === primero ? 30 : 44, ms: muestra ? (lavado === 1 ? 410 : 335) : 440 });
        if (!sigo()) return; estampar(i); await espera(muestra ? 45 : 130);
      }
    }
    if (!sigo()) return;
    if (total >= cada) { await espera(60); await abrir(); } else { decir(""); if (i > primero) await brincar(enBorde(false), { alto: 40, ms: 560 }); }
    corriendo = false; if (sigo()) { saludar(); if (alTerminar) alTerminar(); }
  }

  // en su sitio desde el comienzo, y también si la pantalla cambia de tamaño
  if (quieto) llena(); else if (muestra) limpiar(); else { casillas.forEach((c, i) => c.classList.toggle("si", i < Math.min(desde, total))); marcar(Math.min(desde, total)); poner(enBorde(false)); }
  el.classList.add("viva");
  if ("ResizeObserver" in window) { let w = pista.offsetWidth; new ResizeObserver(() => { if (pista.offsetWidth === w) return; w = pista.offsetWidth; if (!corriendo) poner(enBorde(el.classList.contains("completa"))); }).observe(pista); }
  return { el, empezar, quieto, get corriendo() { return corriendo; }, salpicar: (n, f) => salpicar(el, el.clientWidth / 2, el.clientHeight / 2, n, f) };
}
