// AUTOCARE · bloqueo con huella o rostro (opcional, en cada equipo)
// Tapa la app cuando la abres o cuando la dejaste un rato, y se abre con lo mismo que desbloquea tu equipo: Touch ID, Face ID,
// la huella de Android o Windows Hello. Lo hace el propio navegador (WebAuthn): la app nunca ve tu huella ni tu rostro.
// Es una puerta para cuando prestas el celular o dejas la laptop abierta; no reemplaza el bloqueo de tu equipo.
// Si la huella falla, siempre puedes entrar con tu clave.
import { html, render, useState, useEffect, useRef } from "../vendor/preact-htm.js";
import * as D from "./datos.js";
import { api, token, fijarToken, fijarEquipo, equipoConocido, aparato } from "./api.js";

const K = "autocare.candado", raiz = document.documentElement;
const leer = () => { try { return JSON.parse(localStorage.getItem(K) || "null"); } catch (e) { return null; } };
const guardar = v => { try { v ? localStorage.setItem(K, JSON.stringify(v)) : localStorage.removeItem(K); } catch (e) { } };
const azar = n => crypto.getRandomValues(new Uint8Array(n)), aTexto = b => btoa(String.fromCharCode(...new Uint8Array(b))), aBytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const avisar = new Set();
export const alCambiar = f => { avisar.add(f); return () => avisar.delete(f); };
const cambio = () => { avisar.forEach(f => { try { f(); } catch (e) { console.error(e); } }); dispatchEvent(new Event("autocare:candado")); };   // FRIDAY deja de oír y de hablar

export const activo = () => { const c = leer(); return !!(c && c.id); };
export const minutosCandado = () => (leer() || {}).min || 5;
export const fijarMinutos = m => { const c = leer(); if (c) { c.min = Number(m) || 5; guardar(c); cambio(); } };
export let bloqueado = false;

/** ¿Este equipo tiene huella, rostro o un PIN que el navegador pueda pedir? */
export async function disponible() { try { return !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch (e) { return false; } }
/** Lo enciende en este equipo. Pide la huella una vez para registrarla. */
export async function activar() {
  const u = D.yo() || {}, id = azar(16);
  const c = await navigator.credentials.create({ publicKey: { rp: { name: "AUTOCARE" }, user: { id, name: "Bloqueo de la app · " + (u.usuario || u.nombre || "AUTOCARE"), displayName: u.nombre || "AUTOCARE" }, challenge: azar(32), pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" }, attestation: "none", timeout: 60000 } });
  if (!c) throw new Error("No se pudo registrar la huella."); guardar({ id: aTexto(c.rawId), min: 5, u: u.id, desde: Date.now() }); cambio(); return true;
}
export function desactivar() { guardar(null); quitarTapa(); cambio(); }
async function comprobar() {
  const c = leer(); if (!c) return true;
  const r = await navigator.credentials.get({ publicKey: { challenge: azar(32), allowCredentials: [{ type: "public-key", id: aBytes(c.id), transports: ["internal"] }], userVerification: "required", timeout: 60000 } });
  // el equipo tiene que confirmar que verificó a la persona (huella, rostro o PIN), no solo que alguien tocó algo
  return !!r && !!(new Uint8Array(r.response.authenticatorData)[32] & 4);
}

// ---------------------------------------------------------------- la tapa
let nodo = null, abrirApp = null;
export function bloquear() {
  if (bloqueado || !activo() || !token() || !D.yo()) return false;
  bloqueado = true; raiz.dataset.candado = "1"; const app = document.getElementById("app"); if (app) app.inert = true;
  try { const v = window.documentPictureInPicture && window.documentPictureInPicture.window; if (v) v.close(); } catch (e) { }
  try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) { }
  nodo = document.createElement("div"); nodo.id = "candado"; document.body.appendChild(nodo); render(html`<${Tapa} />`, nodo); cambio(); return true;
}
function quitarTapa() {
  if (!bloqueado) return; bloqueado = false; delete raiz.dataset.candado; const app = document.getElementById("app"); if (app) app.inert = false;
  const n = nodo; nodo = null; if (n) { n.classList.add("sale"); setTimeout(() => { render(null, n); n.remove(); }, 260); }
  usado = Date.now(); if (abrirApp) { const f = abrirApp; abrirApp = null; f(); } cambio();
}
/** Al abrir la app: si el bloqueo está encendido, no se carga nada hasta que entres. */
export function alAbrir() { return new Promise(ok => { if (!bloquear()) return ok(); abrirApp = ok; }); }

function Tapa() {
  const u = D.yo() || {}, [err, setErr] = useState(""), [clave, setClave] = useState(false), [v, setV] = useState(""), [espera, setEspera] = useState(false), caja = useRef();
  const huella = async solo => {
    setErr(""); setEspera(true);
    try { if (await comprobar()) return quitarTapa(); setErr("No pude confirmar que eres tú. Inténtalo otra vez."); }
    catch (e) { if (!solo) setErr("No se leyó. Inténtalo otra vez o entra con tu clave."); } setEspera(false);
  };
  useEffect(() => { const t = setTimeout(() => { if (document.visibilityState === "visible") huella(true); }, 350); return () => clearTimeout(t); }, []);
  useEffect(() => { if (caja.current) { const x = caja.current.querySelector(clave ? "input" : "button"); x && x.focus(); } }, [clave]);
  const conClave = async e => {
    e.preventDefault(); if (!v) return; setErr(""); setEspera(true);
    try {
      const r = await api("entrar", { usuario: u.usuario, clave: v, aparato: aparato(), equipo: equipoConocido() }, { sinSesion: true });
      if (!r.usuario || r.usuario.id !== u.id) throw new Error("Esa clave es de otra persona.");
      try { await api("salir", {}, { espera: 8000 }); } catch (x) { }             // la sesión anterior de este equipo ya no hace falta
      fijarToken(r.token); if (r.equipo) fijarEquipo(r.equipo); quitarTapa();
    } catch (x) { setErr(x.message); setEspera(false); }
  };
  const salir = async () => { await D.borrarTodo(); location.reload(); };
  return html`<div class="cd" role="dialog" aria-modal="true" aria-label="App bloqueada" ref=${caja}>
    <svg class="cd-marca" viewBox="22 18 406 353" aria-hidden="true"><path class="b" fill-rule="evenodd" d="M422 24L165 173L252 350L313 314L422 93Z M348 124L230 192L273 277L318 190Z" /><path class="b" d="M28 24L28 93L138 315L222 363L101 124L114 128L160 154L212 125Z" /><path class="a" d="M102 124L225 365L239 357L230 338L110 134L109 127Z M347 125L342 129L265 261L273 276Z" /></svg>
    <h1>Hola, ${String(u.nombre || "").split(" ")[0] || "jefe"}</h1>
    ${clave ? html`<form onSubmit=${conClave}><input type="text" name="username" value=${u.usuario} autocomplete="username" hidden readonly /><input class="cd-clave" type="password" value=${v} onInput=${e => setV(e.target.value)} placeholder="Tu clave" aria-label="Tu clave" autocomplete="current-password" />
        <button class="btn primario grande bloque" disabled=${espera || !v}>${espera ? html`<span class="cg-arco" aria-hidden="true"></span>Entrando…` : "Entrar"}</button></form><button type="button" class="enlace" onClick=${() => { setErr(""); setClave(false); }}>Volver a la huella</button>`
      : html`<p>La app está bloqueada. Entra con lo mismo que desbloquea tu equipo.</p><button type="button" class="btn primario grande bloque" disabled=${espera} onClick=${() => huella(false)}>${espera ? html`<span class="cg-punto cg-pulso" aria-hidden="true"></span>Esperando tu huella…` : "Entrar con huella o rostro"}</button><button type="button" class="enlace" onClick=${() => { setErr(""); setClave(true); setEspera(false); }}>Entrar con mi clave</button>`}
    ${err && html`<p class="cd-err" role="alert">${err}</p>`}
    <button type="button" class="enlace cd-salir" onClick=${salir}>Cerrar sesión en este equipo</button></div>`;
}

// ---------------------------------------------------------------- cuándo se vuelve a cerrar
let usado = Date.now(), oculta = 0;
["pointerdown", "keydown", "touchstart"].forEach(k => addEventListener(k, () => { if (!bloqueado) usado = Date.now(); }, { passive: true, capture: true }));
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") { oculta = Date.now(); return; }
  if (oculta && Date.now() - oculta > minutosCandado() * 60000) bloquear(); oculta = 0;
});
// a la vista pero sin que nadie la toque: el triple de tiempo (estás lavando con la orden abierta)
setInterval(() => { if (activo() && !bloqueado && document.visibilityState === "visible" && Date.now() - usado > minutosCandado() * 3 * 60000) bloquear(); }, 30000);
