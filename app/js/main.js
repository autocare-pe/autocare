// AUTOCARE · arranque
import { html, render, useState, useEffect } from "../vendor/preact-htm.js";
import * as D from "./datos.js";
import { token, urlServidor, cuandoTermineSesion, fijarToken } from "./api.js";
import { aviso, Capas, Hoja, Boton, capaExtra } from "./ui.js";
import * as Candado from "./candado.js";

// Lo primero de todo: enterarse si llegó otra versión. Antes se escuchaba recién al terminar de cargar, y si el cambio ocurría
// justo antes, la pantalla se quedaba con la versión vieja hasta la próxima apertura.
let recargado = false;
const recargar = () => {
  if (recargado) return; recargado = true;
  // si la versión nueva llegó mientras corría la entrada, que al recargar se vea completa (y no cortada dos veces)
  try { if (performance.now() < 15000) sessionStorage.setItem("autocare.introCompleta", "1"); } catch (e) { }
  location.reload();
};
const SW = "serviceWorker" in navigator && location.protocol === "https:" ? navigator.serviceWorker : null, teniaControl = !!(SW && SW.controller);
if (SW) SW.addEventListener("controllerchange", () => { if (teniaControl) recargar(); });
// Y por si aun así quedara desfasada: compara la versión de esta página con la que guardó el equipo, y se recarga una sola vez
async function versionAlDia() {
  try {
    const mia = document.documentElement.dataset.version || "", ks = (await caches.keys()).filter(k => k.startsWith("autocare-"));
    if (!SW || !SW.controller || !mia || ks.length !== 1 || ks[0] === "autocare-" + mia || sessionStorage.getItem("autocare.recarga") === ks[0]) return;
    sessionStorage.setItem("autocare.recarga", ks[0]); recargar();
  } catch (e) { }
}

const LS_TEMA = "autocare.tema";
export function aplicarTema(t) {
  try { if (t) localStorage.setItem(LS_TEMA, t); t = localStorage.getItem(LS_TEMA) || "oscuro"; } catch (e) { t = t || "oscuro"; }
  const claro = t === "claro" || (t === "auto" && matchMedia("(prefers-color-scheme: light)").matches);
  document.documentElement.dataset.tema = claro ? "claro" : "oscuro";
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = claro ? "#EFEFEC" : "#000000";
}
aplicarTema();
// Movimiento: «auto» sigue a «Reducir movimiento» del celular; «completo» o «suave» lo elige cada uno (Mi cuenta)
export function aplicarMov(v) {
  try { if (v) localStorage.setItem("autocare.mov", v); v = localStorage.getItem("autocare.mov") || "auto"; } catch (e) { v = v || "auto"; }
  document.documentElement.dataset.mov = v === "suave" || (v === "auto" && matchMedia("(prefers-reduced-motion: reduce)").matches) ? "suave" : "completo";
}
if (!document.documentElement.dataset.mov) aplicarMov();

let forzar = () => { };
// «borrar»: a este equipo le quitaron el acceso desde otro (celular perdido): no queda nada guardado aquí
cuandoTermineSesion(borrar => { fijarToken(""); if (borrar) D.borrarTodo().finally(() => location.reload()); else forzar(); });
D.cuandoRechace((op, msg) => aviso("No se guardó un cambio: " + msg, { error: true, duracion: 8000 }));
// Arreglos únicos: uno solo va como aviso; varios juntos, en una hoja con la lista, para leerla con calma
D.cuandoMigre(l => {
  l = [].concat(l).filter(Boolean);
  if (l.length < 2) { if (l[0]) aviso(l[0], { icono: "sparkles", duracion: 9000 }); return; }
  const cerrar = () => capaExtra(null);
  capaExtra(html`<${Hoja} titulo="Listo: la app se puso al día" sub="Lo hizo sola, una sola vez" cerrar=${cerrar} pie=${html`<${Boton} tipo="primario" onClick=${cerrar}>Entendido<//>`}>
    <ul class="lista-cambios">${l.map(t => html`<li>${t}</li>`)}</ul><//>`);
});

function Raiz() {
  const [, set] = useState(0);
  const [app, setApp] = useState(null);
  forzar = () => set(x => x + 1);
  D.useDatos();
  const dentro = !!token() && !!D.yo() && D.estado.cargado && !!urlServidor();
  useEffect(() => {
    if (dentro) { D.arrancarSync(); if (!app) import("./app.js").then(m => setApp(() => m.App)); }
  }, [dentro]);
  // la entrada con el logo termina cuando ya hay algo real que mostrar (la app o la pantalla de ingreso)
  useEffect(() => { if (!dentro || app) requestAnimationFrame(() => window.introListo && window.introListo()); }, [dentro, !!app]);
  if (!dentro) return html`<${Entrada} listo=${() => set(x => x + 1)} />`;
  return app ? html`<${app} />` : html`<div class="entrada-pantalla"><span class="nota">Abriendo…</span></div>`;
}
let Entrada = () => null;

(async function () {
  await D.iniciar();
  if (Candado.activo() && token() && D.yo()) { requestAnimationFrame(() => window.introListo && window.introListo()); await Candado.alAbrir(); }
  Entrada = (await import("./vistas/entrada.js")).default;
  render(html`<${Raiz} />`, document.getElementById("app"));
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    try {
      const reg = await navigator.serviceWorker.register("sw.js");
      // Actualizarse sola, sin que nadie tenga que acordarse (antes había que tocar «Actualizar» a tiempo; en la laptop casi nunca pasaba):
      // · recién abierta (primeros 10 s, sin haber tocado nada): se cambia de inmediato, tapada por la entrada con el logo;
      // · si te vas a otra app o pestaña y no hay un formulario abierto: se cambia mientras no miras;
      // · si estás en medio de algo: aviso que se queda hasta que lo toques.
      let toco = false; ["pointerdown", "keydown"].forEach(ev => addEventListener(ev, () => { toco = true; }, { once: true, capture: true }));
      const libre = () => !document.querySelector(".hoja-cab, .dialogo, .velo");
      const aplicar = w => w && w.postMessage("activar");
      const nueva = w => {
        if (!toco && performance.now() < 10000 && libre()) return aplicar(w);
        aviso("Hay una versión nueva de la app.", { duracion: 600000, icono: "sparkles", accion: { n: "Actualizar", f: () => aplicar(w) } });
      };
      if (reg.waiting) nueva(reg.waiting);
      reg.addEventListener("updatefound", () => { const w = reg.installing; w && w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) nueva(w); }); });
      versionAlDia();
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") { if (reg.waiting && libre()) aplicar(reg.waiting); }
        else { reg.update().catch(() => { }); versionAlDia(); }
      });
    } catch (e) { console.warn(e); }
  }
})();
export { Capas };
