// AUTOCARE · FRIDAY: su cuerpo. El logo de AUTOCARE, vivo.
//  · Mira: el punto de luz y la inclinación siguen a tu mouse o a tu dedo.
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

const quieto = () => document.documentElement.dataset.mov === "suave";
const LIMA = "#D0FF14", AMBAR = "#FFB020";
// ---------------------------------------------------------------- la mirada: un solo oyente para todos los logos
const mira = { x: innerWidth / 2, y: innerHeight / 2, en: 0, subs: new Set() };
const mover = e => { mira.x = e.clientX; mira.y = e.clientY; mira.en = performance.now(); mira.subs.forEach(f => f()); };
addEventListener("pointermove", mover, { passive: true }); addEventListener("pointerdown", mover, { passive: true });

export const Emblema = () => html`<svg class="orbe-marca" viewBox="22 18 406 353" aria-hidden="true"><path class="b" fill-rule="evenodd" d="M422 24L165 173L252 350L313 314L422 93Z M348 124L230 192L273 277L318 190Z" /><path class="b" d="M28 24L28 93L138 315L222 363L101 124L114 128L160 154L212 125Z" /><path class="v" d="M102 124L225 365L239 357L230 338L110 134L109 127Z M347 125L342 129L265 261L273 276Z" /></svg>`;

/** El logo vivo. t: tamaño de la esfera; progreso: 0 a 1 (los pendientes del día); alerta: aro ámbar; win: ventana donde vive. */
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
      if (est !== "piensa") { g.fillStyle = col; g.shadowColor = col; g.shadowBlur = est === "duerme" ? 0 : t * .16; g.globalAlpha = est === "duerme" ? .4 : 1; g.beginPath(); g.arc(m + Math.cos(ang) * R, m + Math.sin(ang) * R, t * .05, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0; g.globalAlpha = 1; }
      if (esfera.current) esfera.current.style.transform = quieto() ? "" : `rotateX(${(-iy).toFixed(1)}deg) rotateY(${ix.toFixed(1)}deg)`;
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
    return () => { vivo = false; fuera(); mira.subs.delete(despierta); Orbe.toques.delete(despierta); if (raf) win.cancelAnimationFrame(raf); };
  }, [t, win]);
  useEffect(() => { Orbe.toques && Orbe.toques.forEach(f => f()); }, [progreso, alerta]);
  return html`<span class="orbe" data-animo=${a} ref=${caja} style=${{ "--t": t + "px" }}><canvas ref=${lienzo} aria-hidden="true"></canvas><span class="orbe-giro"><span class="orbe-esfera" ref=${esfera}><${Emblema} /></span></span></span>`;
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
const ocupado = () => !!document.querySelector(".velo, .hoja, .dialogo, .paleta, .visor, #intro, #candado") || document.hidden;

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
      if (largo) { return; } if (estado.oyendo) { terminarDeOir(); return; } abrir();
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
    const t1 = setTimeout(() => { if (!hola || ocupado() || escribiendo()) return; let l = []; try { l = loQueToca(); } catch (e) { } const x = l.find(y => y.avisa && !visto(y.k)) || (l[0] && l[0].p >= 90 ? l[0] : null); l.filter(y => y.avisa && !/^(cita|tarea):/.test(y.k)).forEach(y => marcar(y.k)); if (x) { marcar(x.k); mostrar({ texto: x.t, sub: x.d, acciones: x.a, i: x.i }, 15000); } else mostrar({ texto: saludoCorto(), acciones: [{ n: "¿Qué hago ahora?", di: "¿qué hago ahora?" }] }, 9000); }, 2600);
    const t2 = setInterval(() => vigila.current(), 15000), t3 = setTimeout(() => clima().catch(() => { }), 6000); oirNombre();
    const nota = () => setTimeout(() => vigila.current(), 1200), quitar = D.suscribir ? D.suscribir(nota) : null;
    // en el celular, mientras escribes en un formulario se aparta
    const foco = () => setOculta(esMovil() && escribiendo()); addEventListener("focusin", foco); const sale = () => setTimeout(foco, 120); addEventListener("focusout", sale);
    return () => { clearTimeout(t1); clearInterval(t2); clearTimeout(t3); quitar && quitar(); removeEventListener("focusin", foco); removeEventListener("focusout", sale); };
  }, []);
  // se duerme si pasan 5 minutos sin que nadie la mire, y despierta con el primer movimiento
  useEffect(() => { let t = 0; const dormir = () => { if (animoActual === "tranquila" && !estado.oyendo) animo("duerme"); }, viva = () => { clearTimeout(t); t = setTimeout(dormir, 300000); if (animoActual === "duerme") animo("tranquila"); }; mira.subs.add(viva); viva(); return () => { clearTimeout(t); mira.subs.delete(viva); }; }, []);
  // ---- lo que pasa en el resto de FRIDAY
  useEffect(() => alOir((k, x) => {
    if (k === "respuesta" && !abre.current.abierta && !salioRef.current) { const r = x.rs[x.rs.length - 1], mas = x.rs.length > 1 || (r.filas || []).length || (r.lista || []).length || r.tarjeta || r.mensaje || r.grupos; mostrar({ r, texto: r.texto, sub: r.sub, tarjeta: r.tarjeta, opciones: r.opciones, acciones: r.acciones, mas, lista: r.lista, filas: r.filas }, r.acciones || r.opciones ? 30000 : 9000); }
    else if (k === "tiempoListo") { mostrar({ texto: x.n ? `¡Listo! ${x.n}` : "¡Tiempo cumplido!", sub: "Terminó el temporizador.", i: "timer", animo: "alerta", acciones: [{ n: "Ya lo vi", f: () => ({ quieta: true }) }, { n: "5 minutos más", di: "temporizador de 5 minutos" + (x.n ? " para " + x.n : "") }] }, 60000); import("./friday-voz.js").then(m => m.hablar(x.n ? `Listo: ${x.n}` : "Tiempo cumplido", { meHablaste: true })); }
    else if (k === "meLlamaste") { sonar && 0; x.orden ? enviar(x.orden, { voz: true }) : conversar(); }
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
