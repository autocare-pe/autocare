// AUTOCARE · FRIDAY: las clases. En vez de un manual, ella señala en la pantalla de verdad dónde tocar, un paso a la vez.
//  · Se aprende haciendo: cada paso se hace en la app misma (Carroll, «The Nurnberg Funnel», 1990: menos texto y más acción).
//  · No guarda nada: abre los formularios para que los conozcas y los cierra al terminar.
//  · Si algo no está en la pantalla (otro permiso, otra vista), el paso se explica igual, sin señalar.
import { html, render, useState, useEffect, useRef } from "../vendor/preact-htm.js";
import { ir } from "./app.js";
import { Icono, celebrar } from "./ui.js";
import { Cara } from "./friday-cuerpo.js";
import { decir, gusto } from "./friday-base.js";
import { clases as cl } from "./util.js";

const TAB = r => [`.tabbar a[href="#/${r}"]`, `.lateral a[href="#/${r}"]`];
// toca: el paso avanza cuando la persona toca lo señalado (o el botón, que lo toca por ella) · en: dónde mirar · texto: que diga esto
export const CLASES = [
  { k: "inicio", ya: "Ya conoces tu pantalla de inicio.", n: "Tu pantalla de inicio", d: "Qué mirar primero cada día", i: "sun", p: [
    { ir: "", t: "Una sola regla: el botón verde siempre dice qué sigue. Si no sabes qué hacer, tócalo.", en: ["main .siguiente-paso", "main .pagina-cab", "main"] },
    { t: "Con estos botones cambias de sección.", en: [".tabbar", ".lateral"] },
    { t: "Este «+» crea lo que sea: una cita, un cobro, un cliente.", en: [".fab", ".barra .btn.primario"] },
    { t: "¿Dudas en alguna pantalla? El signo «?» te la explica.", en: ['.barra-movil [title^="¿Cómo se usa"]', '.barra [title^="¿Cómo se usa"]'] },
    { t: "Y esta soy yo. Tócame y pídeme las cosas como a una persona.", en: [".fc-orbe"] }] },
  { k: "cita", n: "Separar una cita", d: "Cuando te escriben por WhatsApp", i: "calendar-plus", p: [
    { ir: "", t: "Toca Agenda.", en: TAB("agenda"), toca: 1 },
    { t: "Ahora toca «Nueva cita».", en: ["main .btn"], texto: "Nueva cita", toca: 1 },
    { t: "Eliges al cliente, o escribes su nombre y su WhatsApp si es nuevo.", en: [".hoja .campo", ".hoja .hoja-cuerpo"] },
    { t: "Al final tocas aquí y queda guardada. Ahora es solo para mirar: la cierro por ti.", en: [".hoja-pie .btn.primario", ".hoja-pie"], cierra: 1 }] },
  { k: "reserva", ya: "Ya sabes confirmar las reservas de tu página.", n: "Confirmar una reserva de tu página", d: "Cuando alguien reserva solo", i: "calendar-check", p: [
    { ir: "", t: "Toca Agenda.", en: TAB("agenda"), toca: 1 },
    { t: "Las reservas de tu página llegan aquí. Toca «Por confirmar».", en: ["main .pestanas button", "main button"], texto: "Por confirmar", toca: 1 },
    { t: "Tocas la reserva, luego «Confirmar», y se abre WhatsApp con el mensaje ya escrito. Solo lo envías.", en: ["main .grupo", "main .vacio", "main"] }] },
  { k: "servicio", n: "Hacer un servicio", d: "De «voy en camino» a «listo»", i: "droplets", p: [
    { ir: "", t: "El día de la cita, el botón verde te lleva: «Preparar el kit», «Voy en camino», «Llegué»… Solo tócalo.", en: ["main .siguiente-paso", "main .linea-dia", "main"] },
    { t: "Toca Órdenes.", en: TAB("ordenes"), toca: 1 },
    { t: "Aquí está cada auto. Dentro, el mismo botón verde: fotos de cómo llegó, trabajo, revisión, cobro y entrega.", en: ["main .grupo", "main .vacio", "main"] },
    { t: "Las fotos de cómo llegó te protegen si alguien reclama un rayón. Nunca las saltes.", en: ["main .grupo", "main"] }] },
  { k: "cobro", n: "Cobrar", d: "Yape, Plin o efectivo", i: "banknote", p: [
    { ir: "finanzas", t: "Aquí ves tu plata: lo que entró, lo que salió y lo que te quedó.", en: ["main .resumen", "main .pagina-cab", "main"] },
    { t: "Toca «Cobro».", en: ["main .btn"], texto: "Cobro", toca: 1 },
    { t: "Eliges de qué orden es, cuánto y cómo te pagó.", en: [".hoja .hoja-cuerpo"] },
    { t: "Lo guardas aquí. El sello del cliente se da en su orden, al entregar. La cierro por ti.", en: [".hoja-pie .btn.primario", ".hoja-pie"], cierra: 1 }] },
  { k: "cierre", n: "Cerrar el día", d: "Dos minutos y te vas tranquilo", i: "moon", p: [
    { ir: "finanzas/caja", t: "Cuentas tu efectivo y lo comparas con lo que dice aquí.", en: ["main .resumen", "main .panel", "main"] },
    { t: "Si coincide, cierras la caja. Si no, sabes hoy mismo que falta algo.", en: ["main .btn"], texto: "Cerrar caja", alt: ["main"] },
    { ir: "", t: "También puedes decirme «cierra el día» y te hago el resumen.", en: [".fc-orbe"] }] }
];
const CLAVE = "autocare.friday.clases";
export const hechas = () => { try { const l = JSON.parse(localStorage.getItem(CLAVE) || "[]"); return Array.isArray(l) ? l.filter(k => CLASES.some(c => c.k === k)) : []; } catch (e) { return []; } };
const marcar = k => { try { localStorage.setItem(CLAVE, JSON.stringify([...new Set([...hechas(), k])])); } catch (e) { } };

let nodo = null;
export const enClase = () => !!nodo;
export function salir() { if (!nodo) return; render(null, nodo); nodo.remove(); nodo = null; document.documentElement.removeAttribute("data-clase"); decir("clase", { si: false }); }
export function empezarClase(k) {
  const c = CLASES.find(x => x.k === k) || CLASES[0]; salir(); gusto("clase1", true);
  nodo = document.createElement("div"); document.body.appendChild(nodo); document.documentElement.dataset.clase = c.k; decir("clase", { si: true }); render(html`<${Clase} c=${c} />`, nodo);
}
const visible = e => { if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(e).visibility !== "hidden"; };
function buscar(p) {
  for (const s of p.en || []) for (const e of document.querySelectorAll(s)) if (visible(e) && (!p.texto || (e.textContent || "").replace(/\s+/g, " ").includes(p.texto))) return e;
  for (const s of p.alt || []) { const e = document.querySelector(s); if (visible(e)) return e; } return null;
}
const cerrarHoja = () => { const b = [...document.querySelectorAll('.hoja-cab [title="Cerrar"]')].pop(); if (b) b.click(); };

function Clase({ c }) {
  const [i, setI] = useState(0), [fin, setFin] = useState(false), [caja, setCaja] = useState(null), meta = useRef(null), yo = useRef(), p = c.p[i], ult = i === c.p.length - 1;
  const seguir = () => { if (p.cierra) cerrarHoja(); if (ult) { marcar(c.k); setFin(true); setCaja(null); } else { setCaja(null); setI(i + 1); } };
  // busca lo que hay que señalar y lo sigue si la pantalla se mueve
  useEffect(() => {
    if (fin) return; meta.current = null; if (p.ir !== undefined) ir(p.ir); let vivo = true, ini = Date.now(), centro = false;
    const mide = () => {
      if (!vivo) return; if (!meta.current || !meta.current.isConnected || !visible(meta.current)) { meta.current = buscar(p); centro = false; }
      const e = meta.current; if (!e) { if (Date.now() - ini > 1300) setCaja({ no: 1 }); return; }
      if (!centro) { centro = true; const r = e.getBoundingClientRect(); if (r.height < innerHeight * .7 && (r.top < 70 || r.bottom > innerHeight - 90) && !e.closest(".tabbar, .lateral, .fab, .fc, .hoja-pie, header")) e.scrollIntoView({ block: "center" }); }
      const r = e.getBoundingClientRect(), a = Math.max(6, r.left - 6), b = Math.max(6, r.top - 6), d = Math.min(innerWidth - 6, r.right + 6), f = Math.min(innerHeight - 6, r.bottom + 6), n = [a, b, Math.max(20, d - a), Math.max(20, f - b)].map(Math.round);
      setCaja(x => (x && !x.no && x.r.every((v, k) => Math.abs(v - n[k]) < 1) ? x : { r: n, redondo: getComputedStyle(e).borderRadius }));
    };
    const t0 = setTimeout(mide, p.ir !== undefined ? 420 : 120), t = setInterval(mide, 160);
    const toque = ev => { if (p.toca && meta.current && meta.current.contains(ev.target)) setTimeout(seguir, 380); };
    document.addEventListener("click", toque, true); return () => { vivo = false; clearTimeout(t0); clearInterval(t); document.removeEventListener("click", toque, true); };
  }, [i, fin]);
  useEffect(() => { const f = e => { if (e.key === "Escape") { e.stopPropagation(); salir(); } }; addEventListener("keydown", f, true); return () => removeEventListener("keydown", f, true); }, []);
  useEffect(() => { const b = yo.current && yo.current.querySelector(".gc-si"); if (b) b.focus({ preventScroll: true }); if (fin) celebrar(yo.current, .8); }, [i, fin, !!caja]);
  const r = caja && caja.r, alto = 190, sitio = !r ? { top: "auto", bottom: "calc(96px + env(safe-area-inset-bottom))" } : r[3] > innerHeight * .55 ? { top: "auto", bottom: "calc(20px + env(safe-area-inset-bottom))" } : r[1] + r[3] + alto + 16 < innerHeight ? { top: r[1] + r[3] + 14 + "px" } : r[1] > alto + 16 ? { top: "auto", bottom: innerHeight - r[1] + 14 + "px" } : { top: "80px" };
  const sig = CLASES[CLASES.indexOf(c) + 1], hacer = () => { if (p.toca && meta.current) { meta.current.click(); return; } seguir(); };
  return html`<div class=${cl("gc", !r && "sin")}>${r && !fin && html`<div class=${cl("gc-foco", p.toca && "late")} style=${{ left: r[0] + "px", top: r[1] + "px", width: r[2] + "px", height: r[3] + "px" }}></div>`}
    ${(caja || fin) && html`<div class="gc-caja" ref=${yo} role="dialog" aria-label=${"Clase: " + c.n} style=${sitio}>
      <span class="gc-cara" aria-hidden="true"><${Cara} /></span><div class="gc-txt" aria-live="polite">
      ${fin ? html`<b>¡Clase lista!</b><p>${hechas().length === CLASES.length ? "Ya sabes usar toda la app. Lo demás es practicar." : c.ya || `Ya sabes ${c.n.toLowerCase()}.`}</p><div class="gc-acc">${sig && html`<button type="button" class="fp-b p gc-si" onClick=${() => empezarClase(sig.k)}>Siguiente: ${sig.n}</button>`}<button type="button" class=${cl("fp-b", !sig && "p gc-si")} onClick=${salir}>Terminar</button></div>`
        : html`<small>${c.n} · ${i + 1} de ${c.p.length}</small><p>${p.t}</p><div class="gc-acc"><button type="button" class="fp-b p gc-si" onClick=${hacer}>${p.toca ? "Tócalo por mí" : ult ? "Listo" : "Siguiente"}</button>${i > 0 && html`<button type="button" class="fp-b" aria-label="Volver un paso" onClick=${() => { setCaja(null); setI(i - 1); }}><${Icono} n="arrow-left" t=${17} /></button>`}<button type="button" class="fp-b" onClick=${salir}>Salir</button></div>`}
      </div></div>`}</div>`;
}
