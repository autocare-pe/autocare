// AUTOCARE · Seguridad: la revisión de los 19 puntos, quién tiene la app abierta, el bloqueo con huella, los respaldos y lo que solo tú puedes hacer
import { html, useState, useEffect } from "../../vendor/preact-htm.js";
import * as D from "../datos.js";
import { api, aparato } from "../api.js";
import { ir } from "../app.js";
import * as C from "../candado.js";
import { Boton, BotonAccion, Interruptor, Segmentos, Bloque, Fila, AvisoLinea, Icono, Insignia, menu, confirmar, aviso, Esqueleto } from "../ui.js";
import { fechaHora, hoy, isoDe, horaDe, descargar, relativa, plural } from "../util.js";

const hace = ms => { if (!ms) return "sin fecha"; const m = Math.round((Date.now() - ms) / 60000); return m < 3 ? "ahora" : m < 60 ? `hace ${m} min` : m < 600 ? `hace ${Math.round(m / 60)} h` : isoDe(ms) === hoy() ? "hoy a las " + horaDe(ms) : m < 2880 ? "ayer" : `hace ${Math.round(m / 1440)} días`; };
const esCelular = t => /iphone|android|ipad|sm-|moto|redmi|poco|xiaomi|galaxy|app instalada/i.test(t) && !/mac|windows/i.test(t);
// Lo que protege las cuentas donde vive el negocio. No se puede hacer por ti: piden tu celular y tu clave.
const CUENTAS = [
  { k: "google", n: "Google", d: "La más importante: ahí están tu hoja, tus fotos y el correo que recupera todo lo demás.", u: "https://myaccount.google.com/signinoptions/twosv" },
  { k: "instagram", n: "Instagram y Facebook", d: "Si te las quitan, pierdes tus seguidores y tus mensajes.", u: "https://accountscenter.instagram.com/password_and_security/two_factor/" },
  { k: "whatsapp", n: "WhatsApp Business", d: "En el celular: Ajustes → Cuenta → Verificación en dos pasos. Es un PIN de 6 números.", u: "" },
  { k: "cloudflare", n: "Cloudflare", d: "Desde ahí se publica tu web.", u: "https://dash.cloudflare.com/profile/authentication" },
  { k: "github", n: "GitHub", d: "Ahí vive el código de la web y la app.", u: "https://github.com/settings/security" },
  { k: "tiktok", n: "TikTok", d: "En el celular: Configuración → Seguridad → Verificación en 2 pasos.", u: "" }];

// ---- la revisión de los 19 puntos. La hace el servidor (y GitHub, la parte del código): aquí solo se cuenta en simple.
const GRUPOS = [
  { t: "Tus claves", i: "lock", l: ["api", "env", "claves", "git"] },
  { t: "Quién entra", i: "fingerprint", l: ["admin", "login", "datos", "endpoints"] },
  { t: "Lo que llega de afuera", i: "inbox", l: ["formularios", "xss", "limites", "cors"] },
  { t: "La web por dentro", i: "globe", l: ["cabeceras", "debug", "archivos", "aldia"] },
  { t: "Orden y copias", i: "database-backup", l: ["limpieza", "base", "auditoria"] }];
// en simple, y entre paréntesis como lo llaman los que saben: así lo encuentras si lo buscas
const PUNTO = { api: ["Claves escritas en el código", "claves API"], env: ["Archivo de claves", ".env"], claves: ["Claves de tu equipo", "contraseñas"], git: ["Historial del código", "Git"],
  admin: ["La app, fuera de la vista", "panel admin"], login: ["La entrada", "login"], datos: ["Cada cliente ve solo lo suyo", "permisos"], endpoints: ["Las puertas internas", "endpoints"],
  formularios: ["Los formularios", "validación"], xss: ["Código escondido en un texto", "XSS"], limites: ["Freno a los abusos", "límites"], cors: ["Otras páginas", "CORS"],
  cabeceras: ["Protecciones del navegador", "cabeceras"], debug: ["Mensajes de prueba", "debug"], archivos: ["Archivos de trabajo", "archivos expuestos"], aldia: ["Piezas de otros autores", "dependencias"],
  limpieza: ["Equipos y archivos de sobra", "limpieza"], base: ["Tu hoja y tus copias", "base de datos"], auditoria: ["La revisión de cada día", "auditoría"] };
const ORDEN = GRUPOS.flatMap(g => g.l), N = ORDEN.length;
const cuandoRev = ms => (isoDe(ms) === hoy() ? "hoy" : hace(ms) === "ayer" ? "ayer" : hace(ms)) + (Date.now() - ms < 2 * 86400000 ? " a las " + horaDe(ms) : "");

function Anillo19({ de, bien, corre }) {
  return html`<div class=${"rv-anillo" + (corre ? " corre" : "")} role="img" aria-label=${bien + " de " + N + " puntos bien"}><svg viewBox="0 0 100 100" aria-hidden="true">${ORDEN.map((k, i) => html`<circle key=${k} cx="50" cy="50" r="43" pathLength=${N} class=${"rv-seg " + (corre ? "" : de(k))} style=${`stroke-dashoffset:${-i};transition-delay:${corre ? 0 : i * 38}ms;animation-delay:${i * 60}ms`} />`)}</svg><span><b>${corre ? "…" : bien}</b><small>${corre ? "revisando" : "de " + N}</small></span></div>`;
}
function Punto({ k, x }) {
  const ok = x ? x.ok : null, [n, tec] = PUNTO[k];
  return html`<li class=${"rv-punto " + (ok === 1 ? "si" : ok === 0 ? "no" : "sin")}><${Icono} n=${ok === 1 ? "check" : ok === 0 ? "triangle-alert" : "minus"} /><div><b>${n}</b> <i>${tec}</i><p>${x ? x.d : "Todavía no se mira."}</p></div></li>`;
}
function Revision({ r, falta, alHacer }) {
  const [corre, setCorre] = useState(false), [err, setErr] = useState("");
  const P = {}; ((r && r.puntos) || []).forEach(x => { P[x.k] = x; });
  const bien = ORDEN.filter(k => P[k] && P[k].ok === 1).length, mal = ORDEN.filter(k => P[k] && P[k].ok === 0), sin = r ? N - bien - mal.length : 0, de = k => (P[k] ? (P[k].ok === 1 ? "si" : P[k].ok === 0 ? "no" : "") : "");
  const hacer = async () => { setCorre(true); setErr(""); try { alHacer((await api("revision", { ahora: true }, { espera: 150000 })).revision); } catch (e) { setErr(e.message); } finally { setCorre(false); } };
  return html`<${Bloque} clase="seg rv" titulo="Revisión de seguridad" sub="Tu página, tu app y tu servidor. Se repite sola cada mañana y te avisa solo si algo falla.">
    <div class="panel rv-caja">
      <div class="rv-cab"><${Anillo19} de=${de} bien=${bien} corre=${corre} />
        <div role="status"><h3>${corre ? "Tocando cada puerta…" : falta ? "Falta actualizar tu servidor" : !r ? "Lista para empezar" : mal.length ? (mal.length === 1 ? "1 punto necesita tu atención" : mal.length + " puntos necesitan tu atención") : sin ? "Todo lo que pude mirar está bien" : "Todo en orden"}</h3>
          <p class="nota">${corre ? "Tarda unos segundos." : falta ? "La revisión empieza cuando tu servidor de Google tenga la versión 3.6." : !r ? "La primera sale mañana temprano, o tócala ahora." : `Revisado ${cuandoRev(r.en)}.${sin && !corre ? ` ${plural(sin, "punto")} no se ${sin === 1 ? "pudo" : "pudieron"} mirar esta vez.` : ""}`}</p>
          ${!falta && html`<${Boton} chico icono="refresh-cw" cargando=${corre} onClick=${hacer}>Revisar ahora<//>`}</div></div>
      ${err && html`<${AvisoLinea} c="rojo" icono="circle-alert">${err}<//>`}
      ${!corre && mal.length > 0 && html`<ul class="rv-lista rv-mal">${mal.map(k => html`<${Punto} key=${k} k=${k} x=${P[k]} />`)}</ul>`}
      ${r && html`<div class="rv-grupos">${GRUPOS.map(g => { const b = g.l.filter(k => P[k] && P[k].ok === 1).length, m = g.l.some(k => P[k] && P[k].ok === 0);
        return html`<details key=${g.t} class="rv-grupo"><summary><span class="ico"><${Icono} n=${g.i} /></span><span class="t">${g.t}</span><${Insignia} c=${m ? "ambar" : b === g.l.length ? "verde" : ""} sinPunto>${b} de ${g.l.length}<//><${Icono} n="chevron-down" clase="flecha" /></summary>
          <ul class="rv-lista">${g.l.map(k => html`<${Punto} key=${k} k=${k} x=${P[k]} />`)}</ul></details>`; })}</div>`}
    </div><//>`;
}
// El código en equipos nuevos: quién lo recibe y dónde
function EquiposNuevos({ x, cambiar }) {
  const quien = p => p.por === "telegram" ? `A ${p.nombre} le llega a su Telegram.` : p.por === "dueno" ? `El de ${p.nombre} le llega a quien administra la app, que se lo pasa. Para que le llegue directo, que conecte su Telegram en Avisos y redes.` : `El de ${p.nombre} va al correo del negocio.`;
  const tocar = async v => {
    if (!v && !(await confirmar({ titulo: "Apagar el código", texto: "Con saber una clave alcanzaría para entrar desde cualquier celular o computadora del mundo.", si: "Apagar", peligro: true }))) return;
    try { cambiar((await api("dosPasos", { activo: v })).dosPasos); aviso(v ? "Listo: en un equipo nuevo, además de la clave, se pide el código." : "Código apagado."); } catch (e) { aviso(e.message, { error: true }); }
  };
  return html`<div class="panel form" style="margin-top:12px"><${Interruptor} etiqueta="Pedir un código en equipos nuevos" valor=${x.activo} cambiar=${tocar} ayuda="Además de la clave, 6 números que llegan por Telegram. Solo la primera vez en cada equipo." />
    ${x.activo && html`<p class="nota">${x.personas.map(quien).join(" ")}</p>`}</div>`;
}

export function Seguridad() {
  const admin = D.esAdmin(), [s, setS] = useState(null), [err, setErr] = useState(""), [viejo, setViejo] = useState(false), [puede, setPuede] = useState(null), [, pinta] = useState(0);
  const cargar = () => api(admin ? "seguridad" : "sesiones", { aparato: aparato() }).then(r => { setS(r); setErr(""); }).catch(e => { if (/No conozco la acción/.test(e.message)) setViejo(true); else setErr(e.message); });
  useEffect(() => { cargar(); C.disponible().then(setPuede); return C.alCambiar(() => pinta(n => n + 1)); }, []);
  const hechas = (D.ajuste("seguridad", {}) || {}).cuentas || {}, marcar = (k, v) => D.fijarAjuste("seguridad", Object.assign({}, D.ajuste("seguridad", {}), { cuentas: Object.assign({}, hechas, { [k]: v ? hoy() : "" }) }));
  const faltan = CUENTAS.filter(c => !hechas[c.k]).length;

  const cerrar = x => menu(x.equipo || "Equipo", [
    { n: "Cerrar su sesión", icono: "log-out", f: async () => { try { const r = await api("cerrarSesion", { id: x.id }); setS(Object.assign({}, s, { sesiones: r.sesiones })); aviso("Listo: ese equipo tendrá que poner la clave otra vez."); } catch (e) { aviso(e.message, { error: true }); } } },
    { n: "Se perdió o me lo robaron: cerrar y borrar sus datos", icono: "shield-check", f: async () => {
      if (!(await confirmar({ titulo: "Borrar los datos de ese equipo", texto: "Apenas se conecte a internet, la app borra lo que tenía guardado ahí y se cierra. También se desconecta su Telegram, para que el bot no le cuente nada a quien lo tenga. Tu información sigue completa en tu hoja de Google.", si: "Cerrar y borrar", peligro: true }))) return;
      try { const r = await api("cerrarSesion", { id: x.id, borrar: true }); setS(Object.assign({}, s, { sesiones: r.sesiones })); aviso(r.telegram ? "Listo, y su Telegram ya no recibe nada. Conéctalo otra vez desde el celular nuevo. Ahora cambia tu clave." : "Listo. Ahora cambia tu clave y bloquea el celular desde «Encontrar mi dispositivo»."); } catch (e) { aviso(e.message, { error: true }); } } }]);
  const candado = async v => {
    if (!v) { C.desactivar(); aviso("Bloqueo apagado en este equipo."); return; }
    try { await C.activar(); aviso("Listo: este equipo ya te pide la huella."); } catch (e) { aviso(e && e.name === "NotAllowedError" ? "No se completó. Inténtalo otra vez y pon tu huella o tu rostro." : "Este navegador no pudo encenderlo.", { error: true }); }
  };
  // Regla 3-2-1 de las copias: una fuera de donde viven los datos. Si se pierde la cuenta de Google, se van la hoja y las copias de Drive a la vez.
  const bajada = (D.ajuste("seguridad", {}) || {}).bajada || "";
  const bajar = async () => { const r = await api("respaldo", {}, { espera: 120000 }); descargar("autocare-respaldo-" + hoy() + ".json", JSON.stringify(r.respaldo)); D.fijarAjuste("seguridad", Object.assign({}, D.ajuste("seguridad", {}), { bajada: hoy() })); aviso("Copia descargada. Guárdala en tu laptop y no la mandes por WhatsApp: tiene los datos de tus clientes."); };
  const l = (s && s.sesiones) || [], otros = l.filter(x => !x.esta && x.mia).length;
  return html`${admin && s && html`<${Revision} r=${s.revision} falta=${s.revision === undefined} alHacer=${r => { setS(v => Object.assign({}, v, { revision: r })); }} />`}
  <div class="columnas mitad">
    <div>
      <${Bloque} clase="seg" titulo="Equipos con la app abierta" sub=${admin ? "Tuyos y de tu equipo. Si no reconoces uno, ciérralo y cambia tu clave." : "Donde entraste con tu usuario."} der=${otros > 0 && html`<${BotonAccion} chico tipo="fantasma" accion=${async () => { const r = await api("cerrarSesiones", { uid: (D.yo() || {}).id }); setS(Object.assign({}, s, { sesiones: r.sesiones })); aviso("Listo: solo quedó abierto este equipo."); }}>Cerrar mis otros<//>`}>
        ${viejo && html`<${AvisoLinea} c="oro" icono="cloud">Esta lista aparece cuando se publique la versión nueva de tu servidor de Google. Lo demás de esta pantalla ya funciona.<//>`}
        ${err && html`<${AvisoLinea} c="rojo" icono="wifi-off">${err}<//>`}
        ${!s && !err && !viejo && html`<${Esqueleto} filas=${2} texto="Revisando los equipos…" />`}
        ${l.length > 0 && html`<div class="grupo">${l.map(x => html`<${Fila} key=${x.id} multi icono=${esCelular(x.equipo) ? "smartphone" : "monitor"} titulo=${x.equipo || "Equipo sin nombre"} sub=${[admin && x.nombre, x.esta ? "Es este equipo" : "Se usó " + hace(x.visto), x.en && !x.esta && "entró " + fechaHora(x.en)].filter(Boolean).join(" · ")}
          der=${x.esta ? html`<${Insignia} c="verde">Aquí<//>` : html`<${Boton} chico tipo="fantasma" onClick=${() => cerrar(x)}>Cerrar<//>`} />`)}</div>`}
        ${s && s.sinUso && html`<p class="nota" style="margin-top:8px">El que nadie usa en ${s.sinUso} días se cierra solo.</p>`}
      <//>
      <${Bloque} clase="seg" titulo="Bloqueo con huella o rostro" sub="Para cuando prestas el celular o dejas la laptop abierta.">
        <div class="panel form">
          ${puede === false && !C.activo() ? html`<${AvisoLinea} icono="info">Este navegador no puede pedir tu huella. Funciona en Chrome, Safari y Edge, en equipos con huella, rostro o PIN.<//>`
            : html`<${Interruptor} etiqueta="Pedirme la huella para abrir la app" valor=${C.activo()} cambiar=${candado} disabled=${puede === null} ayuda="Se enciende en cada equipo por separado. Tu huella nunca sale de tu equipo ni pasa por la app. Si falla, entras con tu clave." />
              ${C.activo() && html`<${Segmentos} etiqueta="Volver a pedirla si la dejo" valor=${C.minutosCandado()} cambiar=${v => { C.fijarMinutos(v); pinta(n => n + 1); }} opciones=${[{ v: 1, n: "1 min" }, { v: 5, n: "5 min" }, { v: 15, n: "15 min" }, { v: 60, n: "1 hora" }]} />
              <${Boton} icono="shield-check" onClick=${() => C.bloquear()}>Bloquear ahora<//>`}`}
        </div>
      <//>
      ${s && s.movimientos && s.movimientos.length > 0 && html`<${Bloque} clase="seg" titulo="Últimos movimientos" sub="Entradas, claves, usuarios y copias."><div class="grupo">${s.movimientos.slice(0, 8).map(m => html`<${Fila} multi titulo=${(m.usuario ? m.usuario + " " : "") + m.accion} sub=${[fechaHora(m.fecha), m.detalle].filter(Boolean).join(" · ")} />`)}</div><//>`}
    </div>
    <div>
      ${admin && html`<${Bloque} clase="seg" titulo="Copias de seguridad" sub="Una copia completa cada noche en tu Google Drive, solo si algo cambió.">
        <div class="grupo"><${Fila} icono="cloud" titulo=${s && s.respaldo ? (s.respaldo.ultimo ? "Última copia: " + hace(s.respaldo.ultimo) : "La primera sale esta noche") : viejo ? "Se enciende con la versión nueva del servidor" : "Revisando…"} multi sub="En tu Drive: AUTOCARE → Respaldos. Se guardan las últimas 30."
          der=${s && s.respaldo && html`<${BotonAccion} chico accion=${async () => { await api("respaldoDrive", {}, { espera: 120000 }); await cargar(); aviso("Copia guardada en tu Drive."); }}>Copiar ya<//>`} />
          <${Fila} icono="download" multi titulo=${bajada ? "Copia en tu laptop: " + relativa(bajada) : "Todavía no tienes una copia fuera de Google"} sub="Baja una al mes. Si perdieras tu cuenta de Google, las de Drive se irían con ella." der=${html`<${BotonAccion} chico tipo=${bajada ? "fantasma" : ""} accion=${bajar}>Bajar<//>`} /></div><//>`}
      <${Bloque} clase="seg" titulo="Tu clave" sub="Tres o cuatro palabras que solo tú juntarías. No la repitas en otro sitio."><${Boton} icono="shield-check" onClick=${() => ir("config/cuenta")}>Cambiar mi clave<//>
        ${admin && s && s.dosPasos && html`<${EquiposNuevos} x=${s.dosPasos} cambiar=${d => setS(v => Object.assign({}, v, { dosPasos: d }))} />`}<//>
      ${admin && html`<${Bloque} clase="seg" titulo="Dos pasos en tus cuentas" sub=${faltan ? `Lo que más protege tu negocio, y solo lo puedes hacer tú. ${faltan === 1 ? "Falta 1 cuenta." : "Faltan " + faltan + " cuentas."}` : "Todas tus cuentas están protegidas."}>
        <div class="grupo">${CUENTAS.map(c => html`<label class="fila compacta" style="cursor:pointer"><span class="cuerpo"><span class="t">${c.n}${c.k === "google" && !hechas.google ? html` <${Insignia} c="rojo">Empieza por esta<//>` : null}</span><span class="s multi">${c.d}${c.u && html` <a class="enlace" href=${c.u} target="_blank" rel="noopener" onClick=${e => e.stopPropagation()}>Abrir</a>`}</span></span>
          <span class="der"><input type="checkbox" aria-label=${"Ya activé los dos pasos en " + c.n} checked=${!!hechas[c.k]} onChange=${e => marcar(c.k, e.target.checked)} style="width:22px;height:22px;accent-color:var(--oro)" /></span></label>`)}</div>
        <p class="nota" style="margin-top:8px">Marca cada una cuando la termines, así tu socia también lo ve.</p><//>`}
      <${Bloque} clase="seg" titulo="Si te roban el celular"><ol class="nota" style="padding-left:18px;display:grid;gap:6px;margin:0"><li>Desde otro equipo, entra aquí y cierra ese celular con «Se perdió o me lo robaron». También desconecta su Telegram del negocio.</li><li>Cambia tu clave en Mi cuenta: se cierran los demás equipos.</li><li>Bloquéalo desde <a class="enlace" href="https://www.icloud.com/find" target="_blank" rel="noopener">Buscar (iPhone)</a> o <a class="enlace" href="https://www.google.com/android/find" target="_blank" rel="noopener">Encontrar mi dispositivo (Android)</a>.</li><li>Llama a tu operador para bloquear el chip y a tu banco para bloquear Yape o Plin.</li></ol><//>
    </div></div>`;
}
