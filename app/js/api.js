// AUTOCARE · conexión con tu servidor de Google (Apps Script)
// Todas las llamadas son POST de texto simple: así Google no pide permisos extra (CORS).

const LS_URL = "autocare.servidor";
const LS_TOKEN = "autocare.sesion";
const LS_EQUIPO = "autocare.equipo";

export class ErrorApi extends Error {
  constructor(mensaje, codigo) { super(mensaje); this.codigo = codigo || ""; }
}

export function urlServidor() {
  let u = "";
  try { u = localStorage.getItem(LS_URL) || ""; } catch (e) { }
  return u || (window.AUTOCARE && window.AUTOCARE.API) || "";
}
export function fijarServidor(url) {
  try { if (url) localStorage.setItem(LS_URL, url.trim()); else localStorage.removeItem(LS_URL); } catch (e) { }
}
export function token() {
  try { return localStorage.getItem(LS_TOKEN) || sessionStorage.getItem(LS_TOKEN) || ""; } catch (e) { return ""; }
}
export function fijarToken(t, recordar = true) {
  try {
    localStorage.removeItem(LS_TOKEN); sessionStorage.removeItem(LS_TOKEN);
    if (t) (recordar ? localStorage : sessionStorage).setItem(LS_TOKEN, t);
  } catch (e) { }
}

// Credencial de este equipo: demuestra que aquí ya entraste bien antes. No abre nada por sí sola; sirve para que, si alguien
// se pone a adivinar tu clave desde otro lado, el bloqueo le caiga a él y no a ti.
export function equipoConocido() { try { return localStorage.getItem(LS_EQUIPO) || ""; } catch (e) { return ""; } }
export function fijarEquipo(v) { try { if (v) localStorage.setItem(LS_EQUIPO, v); else localStorage.removeItem(LS_EQUIPO); } catch (e) { } }
/** Cómo se llama este equipo en la lista de «Equipos con la app abierta» */
export function aparato() {
  const u = navigator.userAgent, modelo = ((u.match(/Android [\d.]+; ([^;)]+)/) || [])[1] || "").replace(/ Build.*/, "").trim();
  const eq = /iPhone/.test(u) ? "iPhone" : /iPad/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? "iPad" : /Android/.test(u) ? (modelo.length > 1 ? modelo.slice(0, 24) : "Android") : /Macintosh/.test(u) ? "Mac" : /Windows/.test(u) ? "Windows" : /CrOS/.test(u) ? "Chromebook" : /Linux/.test(u) ? "Linux" : "Equipo";
  const nav = /Edg/.test(u) ? "Edge" : /OPR\//.test(u) ? "Opera" : /SamsungBrowser/.test(u) ? "Samsung Internet" : /CriOS|Chrome\//.test(u) ? "Chrome" : /FxiOS|Firefox\//.test(u) ? "Firefox" : /Safari\//.test(u) ? "Safari" : "navegador";
  let app = false; try { app = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; } catch (e) { }
  return eq + " · " + nav + (app ? " (app instalada)" : "");
}
/** Fallas que se arreglan solas esperando: no es culpa del cambio, así que nunca se descarta por esto */
export const pasajero = e => !!e && (["RED", "OCUPADO", "TEMPORAL"].includes(e.codigo) || /servidor est[aá] ocupado/i.test(e.message || ""));

let alTerminarSesion = () => { };
export function cuandoTermineSesion(fn) { alTerminarSesion = fn; }

export function urlValida(u) { return /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(String(u || "").trim()) || /^http:\/\/localhost:\d+\/exec$/.test(String(u || "").trim()); }

export async function api(a, d = {}, opciones = {}) {
  const url = opciones.url || urlServidor();
  if (!url) throw new ErrorApi("Falta la dirección de tu servidor.", "SIN_URL");
  const ctrl = new AbortController();
  const limite = setTimeout(() => ctrl.abort(), opciones.espera || 60000);
  let res;
  try {
    res = await fetch(url, {
      method: "POST", redirect: "follow", signal: ctrl.signal,
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ a, d, t: opciones.sinSesion ? "" : token() })
    });
  } catch (e) {
    throw new ErrorApi(navigator.onLine === false ? "Estás sin internet." : (e.name === "AbortError" ? "El servidor tardó demasiado en responder." : "No se pudo conectar con tu servidor."), "RED");
  } finally { clearTimeout(limite); }
  if (!res.ok) throw new ErrorApi(`El servidor respondió con un error (${res.status}). Revisa que esté publicado para «Cualquier usuario».`, res.status >= 500 ? "RED" : "HTTP");
  let j;
  try { j = await res.json(); }
  catch (e) { throw new ErrorApi("El servidor no respondió como se esperaba. ¿La dirección termina en /exec y está publicada para «Cualquier usuario»?", "FORMATO"); }
  if (!j.ok) {
    if (j.codigo === "SESION" && !opciones.sinSesion) alTerminarSesion(!!j.borrar);   // «borrar»: a este equipo le quitaron el acceso
    throw new ErrorApi(j.error || "El servidor no pudo hacerlo.", j.codigo || "SERVIDOR");
  }
  return j;
}
