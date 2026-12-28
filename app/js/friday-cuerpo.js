// AUTOCARE · FRIDAY: su cuerpo. Tiene cara propia: el frente de un autito blanco.
//  · Mira: los faros siguen a tu mouse o a tu dedo, y parpadean. Al pensar pasa la plumilla; al hablar mueve la parrilla;
//    al escuchar levanta los espejos; si algo urge, los faros se ponen ámbar.
//  · Va contigo: está en todas las pantallas, la arrastras a donde no estorbe y ahí se queda. En la laptop puede ir
//    detrás del mouse («sígueme») o salir en una ventanita que se queda encima de todo («sal a la pantalla»).
//  · Avisa sola, sin fastidiar: una cosa a la vez, solo lo nuevo, y nunca mientras escribes. Se apaga con «no me molestes».
//  · Un toque abre la mesa de mando. Mantener presionado es hablarle.
// Con «Reducir movimiento» se queda quieta: cambia de color y de luz, sin moverse (Apple HIG).
import { html, useState, useEffect, useRef } from "../vendor/preact-htm.js";
import * as D from "./datos.js";
import { Icono, celebrar } from "./ui.js";
import { hoy, plural, esMovil, clases } from "./util.js";
import { alOir, decir, animo, animoActual, gusto, gustos, saludoCorto, misAtrasadas, jefe } from "./friday-base.js";
import { loQueToca, tiempos, queda, clima, sonar } from "./friday-mas.js";
import { siguienteCita } from "./friday-agente.js";
import { estado, enviar, tocar, conversar, terminarDeOir, elegir } from "./friday-hilo.js";
import { puedeOir, oirNombre, callar } from "./friday-voz.js";
import { vestir, pideCalma, moverse } from "./friday-taller.js";

const quieto = () => document.documentElement.dataset.mov === "suave";
const LIMA = "#D0FF14", AMBAR = "#FFB020";
// ---------------------------------------------------------------- la mirada: un solo oyente para todos los logos
const mira = { x: innerWidth / 2, y: innerHeight / 2, en: 0, subs: new Set() };
const mover = e => { mira.x = e.clientX; mira.y = e.clientY; mira.en = performance.now(); mira.subs.forEach(f => f()); };
addEventListener("pointermove", mover, { passive: true }); addEventListener("pointerdown", mover, { passive: true });

/** La cara de FRIDAY. «placa»: con su nombre abajo (su logo completo). Los dibujos de cada ánimo se prenden en friday.css */
export const Cara = ({ placa = false }) => html`<svg class="cr" viewBox="0 0 120 112" aria-hidden="true"><g class="cr-todo">
  <rect class="cr-n" x="19" y="86" width="17" height="19" rx="5" /><rect class="cr-n" x="84" y="86" width="17" height="19" rx="5" />
  <path class="cr-esp i" d="M20 47 7.5 42.500C4 41.2 2.5 43 2.8 46l.5 4.200c.3 2.7 2 4 4.7 4H20z" /><path class="cr-esp d" d="M100 47l12.5-4.500c3.5-1.3 5 .5 4.7 3.500l-.5 4.200c-.3 2.7-2 4-4.7 4H100z" />
  <path class="cr-cuerpo" d="M35 13.500C37 9 40.5 7 45.5 7h29c5 0 8.5 2 10.5 6.500l11 26.500c8.5 3.5 12 9.5 12 18.500v22c0 8.5-4.5 13-13 13H25c-8.5 0-13-4.5-13-13v-22C12 49.5 15.5 43.5 24 40z" />
  <path class="cr-n" d="M41.5 18.500c.8-2.2 2.3-3.2 4.7-3.200h27.600c2.4 0 3.9 1 4.7 3.200l7 19.500c.9 2.6-.4 4.2-3.1 4.200H37.600c-2.7 0-4-1.6-3.1-4.200z" /><path class="cr-reflejo" d="M50 16.500h7l-9.5 24.500h-6.500z" />
  <path class="cr-pluma" d="M60 42.2 60 19" /><path class="cr-capo" d="M37 46.800c7-1.8 39-1.8 46 0" />
  ${[0, 1].map(k => html`<g class=${"cr-ojo " + (k ? "d" : "i")} transform=${k ? "translate(120 0) scale(-1 1)" : null}><path class="cr-faro" d="M20.5 58.500c0-4.7 2.7-7.2 7.5-7.200h13c4.5 0 7.3 2.2 8.5 6.300l1.6 5.600c1.2 4.3-.9 7.3-5.4 7.300H28.500c-5.3 0-8-2.7-8-8z" /><g class="cr-luz"><g class="cr-parp"><circle class="cr-led" cx="35.5" cy="60.8" r="7" /><circle class="cr-brillo" cx=${k ? 32 : 39} cy="57.8" r="2.3" /></g></g><path class="cr-feliz" d="M27.5 65c2.3-7.5 13.2-7.5 15.5 0" /><path class="cr-dorm" d="M27.5 61.500c3 3.8 12.5 3.8 15.5 0" /></g>`)}
  <path class="cr-b normal" d="M51.5 73.500c3.5 5 13.5 5 17 0" /><path class="cr-b seria" d="M54 75h12" /><path class="cr-b grande" d="M50 72.500c4 7.5 16 7.5 20 0" /><path class="cr-b chica" d="M56 75c2.5 1.5 5.5 1.5 8 0" /><ellipse class="cr-b oh" cx="60" cy="75.5" rx="5" ry="4" />
  <g class="cr-parr"><rect class="cr-n" x="46" y="69.5" width="28" height="13" rx="6.5" />${[0, 1, 2, 3, 4].map(k => html`<rect class="cr-onda" x=${50.7 + k * 4.1} y="72.5" width="2.3" height="7" rx="1.150" style=${{ "--k": k }} />`)}</g>
  ${placa && html`<g class="cr-placa"><rect x="41" y="83.5" width="38" height="13.5" rx="3" /><text x="60" y="93.9" text-anchor="middle" textLength="31" lengthAdjust="spacingAndGlyphs">FRIDAY</text></g>`}
</g></svg>`;

/** La cara, viva. t: tamaño; progreso: 0 a 1 (el aro, los pendientes del día); alerta: aro ámbar; win: ventana donde vive. */
export function Orbe({ t = 60, progreso = 0, alerta = false, win = window }) {
  const lienzo = useRef(), esfera = useRef(), caja = useRef(), P = useRef({}); P.current = { progreso, alerta };
  const [a, setA] = useState(animoActual);
  useEffect(() => {
    const c = lienzo.current, g = c.getContext("2d"), L = Math.round(t * 1.7), dpr = Math.min(3, win.devicePixelRatio || 1); c.width = c.height = L * dpr; g.scale(dpr, dpr);
    let raf = 0, vivo = true, est = animoActual, nivel = 0, ang = -Math.PI * .28, meta = ang, fase = 0, antes = 0, pr = 0, ix = 0, iy = 0; const semilla = Array.from({ length: 40 }, () => Math.random());
    const centro = () => { const r = caja.current && caja.current.getBoundingClientRect(); return r ? [r.left + r.width / 2, r.top + r.height / 2] : [0, 0]; };
    const pinta = () => {
      const { progreso: pm, alerta: al } = P.current, R = t / 2 + t * .1, m = L / 2, col = al || est === "alerta" ? AMBAR : LIMA, claro = document.documentElement.dataset.tema === "claro";
      g.clearRect(0, 0, L, L); g.lineCap = "round"; g.lineWidth = Math.max(2, t * .035);
      g.strokeStyle = claro ? "rgba(0,0,0,.16)" : "rgba(255,255,255,.16)"; g.beginPath(); g.arc(m, m, R, 0, Math.PI * 2); g.stroke();
      if (est === "piensa") { g.strokeStyle = col; for (let k = 0; k < 3; k++) { g.globalAlpha = 1 - k * .3; g.beginPath(); g.arc(m, m, R, fase * 5 + k * 2.1, fase * 5 + k * 2.1 + .9); g.stroke(); } g.globalAlpha = 1; }
      else if (pr > .005) { g.strokeStyle = col; g.beginPath(); g.arc(m, m, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(.9999, pr)); g.stroke(); }
      if (nivel > .02) { g.lineWidth = Math.max(1.6, t * .028); g.strokeStyle = col; const N_ = 40; for (let i = 0; i < N_; i++) { const x = i / N_ * Math.PI * 2, f = .35 + .65 * Math.abs(Math.sin(fase * (3 + semilla[i] * 4) + i * 1.7)), l = t * .16 * nivel * f; g.globalAlpha = .35 + .65 * f; g.beginPath(); g.moveTo(m + Math.cos(x) * (R + t * .055), m + Math.sin(x) * (R + t * .055)); g.lineTo(m + Math.cos(x) * (R + t * .055 + l), m + Math.sin(x) * (R + t * .055 + l)); g.stroke(); } g.globalAlpha = 1; }
      const k = caja.current; if (k) { k.style.setProperty("--mx", (ix / 20).toFixed(3)); k.style.setProperty("--my", (iy / 16).toFixed(3)); k.style.setProperty("--niv", Math.min(1, nivel).toFixed(2)); }
      if (esfera.current) esfera.current.style.transform = quieto() ? "" : `rotateX(${(-iy * .55).toFixed(1)}deg) rotateY(${(ix * .7).toFixed(1)}deg)`;
    };
    const paso = ahora => {
      raf = 0; if (!vivo) return; const dt = Math.min(.05, (ahora - (antes || ahora)) / 1000); antes = ahora; fase += dt; const { progreso: pm } = P.current;
      if (quieto()) { pr = pm; nivel = est === "oye" || est === "habla" ? .6 : 0; pinta(); return; }
      const [cx, cy] = centro(), dx = mira.x - cx, dy = mira.y - cy, d = Math.hypot(dx, dy) || 1, cerca = Math.min(1, d / 260), reciente = win === window && ahora - mira.en < 4000 && est !== "duerme";
      if (reciente) meta = Math.atan2(dy, dx); let da = ((meta - ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI; ang += da * Math.min(1, dt * 9);
      const mx = reciente ? dx / d * 20 * cerca : 0, my = reciente ? dy / d * 16 * cerca : 0; ix += (mx - ix) * Math.min(1, dt * 7); iy += (my - iy) * Math.min(1, dt * 7); pr += (pm - pr) * Math.min(1, dt * 5);
      const nm = est === "habla" ? .75 : est === "oye" ? .45 : 0; nivel += ((nivel > nm ? nm : nm) - nivel) * Math.min(1, dt * 6); pinta();
      if (["oye", "piensa", "habla", "alerta", "feliz"].includes(est) || Math.abs(da) > .01 || nivel > .02 || Math.abs(pm - pr) > .004 || Math.abs(mx - ix) + Math.abs(my - iy) > .2 || (reciente && ahora - mira.en < 200)) raf = win.requestAnimationFrame(paso); else antes = 0;
    };
    const despierta = () => { if (!raf && vivo) { antes = 0; raf = win.requestAnimationFrame(paso); } };
    const fuera = alOir((k, x) => { if (k === "animo") { est = x.a; setA(x.a); despierta(); if (x.a === "feliz" && t > 40 && win === window && !quieto()) celebrar(caja.current, .45); } if (k === "silaba") { nivel = Math.min(1.25, nivel + .35); despierta(); } });
    mira.subs.add(despierta); despierta(); Orbe.toques = Orbe.toques || new Set(); Orbe.toques.add(despierta);
    // parpadea cada tanto, sin un motor prendido todo el tiempo
    let ojos = 0; const parpadea = () => { ojos = setTimeout(() => { const k = caja.current; if (!vivo || !k) return; if (!document.hidden && !quieto() && est !== "duerme") { k.classList.add("parp"); setTimeout(() => k.classList.remove("parp"), 140); if (Math.random() < .25) setTimeout(() => { k.classList.add("parp"); setTimeout(() => k.classList.remove("parp"), 120); }, 280); } parpadea(); }, 2600 + Math.random() * 3800); }; parpadea();
    return () => { vivo = false; clearTimeout(ojos); fuera(); mira.subs.delete(despierta); Orbe.toques.delete(despierta); if (raf) win.cancelAnimationFrame(raf); };
  }, [t, win]);
  useEffect(() => { Orbe.toques && Orbe.toques.forEach(f => f()); }, [progreso, alerta]);
  return html`<span class="orbe" data-animo=${a} ref=${caja} style=${{ "--t": t + "px" }}><canvas ref=${lienzo} aria-hidden="true"></canvas><span class="orbe-giro"><span class="orbe-esfera" ref=${esfera}><${Cara} placa=${t >= 84} /></span></span></span>`;
}
/** Cuánto va del día: pendientes hechos y citas entregadas, sobre el total de hoy */
export function avanceDia() {
  const H = hoy(), yo = (D.yo() || {}).id, ts = D.lista("tareas").filter(t => t.fecha === H && (!t.asignadoId || t.asignadoId === yo)), cs = D.lista("citas").filter(c => c.fecha === H && !["cancelada", "no_asistio"].includes(c.estado)), n = ts.length + cs.length;
  return n ? (ts.filter(t => t.hecho).length + cs.filter(c => c.estado === "completada").length) / n : 0;
}

// ---------------------------------------------------------------- lo que ya contó, para no repetirse
const CV = "autocare.friday.visto"; let V = {}; try { V = JSON.parse(localStorage.getItem(CV) || "{}") || {}; } catch (e) { }
const visto = k => !!V[k]; const marcar = k => { V[k] = Date.now(); Object.keys(V).forEach(x => { if (Date.now() - V[x] > 14 * 86400000) delete V[x]; }); try { localStorage.setItem(CV, JSON.stringify(V)); } catch (e) { } };
const escribiendo = () => { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !/checkbox|radio|range|button/.test(a.type || "") && !a.closest(".fp"); };
const ocupado = () => !!document.querySelector(".velo, .hoja, .dialogo, .paleta, .visor, #intro, #candado, .gc") || document.hidden;

export default function Cuerpo({ sobre }) {
  D.useDatos();
  const [abierto, setAbierto] = useState(null), [globo, setGlobo] = useState(null), [, pinta] = useState(0), [oculta, setOculta] = useState(false), [Panel, setPanel] = useState(null), [salio, setSalio] = useState(false);
  const el = useRef(), S = esMovil() ? 54 : 58, st = useRef({ x: 0, y: 0, lado: gusto("lado") || "der", arr: false }), reloj = useRef(0), ultimo = useRef(0), abre = useRef(null), sb = useRef(sobre); sb.current = sobre;
  const cuenta = misAtrasadas(), urg = globo && globo.animo === "alerta", T = tiempos();

  // ---- dónde se para
  const limites = () => { const w = innerWidth, h = innerHeight, m = w < 760, tab = m ? 62 : 0, paso = document.querySelector(".siguiente-paso"), lado = st.current.lado, extra = m && ((sb.current && lado === "der") || paso) ? 68 : 0; return { izq: m ? 12 : 264, der: w - S - (m ? 14 : 22), arriba: m ? 70 : 78, abajo: h - tab - S - (m ? 18 : 22) - extra }; };
  const poner = (x, y, anim) => { const e = el.current; if (!e) return; Object.assign(st.current, { x, y }); e.classList.toggle("salta", !!anim && !quieto()); e.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`; e.dataset.lado = x + S / 2 > innerWidth / 2 ? "der" : "izq"; e.dataset.alto = y > innerHeight * .5 ? "abajo" : "arriba"; };
  const acomodar = anim => { if (st.current.arr) return; const l = limites(), a = gusto("alto"); poner(st.current.lado === "der" ? l.der : l.izq, a === null || a === undefined ? l.abajo : Math.min(l.abajo, Math.max(l.arriba, l.arriba + a * (l.abajo - l.arriba))), anim); };
  useEffect(() => { acomodar(false); const f = () => acomodar(true), r = () => { setTimeout(f, 60); setTimeout(f, 500); }; addEventListener("resize", f); addEventListener("hashchange", r); return () => { removeEventListener("resize", f); removeEventListener("hashchange", r); }; }, []);
  useEffect(() => { acomodar(true); }, [sobre]);

  // ---- «sígueme»: va detrás del mouse con resorte, a un costado, y se detiene si te acercas a tocarla
  const sigue = gustos().sigue && !abierto && matchMedia("(pointer:fine)").matches;
  useEffect(() => {
    if (!sigue || quieto()) { acomodar(true); return; } let raf = 0, vx = 0, vy = 0, antes = 0; el.current.classList.remove("salta");
    const paso = t => {
      const dt = Math.min(.033, (t - (antes || t)) / 1000), s = st.current; antes = t; raf = requestAnimationFrame(paso); if (s.arr || document.hidden) return;
      const cx = s.x + S / 2, cy = s.y + S / 2, d = Math.hypot(mira.x - cx, mira.y - cy); if (d < 72) { vx *= .8; vy *= .8; } else {
        // se queda del lado por donde venía, para no cruzarse delante de lo que miras; si no cabe, pasa al otro
        const izq = cx < mira.x ? mira.x - S - 62 > 8 : mira.x + S + 72 > innerWidth, tx = Math.min(innerWidth - S - 10, Math.max(10, mira.x + (izq ? -S - 62 : 62))), ty = Math.min(innerHeight - S - 10, Math.max(64, mira.y + 34)); vx += ((tx - s.x) * 26 - vx * 9.5) * dt; vy += ((ty - s.y) * 26 - vy * 9.5) * dt; }
      if (Math.abs(vx) + Math.abs(vy) > 1.5) poner(s.x + vx * dt, s.y + vy * dt);
    };
    raf = requestAnimationFrame(paso); return () => cancelAnimationFrame(raf);
  }, [sigue, !!abierto]);

  // ---- tocar, arrastrar, mantener presionado para hablar
  const baja = e => {
    if (e.button) return; const s = st.current, x0 = e.clientX, y0 = e.clientY, sx = s.x, sy = s.y; let movio = false, largo = false; const orb = e.currentTarget; try { orb.setPointerCapture(e.pointerId); } catch (x) { }
    const espera = setTimeout(() => { if (movio) return; largo = true; try { navigator.vibrate && navigator.vibrate(18); } catch (x) { } setGlobo(null); callar(); if (puedeOir) conversar(); else abrir(); }, 420);
    const mueve = ev => { const dx = ev.clientX - x0, dy = ev.clientY - y0; if (!movio && Math.hypot(dx, dy) > 7) { movio = true; s.arr = true; clearTimeout(espera); el.current.classList.add("arrastra"); setGlobo(null); } if (movio) poner(Math.min(innerWidth - S - 4, Math.max(4, sx + dx)), Math.min(innerHeight - S - 4, Math.max(50, sy + dy))); };
    const sube = () => {
      clearTimeout(espera); orb.removeEventListener("pointermove", mueve); orb.removeEventListener("pointerup", sube); orb.removeEventListener("pointercancel", sube); el.current && el.current.classList.remove("arrastra"); s.arr = false;
      if (movio) { s.lado = s.x + S / 2 > innerWidth / 2 ? "der" : "izq"; const l = limites(); gusto("lado", s.lado); gusto("alto", Math.round(Math.min(1, Math.max(0, (s.y - l.arriba) / Math.max(1, l.abajo - l.arriba))) * 100) / 100); if (!gustos().sigue) acomodar(true); return; }
      if (largo) { return; } if (estado.oyendo) { terminarDeOir(); return; } const o = orb.querySelector(".orbe"); if (o) { o.classList.add("guina"); setTimeout(() => o.classList.remove("guina"), 420); } setTimeout(() => abrir(), quieto() ? 0 : 150);
    };
    orb.addEventListener("pointermove", mueve); orb.addEventListener("pointerup", sube); orb.addEventListener("pointercancel", sube);
  };
  const abrir = (que = {}) => { setGlobo(null); if (!Panel) import("./friday.js").then(m => { setPanel(() => m.default); setAbierto(que); }).catch(() => setGlobo({ texto: "No pude abrirme. Revisa tu internet e inténtalo otra vez." })); else setAbierto(que); };
  abre.current = abrir; const cerrar = () => { setAbierto(null); document.documentElement.removeAttribute("data-friday"); setTimeout(() => acomodar(true), 30); };

  // ---- avisos: una cosa a la vez
  const mostrar = (g, ms = 12000) => { clearTimeout(reloj.current); ultimo.current = Date.now(); setGlobo(g); if (g.animo) animo(g.animo, 4000); if (ms) reloj.current = setTimeout(() => setGlobo(x => (x === g ? null : x)), ms); };
  const vigila = useRef(); vigila.current = () => {
    if (!gustos().avisa || abre.current.abierta || globo || escribiendo() || ocupado() || estado.oyendo || estado.pensando || Date.now() - ultimo.current < 25000) return; let l = []; try { l = loQueToca(); } catch (e) { return; }
    const x = l.find(y => y.avisa && !visto(y.k)); if (!x) return; marcar(x.k); mostrar({ texto: x.t, sub: x.d, acciones: x.a, i: x.i, animo: x.p >= 95 ? "alerta" : "" }, 16000);
  };
  abre.current.abierta = !!abierto;
  useEffect(() => {
    // al abrir la app: saluda una vez y da por vistos los avisos viejos (menos lo que tiene hora), para no soltar todo junto
    let hola = false; try { hola = sessionStorage.getItem("autocare.fridayHola") !== "1"; sessionStorage.setItem("autocare.fridayHola", "1"); } catch (e) { }
    vestir();
    // el celular pide menos movimiento y nadie ha elegido todavía: se pregunta una sola vez (antes simplemente no se veía ninguna animación)
    let elegido = true; try { elegido = !!localStorage.getItem("autocare.mov"); } catch (e) { }
    const pregunta = !elegido && pideCalma() && !gusto("movPreg");
    const t1 = setTimeout(() => { if (pregunta && !ocupado()) { gusto("movPreg", true); mostrar({ texto: "¿Prendo mis animaciones?", sub: "Tu equipo tiene «Reducir movimiento», por eso no las ves.", acciones: [{ n: "Sí, préndelas", primario: true, di: "prende las animaciones" }, { n: "Así está bien", f: async () => { await moverse(false); return { quieta: true }; } }] }, 40000); return; }
      if (!hola || ocupado() || escribiendo()) return; let l = []; try { l = loQueToca(); } catch (e) { } const x = l.find(y => y.avisa && !visto(y.k)) || (l[0] && l[0].p >= 90 ? l[0] : null); l.filter(y => y.avisa && !/^(cita|tarea):/.test(y.k)).forEach(y => marcar(y.k)); if (x) { marcar(x.k); mostrar({ texto: x.t, sub: x.d, acciones: x.a, i: x.i }, 15000); } else mostrar({ texto: saludoCorto(), acciones: [{ n: "¿Qué hago ahora?", di: "¿qué hago ahora?" }] }, 9000); }, 2600);
    const t2 = setInterval(() => vigila.current(), 15000), t3 = setTimeout(() => clima().catch(() => { }), 6000); oirNombre();
    const nota = () => setTimeout(() => vigila.current(), 1200), quitar = D.suscribir ? D.suscribir(nota) : null;
    // en el celular, mientras escribes en un formulario se aparta
    const foco = () => setOculta(esMovil() && escribiendo()); addEventListener("focusin", foco); const sale = () => setTimeout(foco, 120); addEventListener("focusout", sale);
    return () => { clearTimeout(t1); clearInterval(t2); clearTimeout(t3); quitar && quitar(); removeEventListener("focusin", foco); removeEventListener("focusout", sale); };
  }, []);
  // en el celular su aviso tapa lo de abajo: si sigues bajando la pantalla, se cierra solo
  useEffect(() => { if (!globo || !esMovil()) return; const y0 = scrollY, f = () => { if (Math.abs(scrollY - y0) > 130) { clearTimeout(reloj.current); setGlobo(null); } }; addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, [globo]);
  // se duerme si pasan 5 minutos sin que nadie la mire, y despierta con el primer movimiento
  useEffect(() => { let t = 0; const dormir = () => { if (animoActual === "tranquila" && !estado.oyendo) animo("duerme"); }, viva = () => { clearTimeout(t); t = setTimeout(dormir, 300000); if (animoActual === "duerme") animo("tranquila"); }; mira.subs.add(viva); viva(); return () => { clearTimeout(t); mira.subs.delete(viva); }; }, []);
  // ---- lo que pasa en el resto de FRIDAY
  useEffect(() => alOir((k, x) => {
    if (k === "respuesta" && !abre.current.abierta && !salioRef.current) { const r = x.rs[x.rs.length - 1], mas = x.rs.length > 1 || (r.filas || []).length || (r.lista || []).length || r.tarjeta || r.mensaje || r.grupos || r.largo || r.comp || r.pasos; if (r.comp) { setTimeout(() => abre.current({}), 60); return; } mostrar({ r, texto: r.texto || (r.largo || "").slice(0, 170) + ((r.largo || "").length > 170 ? "…" : ""), sub: r.sub, tarjeta: r.tarjeta, opciones: r.opciones, acciones: r.acciones, mas, lista: r.lista, filas: r.filas }, r.acciones || r.opciones ? 30000 : 9000); }
    else if (k === "tiempoListo") { mostrar({ texto: x.n ? `¡Listo! ${x.n}` : "¡Tiempo cumplido!", sub: "Terminó el temporizador.", i: "timer", animo: "alerta", acciones: [{ n: "Ya lo vi", f: () => ({ quieta: true }) }, { n: "5 minutos más", di: "temporizador de 5 minutos" + (x.n ? " para " + x.n : "") }] }, 60000); import("./friday-voz.js").then(m => m.hablar(x.n ? `Listo: ${x.n}` : "Tiempo cumplido", { meHablaste: true })); }
    else if (k === "meLlamaste") { sonar && 0; x.orden ? enviar(x.orden, { voz: true }) : conversar(); }
    else if (k === "cerrar") cerrar();
    else if (k === "escuchar") setTimeout(conversar, 250); else if (k === "abrir") abre.current(x); else if (k === "ajustes" && !abre.current.abierta) abre.current({ ajustes: true });
    else if (k === "fuera") import("./friday-ventana.js").then(m => m.abrirVentana()).then(ok => { if (ok === "no") mostrar({ texto: "En este navegador no puedo salir a la pantalla.", sub: "Funciona en la laptop, con Chrome o Edge." }); }).catch(() => mostrar({ texto: "Toca aquí para que salga", acciones: [{ n: "Salir a la pantalla", primario: true, f: () => import("./friday-ventana.js").then(m => m.abrirVentana()).then(() => ({ quieta: true })) }] }, 20000));
    else if (k === "ventana") { salioRef.current = x.si; setSalio(x.si); }
    if (["hilo", "parcial", "tiempo", "tictac", "gusto", "animo", "nombre", "cerebro", "clima"].includes(k)) pinta(n => n + 1);
  }), []);
  const salioRef = useRef(false);
  useEffect(() => { const f = e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") { e.preventDefault(); abre.current.abierta ? cerrar() : abre.current({}); } }; addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, []);

  const s = siguienteCita(), tm = T.slice().sort((a, b) => a.fin - b.fin)[0], G = estado.oyendo ? { oye: true, texto: estado.parcial || "Te escucho…" } : estado.pensando && !abierto ? { piensa: true, texto: "Pensando…" } : globo;
  const usar = a => { const g = globo; clearTimeout(reloj.current); setGlobo(null); tocar(g && g.r, a); };
  return html`<div class=${clases("fc", abierto && "dentro", oculta && "aparte", salio && "fuera", estado.oyendo && "oyendo")} ref=${el} data-lado="der" data-alto="abajo">
      ${G && !abierto && html`<div class=${clases("fc-globo", G.oye && "oye", G.animo === "alerta" && "alerta")} role="status">
        ${!G.oye && !G.piensa && html`<button type="button" class="fc-x" aria-label="Cerrar el aviso" onClick=${() => { clearTimeout(reloj.current); setGlobo(null); callar(); }}><${Icono} n="x" t=${15} /></button>`}
        <p class=${clases("fc-t", (G.piensa || G.oye) && "fc-espera")} onClick=${() => G.mas && abrir()}>${G.piensa ? (estado.escribiendo ? html`<span class="cg-escribe" aria-hidden="true"><i></i><i></i><i></i></span>Escribiendo…` : html`<span class="cg-orbita" aria-hidden="true"><i></i><i></i></span><span class="cg-texto">${G.texto}</span>`) : G.oye ? html`<span class="cg-eco" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span>${G.texto}</span>` : G.texto}</p>${G.sub && html`<p class="fc-s">${G.sub}</p>`}
        ${G.tarjeta && html`<p class="fc-s">${[G.tarjeta.t, ...G.tarjeta.l.slice(0, 3).map(x => x[1]), G.tarjeta.total].filter(Boolean).join(" · ")}</p>`}
        ${G.lista && html`<ul class="fc-l">${G.lista.slice(0, 3).map(x => html`<li>${x}</li>`)}</ul>`}
        ${G.filas && G.filas.length > 0 && html`<ul class="fc-l">${G.filas.slice(0, 3).map(x => html`<li>${x.t}</li>`)}</ul>`}
        ${G.opciones && G.opciones.length > 0 && html`<div class="fc-a">${G.opciones.slice(0, 4).map(o => html`<button type="button" class="fc-b" onClick=${() => { setGlobo(null); elegir(G.r || {}, o); }}>${o.n || o}</button>`)}</div>`}
        ${(G.acciones || G.mas) && html`<div class="fc-a">${(G.acciones || []).filter(Boolean).slice(0, 2).map(a => html`<button type="button" class=${clases("fc-b", a.primario && "p", a.peligro && "r")} onClick=${() => usar(a)}>${a.n}</button>`)}${G.mas && html`<button type="button" class="fc-b" onClick=${() => abrir()}>Ver todo</button>`}</div>`}
      </div>`}
      <button type="button" class="fc-orbe" onPointerDown=${baja} onKeyDown=${e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrir(); } }} onContextMenu=${e => e.preventDefault()} title="FRIDAY: toca para abrir, mantén presionado para hablar" aria-label=${"Abrir FRIDAY, tu asistente" + (cuenta ? ": " + plural(cuenta, "pendiente atrasado", "pendientes atrasados") : "")}>
        <${Orbe} t=${S} progreso=${tm ? 1 - Math.max(0, (tm.fin - Date.now()) / (tm.fin - tm.ini)) : avanceDia()} alerta=${urg} />
        ${tm ? html`<span class="fc-tiempo">${queda(tm)}</span>` : cuenta > 0 && html`<span class="cuenta">${cuenta > 9 ? "9+" : cuenta}</span>`}
        ${gustos().siempre && html`<span class="fc-oreja" title="Atenta a su nombre"></span>`}
      </button>
    </div>
    ${abierto && Panel && html`<${Panel} cerrar=${cerrar} pedido=${abierto} siguiente=${s} />`}`;
}
export { jefe, decir };
