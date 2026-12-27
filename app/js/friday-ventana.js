// AUTOCARE · FRIDAY fuera del navegador: una ventanita que se queda encima de todo en la laptop (Document Picture-in-Picture,
// Chrome y Edge). Muestra lo que sigue, los temporizadores y la última respuesta, y le puedes hablar o escribir ahí mismo.
import { html, render, useState, useEffect, useRef } from "../vendor/preact-htm.js";
import * as D from "./datos.js";
import { Icono } from "./ui.js";
import { clases } from "./util.js";
import { alOir, decir, animoActual, jefe, saludoHora, gustos, misAtrasadas } from "./friday-base.js";
import { HILO, estado, enviar, tocar, elegir, conversar, terminarDeOir, ultima } from "./friday-hilo.js";
import { loQueToca, tiempos, queda } from "./friday-mas.js";
import { puedeOir } from "./friday-voz.js";
import { Orbe, avanceDia } from "./friday-cuerpo.js";

export async function abrirVentana() {
  const p = window.documentPictureInPicture; if (!p) return "no"; if (p.window) { try { p.window.focus(); } catch (e) { } return "ya"; }
  const w = await p.requestWindow({ width: 330, height: 430 }), d = w.document, r = document.documentElement;
  // los estilos se copian (no se vuelven a pedir): así aparece vestida desde el primer instante y también sin internet
  Array.from(document.styleSheets).forEach(h => { let t = ""; try { t = Array.from(h.cssRules).map(x => x.cssText).join("\n"); } catch (e) { return; } const base = h.href || document.baseURI, e = d.createElement("style"); e.textContent = t.replace(/url\("?([^")]+)"?\)/g, (m, u) => (/^(data|https?|blob):/.test(u) ? m : `url("${new URL(u, base).href}")`)); d.head.appendChild(e); });
  d.documentElement.lang = "es"; d.title = "FRIDAY"; ["tema", "mov"].forEach(k => { if (r.dataset[k]) d.documentElement.dataset[k] = r.dataset[k]; });
  const c = d.createElement("div"); c.className = "fv-raiz"; d.body.className = "fv-cuerpo"; d.body.appendChild(c); render(html`<${Ventana} win=${w} />`, c); decir("ventana", { si: true });
  // con la app detrás de otras ventanas, que igual se entere de las reservas nuevas
  const t = setInterval(() => { if (document.hidden && D.traerSeguro) D.traerSeguro(); }, 60000);
  w.addEventListener("pagehide", () => { clearInterval(t); render(null, c); decir("ventana", { si: false }); }, { once: true }); return "ok";
}
function Ventana({ win }) {
  const [, rep] = useState(0), [v, setV] = useState(""), fin = useRef(); useEffect(() => { const a = alOir(() => rep(n => n + 1)), b = D.suscribir(() => rep(n => n + 1)), c = win.setInterval(() => rep(n => n + 1), 30000); return () => { a(); b(); win.clearInterval(c); }; }, []);
  let l = []; try { l = loQueToca(); } catch (e) { } const x = l[0], r = HILO.length ? ultima() : null, T = tiempos(), at = misAtrasadas(), acc = ((r ? r.acciones : x && x.a) || []).filter(Boolean).slice(0, 3);
  useEffect(() => { fin.current && fin.current.scrollTo(0, 0); }, [HILO.length]);
  const mandar = e => { e.preventDefault(); const t = v.trim(); if (t) { setV(""); enviar(t); } }, A = { oye: "Te escucho", piensa: "Pensando", habla: "Hablando", feliz: "Listo", alerta: "Ojo" }[animoActual];
  return html`<div class="fv"><header><${Orbe} t=${64} progreso=${avanceDia()} win=${win} /><div><b>FRIDAY</b><span>${A || (at ? `${at} ${at === 1 ? "pendiente atrasado" : "pendientes atrasados"}` : `${saludoHora()}, ${jefe()}`)}</span></div></header>
    ${T.length > 0 && html`<div class="fp-tiempos">${T.map(t => html`<div><${Icono} n="timer" t=${16} /><b>${queda(t)}</b><span>${t.n || ""}</span></div>`)}</div>`}
    <div class="fv-medio" ref=${fin}>${estado.oyendo ? html`<p class="fv-t fc-espera"><span class="cg-eco" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span>${estado.parcial || "Te escucho…"}</span></p>` : estado.pensando ? html`<p class="fv-t fc-espera"><span class="cg-orbita" aria-hidden="true"><i></i><i></i></span><span class="cg-texto">Pensando…</span></p>` : r ? html`${r.tarjeta && html`<p class="fv-f"><b>${r.tarjeta.t}${r.tarjeta.total ? " · " + r.tarjeta.total : ""}</b>${r.tarjeta.l.slice(0, 3).map(y => html`<span>${y[1]}</span>`)}</p>`}${r.texto && html`<p class="fv-t">${r.texto}</p>`}${r.largo && html`<p class="fp-l">${r.largo}</p>`}${r.sub && !r.tarjeta && html`<p class="fv-s">${r.sub}</p>`}${(r.lista || []).slice(0, 5).map(y => html`<p class="fv-s">${y}</p>`)}${(r.filas || []).slice(0, 5).map(y => html`<p class="fv-f"><b>${y.t}</b>${y.d && html`<span>${y.d}</span>`}</p>`)}` : html`<p class="fv-t">${x ? x.t : `Todo al día, ${jefe()}.`}</p>${x && x.d && html`<p class="fv-s">${x.d}</p>`}`}
      ${acc.length > 0 && !estado.oyendo && html`<div class="fp-acc">${acc.map(a => html`<button type="button" class=${clases("fp-b", a.primario && "p")} onClick=${() => tocar(r, a)}>${a.n}</button>`)}</div>`}
      ${r && r.opciones && html`<div class="fp-chips">${r.opciones.slice(0, 5).map(o => html`<button type="button" class="fp-chip" onClick=${() => elegir(r, o)}>${o.n || o}</button>`)}</div>`}</div>
    <form class="fp-entrada" onSubmit=${mandar}>${puedeOir && html`<button type="button" class=${clases("fp-mic", estado.oyendo && "oye cg-pulso")} aria-label="Hablarle a FRIDAY" onClick=${() => (estado.oyendo ? terminarDeOir() : conversar())}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" /><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3" /></svg></button>`}<input value=${v} onInput=${e => setV(e.currentTarget.value)} placeholder="Pídeme algo…" aria-label="Escríbele a FRIDAY" /></form></div>`;
}
export { gustos };
