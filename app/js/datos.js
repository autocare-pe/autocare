// AUTOCARE · datos de la app
// Trabaja "primero en el celular": todo se guarda al instante en el equipo (IndexedDB) y se envía
// a tu hoja de Google en segundo plano. Si no hay señal, los cambios esperan en una cola y salen solos.

import { useState, useEffect } from "../vendor/preact-htm.js";
import { api, token, fijarToken, fijarEquipo, aparato, pasajero } from "./api.js";
import { ENT, AJUSTES_MOD, AREAS, ENT_PRACTICA } from "./esquema.js";
import { nuevoId, llave } from "./util.js";

const DB_NOMBRE = "autocare", DB_VERSION = 1;
let db = null;
const L = {};            // lista → Map(id → registro)
const ARR = {};          // lista → arreglo (caché)
let AJ = {}, YO = null, SRV = null, REV = 0, EQ = [], EQ_T = 0;
let COLA = [], SEQ = 0;
const EN_VUELO = new Set();
const FOTOS = new Map(); // fotos tomadas que aún no suben: lid → {lid, data, tipo, nombre}
let REAL = {};           // lid → id en Drive (cuando ya subió)
const VISTA = {};        // id de Drive → dataURL (para verla al instante en esta sesión)
const CALC = {};

export const estado = { sync: "ok", error: "", pendientes: 0, ultima: 0, cargado: false, fotos: 0 };
let version = 0;
const subs = new Set();
let avisoPendiente = false;
let alRechazo = () => { };
export function cuandoRechace(fn) { alRechazo = fn; }
let alMigrar = () => { };
export function cuandoMigre(fn) { alMigrar = fn; }

function notificar() {
  version++;
  if (avisoPendiente) return;
  avisoPendiente = true;
  queueMicrotask(() => { avisoPendiente = false; subs.forEach(f => { try { f(version); } catch (e) { console.error(e); } }); });
}
export function suscribir(f) { subs.add(f); return () => { subs.delete(f); }; }
export const repintar = () => notificar();
export function useDatos() {
  const [v, setV] = useState(version);
  useEffect(() => suscribir(setV), []);
  return v;
}
export const versionDatos = () => version;
// Cálculos pesados que se reutilizan mientras no cambie nada
export function calculado(clave, fn) {
  const c = CALC[clave];
  if (c && c.v === version) return c.x;
  const x = fn();
  CALC[clave] = { v: version, x };
  return x;
}

// ---------------------------------------------------------------- IndexedDB
function abrirDB() {
  return new Promise((ok, mal) => {
    if (!("indexedDB" in window)) return mal(new Error("sin IndexedDB"));
    const r = indexedDB.open(DB_NOMBRE, DB_VERSION);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains("reg")) d.createObjectStore("reg", { keyPath: "k" });
      if (!d.objectStoreNames.contains("kv")) d.createObjectStore("kv");
      if (!d.objectStoreNames.contains("fotos")) d.createObjectStore("fotos", { keyPath: "lid" });
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => mal(r.error);
    r.onblocked = () => mal(new Error("bloqueada"));
  });
}
function leerTodo(store) {
  return new Promise((ok, mal) => {
    const q = db.transaction(store).objectStore(store).getAll();
    q.onsuccess = () => ok(q.result || []); q.onerror = () => mal(q.error);
  });
}
function leerKv() {
  return new Promise((ok, mal) => {
    const out = {}, q = db.transaction("kv").objectStore("kv").openCursor();
    q.onsuccess = () => { const c = q.result; if (c) { out[c.key] = c.value; c.continue(); } else ok(out); };
    q.onerror = () => mal(q.error);
  });
}
function hecho(t) { return new Promise((ok, mal) => { t.oncomplete = () => ok(); t.onerror = () => mal(t.error); t.onabort = () => mal(t.error); }); }

const sucioReg = new Map(), sucioKv = new Map();
let tPersistir = null;
function persistir() { if (!db) return; clearTimeout(tPersistir); tPersistir = setTimeout(volcar, 80); }
async function volcar() {
  if (!db) return;
  const regs = [...sucioReg], kvs = [...sucioKv];
  sucioReg.clear(); sucioKv.clear();
  if (!regs.length && !kvs.length) return;
  try {
    const t = db.transaction(["reg", "kv"], "readwrite"), sr = t.objectStore("reg"), sk = t.objectStore("kv");
    regs.forEach(([k, v]) => (v ? sr.put(v) : sr.delete(k)));
    kvs.forEach(([k, v]) => (v === undefined ? sk.delete(k) : sk.put(v, k)));
    await hecho(t);
  } catch (e) { console.warn("No se pudo guardar en el equipo", e); }
}
const ponerReg = (e, r) => { sucioReg.set(e + "/" + r.id, { k: e + "/" + r.id, e, r }); persistir(); };
const quitarReg = (e, id) => { sucioReg.set(e + "/" + id, null); persistir(); };
const ponerKv = (k, v) => { sucioKv.set(k, v); persistir(); };

function mapa(e) { return L[e] || (L[e] = new Map()); }

// ---------------------------------------------------------------- arranque
export async function iniciar() {
  try { db = await abrirDB(); } catch (e) { db = null; }
  if (db) {
    try {
      const [regs, kv, fotos] = await Promise.all([leerTodo("reg"), leerKv(), leerTodo("fotos")]);
      regs.forEach(x => { if (x && x.r && x.r.id) mapa(x.e).set(x.r.id, x.r); });
      AJ = kv.ajustes || {}; YO = kv.yo || null; SRV = kv.servidor || null; REV = kv.rev || 0; EQ = kv.equipo || [];
      COLA = kv.cola || []; REAL = kv.real || {};
      SEQ = COLA.reduce((m, o) => Math.max(m, o.n || 0), 0);
      fotos.forEach(f => FOTOS.set(f.lid, f));
    } catch (e) { console.warn(e); }
  }
  estado.cargado = !!YO && !!token();
  estado.pendientes = COLA.length; estado.fotos = FOTOS.size;
  notificar();
  return estado.cargado;
}

// Una vez por apertura le dice al servidor en qué equipo está, para la lista de «Equipos con la app abierta»
let presentado = false;
const quienSoy = d => { if (presentado) return d; presentado = true; return Object.assign({ aparato: aparato() }, d); };
// Después de entrar: si es otra persona, borramos lo de la anterior
export async function alEntrar(respuesta, recordar) {
  fijarToken(respuesta.token, recordar);
  if (respuesta.equipo) fijarEquipo(respuesta.equipo);
  // misma persona en el mismo equipo y ya tiene sus datos guardados: entra al instante y se pone al día por detrás
  // (antes esperaba la descarga completa del servidor, que en Google puede tardar varios segundos)
  const mismo = !!(YO && respuesta.usuario && YO.id === respuesta.usuario.id && REV > 0);
  if (YO && respuesta.usuario && YO.id !== respuesta.usuario.id) await borrarLocal(false);
  YO = respuesta.usuario; ponerKv("yo", YO);
  if (mismo) { estado.cargado = true; notificar(); return; }
  await cargarTodo();
}

function clavesPendientes() {
  const s = new Set();
  COLA.forEach(o => s.add(o.e === "ajustes" ? "aj/" + o.k : o.e + "/" + (o.r ? o.r.id : o.id)));
  return s;
}

export async function cargarTodo() {
  const j = await api("todo", quienSoy({}));
  const pend = new Map(), borr = new Set();
  COLA.forEach(o => {
    if (o.op === "up") pend.set(o.e + "/" + o.r.id, o.r);
    if (o.op === "del") borr.add(o.e + "/" + o.id);
  });
  Object.keys(L).forEach(e => delete L[e]);
  Object.keys(ARR).forEach(e => delete ARR[e]);
  Object.keys(ENT).forEach(e => {
    const m = mapa(e);
    (j.datos[e] || []).forEach(r => { if (!borr.has(e + "/" + r.id)) m.set(r.id, r); });
  });
  pend.forEach((r, k) => { const e = k.split("/")[0]; mapa(e).set(r.id, r); });
  AJ = j.ajustes || {};
  COLA.forEach(o => { if (o.e === "ajustes") AJ[o.k] = o.v; });
  YO = j.yo; SRV = j.servidor; REV = j.rev; EQ = j.equipo || EQ; EQ_T = Date.now();
  if (db) {
    try {
      const t = db.transaction(["reg", "kv"], "readwrite"), sr = t.objectStore("reg"), sk = t.objectStore("kv");
      sr.clear();
      Object.keys(L).forEach(e => L[e].forEach(r => sr.put({ k: e + "/" + r.id, e, r })));
      sk.put(AJ, "ajustes"); sk.put(YO, "yo"); sk.put(SRV, "servidor"); sk.put(REV, "rev"); sk.put(COLA, "cola"); sk.put(EQ, "equipo");
      await hecho(t);
    } catch (e) { console.warn(e); }
  }
  estado.cargado = true; estado.ultima = Date.now();
  notificar();
}

export async function traerCambios() {
  if (!REV) { await cargarTodo(); return true; }
  const j = await api("cambios", quienSoy({ desde: REV }));
  estado.ultima = Date.now();
  if (j.reiniciar) { await cargarTodo(); return true; }   // hubo una limpieza grande: recargamos todo
  if (j.sinCambios) { if (estado.sync === "sinred") fijarSync("ok"); return false; }
  const pend = clavesPendientes();
  (j.borrados || []).forEach(b => {
    if (pend.has(b.e + "/" + b.id) || !L[b.e]) return;
    if (L[b.e].delete(b.id)) { quitarReg(b.e, b.id); delete ARR[b.e]; }
  });
  Object.keys(j.cambios || {}).forEach(e => {
    j.cambios[e].forEach(r => {
      if (pend.has(e + "/" + r.id)) return;
      mapa(e).set(r.id, r); ponerReg(e, r);
    });
    delete ARR[e];
  });
  if (j.ajustes) {
    AJ = j.ajustes;
    COLA.forEach(o => { if (o.e === "ajustes") AJ[o.k] = o.v; });
    ponerKv("ajustes", AJ);
  }
  REV = j.rev; ponerKv("rev", REV);
  notificar();
  if (Date.now() - EQ_T > 10 * 60000) refrescarEquipo();
  return true;
}
// ---------------------------------------------------------------- equipo y áreas (socios)
export async function refrescarEquipo() {
  EQ_T = Date.now();
  try {
    const r = await api("equipo"); EQ = r.equipo || []; ponerKv("equipo", EQ);
    const yo = YO && EQ.find(x => x.id === YO.id);
    if (yo && JSON.stringify(yo.areas) !== JSON.stringify(YO.areas)) { YO = Object.assign({}, YO, { areas: yo.areas }); ponerKv("yo", YO); }
    notificar();
  } catch (e) { }
}
export const avisarCambio = () => notificar();
export const enPractica = () => !!(AJ.practica && AJ.practica.activo);
export const equipo = () => EQ;
export const somosVarios = () => EQ.length > 1;
/** ¿Ya hay un plan escrito o prioridades del trimestre? Entonces «Plan y revisión» se usa desde el primer día */
export const planEnUso = () => lista("objetivos").length > 0 || Object.values(ajuste("plan", {}) || {}).some(v => String(v || "").trim());
export function misAreas() { const a = (YO && YO.areas) || []; return a.length ? a : AREAS.map(x => x.v); }
export const tengoArea = a => misAreas().includes(a);
/** Quién se encarga de un área: prefiere a quien no está en el campo */
export function responsable(area) {
  const l = EQ.filter(x => (x.areas || []).includes(area)), sin = l.filter(x => !(x.areas || []).includes("campo"));
  return (sin[0] || l[0] || {}).id || "";
}
export function nombreUsuario(id) { const x = EQ.find(y => y.id === id); return x ? x.nombre : ""; }

// ---------------------------------------------------------------- lectura
export function lista(e) { return ARR[e] || (ARR[e] = Array.from(mapa(e).values())); }
export function uno(e, id) { return id ? mapa(e).get(id) || null : null; }
export const ajustes = () => AJ;
export function ajuste(k, def) { return AJ[k] !== undefined && AJ[k] !== null ? AJ[k] : def; }
export const yo = () => YO;
export const servidor = () => SRV;

export function puede(mod, nivel = 1) {
  if (!YO) return false;
  if (YO.rol === "admin") return true;
  return Number((YO.permisos || {})[mod] || 0) >= nivel;
}
export const esAdmin = () => !!YO && YO.rol === "admin";
export function puedeEditar(e) { const d = ENT[e]; return !!d && d.mod.some(m => puede(m, 2)); }
export function puedeVer(e) { const d = ENT[e]; return !!d && (d.base || (d.ver || d.mod).some(m => puede(m, 1))); }
export function puedeAjuste(k) { return puede(AJUSTES_MOD[k] || "config", 2); }

// ---------------------------------------------------------------- escritura
function claveOp(o) { return o.e === "ajustes" ? "aj/" + o.k : o.e + "/" + (o.r ? o.r.id : o.id); }
function encolar(op) {
  op.n = ++SEQ;
  const k = claveOp(op);
  COLA = COLA.filter(o => claveOp(o) !== k || EN_VUELO.has(o.n));
  COLA.push(op);
  ponerKv("cola", COLA);
  estado.pendientes = COLA.length;
  programarEnvio();
}
function conFotosReales(rec) {
  const s = JSON.stringify(rec);
  if (!s.includes("local:")) return rec;
  return JSON.parse(s.replace(/local:([A-Za-z0-9]+)/g, (m, lid) => (REAL[lid] ? REAL[lid] : m)));
}

/** Guarda un registro completo (crea o reemplaza). Devuelve el registro guardado. */
export function guardar(e, r) {
  if (!ENT[e]) throw new Error("Lista desconocida: " + e);
  const prev = r.id ? mapa(e).get(r.id) : null;
  let rec = {};
  Object.keys(r).forEach(k => { if (r[k] !== undefined) rec[k] = r[k]; });
  if (!rec.id) rec.id = nuevoId();
  rec.creado = (prev && prev.creado) || rec.creado || Date.now();
  rec.act = Date.now();
  rec.por = (YO && YO.nombre) || rec.por || "";
  if (!prev && rec.prueba === undefined && enPractica() && ENT_PRACTICA.includes(e)) rec.prueba = true;
  if (e === "pagos" && !prev && YO) {
    rec.cobradoPor = rec.cobradoPor || YO.nombre; rec.cobradoPorId = rec.cobradoPorId || YO.id;
    if (rec.verificado === undefined) rec.verificado = !EQ.some(x => x.id !== YO.id && (x.areas || []).includes("pagos")) || misAreas().includes("pagos");
  }
  if (prev && prev.numero && !rec.numero) rec.numero = prev.numero;
  rec = conFotosReales(rec);
  mapa(e).set(rec.id, rec); ponerReg(e, rec); delete ARR[e];
  encolar({ e, op: "up", r: rec });
  notificar();
  return rec;
}
/** Cambia solo algunos datos de un registro que ya existe */
export function cambiar(e, id, parche) {
  const prev = uno(e, id);
  if (!prev) return null;
  return guardar(e, Object.assign({}, prev, typeof parche === "function" ? parche(prev) : parche));
}
export function borrar(e, id) {
  const prev = uno(e, id);
  if (!prev) return null;
  mapa(e).delete(id); quitarReg(e, id); delete ARR[e];
  encolar({ e, op: "del", id });
  notificar();
  return prev;
}
export function fijarAjuste(k, v) {
  AJ = Object.assign({}, AJ, { [k]: conFotosReales(v) });
  ponerKv("ajustes", AJ);
  encolar({ e: "ajustes", op: "set", k, v: AJ[k] });
  notificar();
}

// ---------------------------------------------------------------- envío al servidor
let tEnvio = null, tReintento = null, enviando = false, reintentos = 0, trayendo = false, tropiezos = 0;
function programarEnvio(ms = 700) { clearTimeout(tEnvio); tEnvio = setTimeout(enviar, ms); }
function fijarSync(s, err = "") { if (estado.sync !== s || estado.error !== err) { estado.sync = s; estado.error = err; notificar(); } }
function programarReintento() {
  clearTimeout(tReintento);
  const espera = [4000, 10000, 20000, 45000, 90000][Math.min(reintentos++, 4)];
  tReintento = setTimeout(enviar, espera);
}
function tieneLocal(o) {
  const s = JSON.stringify(o.r || o.v || "");
  if (!s.includes("local:")) return false;
  return Array.from(s.matchAll(/local:([A-Za-z0-9]+)/g)).some(m => FOTOS.has(m[1]));
}

export async function enviar() {
  if (enviando || !token()) return;
  if (!COLA.length && !FOTOS.size) { if (estado.sync !== "sinred" || navigator.onLine !== false) fijarSync("ok"); return; }
  if (navigator.onLine === false) { fijarSync("sinred", "Sin internet"); return; }
  enviando = true; fijarSync("enviando");
  let rechazados = false;
  try {
    await subirFotos();
    for (let vuelta = 0; vuelta < 20; vuelta++) {
      const lote = COLA.filter(o => !tieneLocal(o)).slice(0, 120);
      if (!lote.length) break;
      lote.forEach(o => EN_VUELO.add(o.n));
      let j;
      try { j = await api("guardar", { ops: lote.map(o => (o.op === "up" ? { e: o.e, op: "up", r: o.r } : o.op === "del" ? { e: o.e, op: "del", id: o.id } : { e: "ajustes", op: "set", k: o.k, v: o.v })) }); }
      catch (err) {
        lote.forEach(o => EN_VUELO.delete(o.n));
        if (err.codigo === "RED" || err.codigo === "SESION" || err.codigo === "SIN_URL") throw err;
        // Google ocupado o con una falla del momento: se espera y se reintenta. Antes el cambio se descartaba y se perdía.
        if (pasajero(err) && ++tropiezos < 12) throw err;
        rechazados = true;
        await aislar(lote);
        continue;
      }
      tropiezos = 0;
      lote.forEach(o => EN_VUELO.delete(o.n));
      const listos = new Set(lote.map(o => o.n));
      COLA = COLA.filter(o => !listos.has(o.n));
      aplicarAsignados(j.asignados || {});
      ponerKv("cola", COLA); estado.pendientes = COLA.length;
    }
    reintentos = 0;
    fijarSync("ok");
  } catch (err) {
    fijarSync(err.codigo === "RED" ? "sinred" : pasajero(err) ? "enviando" : "error", err.message);
    if (err.codigo !== "SESION") programarReintento();
  } finally {
    enviando = false; estado.pendientes = COLA.length; estado.fotos = FOTOS.size; notificar();
  }
  if (rechazados) setTimeout(() => cargarTodo().catch(() => { }), 500);
  else if (estado.sync === "ok") setTimeout(traerSeguro, 300);
}
async function aislar(lote) {
  for (const o of lote) {
    try {
      const j = await api("guardar", { ops: [o.op === "up" ? { e: o.e, op: "up", r: o.r } : o.op === "del" ? { e: o.e, op: "del", id: o.id } : { e: "ajustes", op: "set", k: o.k, v: o.v }] });
      aplicarAsignados(j.asignados || {});
      COLA = COLA.filter(x => x.n !== o.n);
    } catch (err) {
      if (err.codigo === "RED" || err.codigo === "SESION" || err.codigo === "OCUPADO") throw err;
      COLA = COLA.filter(x => x.n !== o.n);
      alRechazo(o, err.message);
    }
  }
  ponerKv("cola", COLA); estado.pendientes = COLA.length;
}
function aplicarAsignados(as) {
  Object.keys(as).forEach(e => Object.keys(as[e]).forEach(id => {
    const r = uno(e, id);
    if (r) { r.numero = as[e][id].numero; ponerReg(e, r); delete ARR[e]; }
    COLA.forEach(o => { if (o.e === e && o.r && o.r.id === id) o.r.numero = as[e][id].numero; });
  }));
  notificar();
}

export async function traerSeguro() {
  if (trayendo || !token() || navigator.onLine === false) return;
  trayendo = true;
  try { await traerCambios(); migrar(); }
  catch (e) { if (e.codigo === "RED") fijarSync("sinred", e.message); }
  finally { trayendo = false; }
}

// ---------------------------------------------------------------- arreglos únicos de datos (con los datos ya al día)
// Cada arreglo se hace una sola vez: lo hace el primero que abra la app con permiso, y queda anotado en ajustes › migraciones.
// Para agregar uno: suma un objeto a ARREGLOS con su clave, quién puede hacerlo y qué hace (devuelve el aviso, o "" si no cambió nada).
const SUCIEDAD = { nombre: "Suciedad fuerte", categoria: "adicional", estado: "activo", descripcion: "Barro, pelos de mascota o manchas fuertes. Se confirma en el auto antes de empezar." };
// Igualar la app con la web v12 (8 dic 2026, con el OK de Sebastián): los nombres, precios, minutos y contenidos que
// decidieron el 4 y 5 dic. Se buscan por su código (el mismo que usa la web) y, si no está, por el nombre que tenían.
// Así una reserva de «Completo S/ 55» llega a la app como Completo S/ 55, y el Impecable se agenda con sus 3 h 30.
const IGUALAR_SERVICIOS = [
  { id: "99f8dfaf74a5", antes: /^express$/i, v: {"nombre": "Express", "precio": 39, "minutos": 45, "categoria": "lavado", "paquete": true, "destacado": false, "descripcion": "Solo por fuera: lavado a mano, aros, vidrios y llantas con protector UV.", "incluye": "Solo por fuera: el interior no está incluido\nLavado a mano con shampoo con cera carnauba\nAros y llantas lavados con cepillo\nVidrios por fuera\nLlantas y plásticos exteriores con protector UV\nSecado con microfibra"} },
  { id: "4459bc99e0a6", antes: /^impecable$/i, v: {"nombre": "Completo", "precio": 55, "minutos": 120, "categoria": "lavado", "paquete": true, "destacado": false, "descripcion": "Por fuera y por dentro: todo el Express más el interior aspirado y limpio.", "incluye": "Todo el Express: lavado a mano por fuera, aros, vidrios y protector UV\nAspirado de asientos, alfombras y maletera\nTablero, consola y puertas limpios con APC (limpiador multiuso)\nTablero y puertas con protector UV\nVidrios por dentro"} },
  { id: "61beb3f1d0a3", antes: /^interior total$/i, v: {"nombre": "Impecable", "precio": 70, "minutos": 210, "categoria": "interior", "paquete": true, "destacado": true, "descripcion": "Todo el Completo a detalle, con cera a mano, aros descontaminados y aroma.", "incluye": "Todo el Completo: por fuera y por dentro\nCera carnauba a mano en toda la pintura: brillo profundo\nAros descontaminados: sale el polvo de freno pegado que el lavado no quita\nDetalle fino: rieles de asiento, pedales, jaladores y tapasol\nCinturones, rejillas de aire, portavasos y marcos de puertas\nAlfombras y maletera lavadas con APC, no solo aspiradas\nAromatizante de perfumería fina"} },
  { id: "478afcdc3f6c", antes: /^exposici[oó]n$/i, v: {"nombre": "Exposición AUTOCARE", "precio": 129, "minutos": 270, "categoria": "proteccion", "paquete": true, "destacado": false, "descripcion": "Para exhibir: todo el Impecable con sellado cerámico de 3 meses, motor y bajos.", "incluye": "Todo el Impecable: detalle fino, alfombras lavadas, aros descontaminados y aroma\nSellado cerámico en vez de la cera: brillo y protección hasta por 3 meses\nMotor desengrasado y acondicionado\nPasos de rueda y bajos desengrasados (sin elevar el auto)"} },
  { id: "9401410f7f8e", antes: /^interior r[aá]pido$/i, v: { precio: 18 } },
  { id: "504ed26ee4bb", antes: /motor/i, v: { precio: 35 } },
  // desde la v10 la web no lo ofrece: todos los paquetes ya acondicionan llantas y plásticos
  { id: "cf469e712ed6", antes: /renovador de pl[aá]sticos/i, v: { web: false } }
];
// Adicionales que la web ya cobra y la app no tenía (costo de productos por auto: catálogo del 5 dic y plan del 5 dic)
const NUEVOS_ADICIONALES = [
  { app: /\baros\b|f[eé]rric/i, v: { nombre: "Aros descontaminados", categoria: "adicional", precio: 35, minutos: 20, porTamano: true, costo: 3.5, web: true, estado: "activo",
    descripcion: "Saca el polvo de freno pegado que el lavado no quita: el producto se pone morado al actuar." } },
  { app: /\bcera\b/i, v: { nombre: "Cera carnauba", categoria: "adicional", precio: 15, minutos: 30, porTamano: true, costo: 2, web: true, estado: "activo", descripcion: "Brillo profundo, aplicada a mano." } },
  { app: /aroma|perfum/i, v: { nombre: "Aromatizante", categoria: "adicional", precio: 10, minutos: 5, costo: 0.3, web: true, estado: "activo", descripcion: "Perfumería fina para la cabina, al terminar." } }
];
const IGUALAR_PLANES = [
  { id: "ce0bd8f91ec1", antes: /quincenal/i, v: () => ({ precio: 65 }) },
  { id: "0a5fdd19f639", antes: /club impecable/i, v: p => ({ nombre: "Club Completo", precio: 99, incluye: String(p.incluye || "").replace(/Impecable/g, "Completo") }) },
  { id: "d581a44e813b", antes: /semanal/i, v: () => ({ activo: false }) }
];
function igualarConLaWeb() {
  let n = 0;
  const buscar = (l, x) => l.find(s => s.id === x.id) || l.find(s => x.antes.test(s.nombre || ""));
  const distinto = (o, v) => Object.keys(v).some(k => o[k] !== v[k]);
  IGUALAR_SERVICIOS.forEach(x => { const s = buscar(lista("servicios"), x); if (s && distinto(s, x.v)) { cambiar("servicios", s.id, x.v); n++; } });
  NUEVOS_ADICIONALES.forEach(x => {
    if (lista("servicios").some(s => x.app.test(s.nombre || "") && (s.estado || "activo") === "activo")) return;
    guardar("servicios", Object.assign({}, x.v)); n++;
  });
  if (puedeEditar("planes")) IGUALAR_PLANES.forEach(x => { const p = buscar(lista("planes"), x); if (!p) return; const v = x.v(p); if (distinto(p, v)) { cambiar("planes", p.id, v); n++; } });
  return n ? "La app quedó igual que la web: Express S/ 39, Completo S/ 55, Impecable S/ 70 y Exposición AUTOCARE S/ 129, con sus adicionales y planes." : "";
}
const ARREGLOS = [
  // Dic 2026: «Remoción de pelos de mascota» deja de ser un servicio aparte y pasa a ser el adicional «Suciedad fuerte»
  // (barro, pelos de mascota o manchas fuertes; se confirma en el auto). Se conservan su precio, minutos, insumos y «por tamaño».
  // Si ya existe «Suciedad fuerte», el de pelos solo se pausa (no se borra: las órdenes viejas lo siguen nombrando).
  { k: "suciedadFuerte", puede: () => puedeEditar("servicios"), hacer() {
    const l = lista("servicios"), activo = s => (s.estado || "activo") === "activo";
    const esSuciedad = s => /suciedad\s+fuerte/i.test(s.nombre || "");
    const pelos = l.filter(s => /pelos?\s+de\s+mascotas?/i.test(s.nombre || "") && !esSuciedad(s)).sort((a, b) => activo(b) - activo(a));
    let queda = l.find(esSuciedad) || null, renombrado = false, pausados = 0;
    pelos.forEach(s => {
      if (!queda) { queda = cambiar("servicios", s.id, SUCIEDAD); renombrado = true; }
      else if (activo(s)) { cambiar("servicios", s.id, { estado: "pausado" }); pausados++; }
    });
    if (renombrado) return "«Remoción de pelos de mascota» ahora es el adicional «Suciedad fuerte»: mismo precio, para barro, pelos o manchas fuertes.";
    return pausados ? "«Remoción de pelos de mascota» quedó pausado: ahora se cobra como «Suciedad fuerte»." : "";
  } },
  // 8 dic 2026: el negocio ya tiene su propio WhatsApp. Sale en la web, en las confirmaciones y en los mensajes del piloto.
  { k: "whatsapp918", puede: () => puedeAjuste("negocio"), hacer() {
    const n = ajuste("negocio", {}) || {};
    if (String(n.tel || "").replace(/\D/g, "").slice(-9) === "918091293") return "";
    fijarAjuste("negocio", Object.assign({}, n, { tel: "918091293" }));
    return "El WhatsApp del negocio ahora es 918 091 293: ya sale en la web y en los mensajes.";
  } },
  { k: "igualarWeb", puede: () => puedeEditar("servicios"), hacer: igualarConLaWeb },
  // 8 dic 2026: lo que hay que comprar va como tarea importante: llega por Telegram a su hora con ✅ Hecho y 📅 Mañana.
  // El Impecable de la web promete aros descontaminados: sin el Iron Blood no se puede cumplir.
  { k: "tareaIronBlood", puede: () => puedeEditar("tareas"), hacer() {
    if (lista("tareas").some(t => /iron blood/i.test(t.titulo || ""))) return "";
    const seb = equipo().find(u => /^sebasti/i.test(u.nombre || "") && u.activo !== false);
    const d = new Date(); d.setDate(d.getDate() + 1);
    const manana = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    guardar("tareas", { fecha: manana, hora: "10:00", titulo: "Comprar el Iron Blood (aros descontaminados)", tipo: "compra", prioridad: "alta", hecho: false, asignadoId: seb ? seb.id : "", origen: "app",
      como: "Auto Premium, 500 ml, unos S/ 35. Sin él no se cumplen los aros descontaminados del Impecable y de la Exposición. Cuando lo tengas, toca ✅ Hecho en Telegram o aquí." });
    return "Te dejé la tarea «Comprar el Iron Blood» para mañana a las 10: te llega por Telegram con ✅ Hecho.";
  } },
  // 24 dic 2026: el horario de la app y del servidor queda igual que el de la web (antes, 8 a 22 todos los días) y se cierran
  // los dos feriados. Desde esta versión un día se cierra en Agenda › «Cerrar este día».
  { k: "horarioReal", puede: () => puedeAjuste("horario"), hacer() {
    const h = ajuste("horario", {}) || {}, sem = [["08:00", "18:00"]], faltan = ["2026-12-25", "2027-01-01"].filter(f => !(h.bloqueos || []).some(b => b.fecha === f));
    fijarAjuste("horario", Object.assign({ intervalo: 30, traslado: 30, maxHoras: 8, anticipacion: 12, diasAdelante: 21 }, h, {
      dias: { 0: [["08:00", "14:00"]], 1: [], 2: sem, 3: sem, 4: sem, 5: sem, 6: sem }, bloqueos: [...(h.bloqueos || []), ...faltan.map(fecha => ({ fecha }))] }));
    return "Tu horario quedó igual que en la web: martes a sábado de 8 a 18, domingo de 8 a 14 y lunes descanso. El 25 de diciembre y el 1 de enero salen cerrados.";
  } },
  // 24 dic 2026: la web decía «Sin pagar nada ahora» y «Pagas al terminar», y a la vez pedía la mitad por Yape en el Impecable y la Exposición.
  { k: "sinAdelanto", puede: () => puedeEditar("servicios") && puedeAjuste("reservas"), hacer() {
    const con = lista("servicios").filter(s => s.adelanto);
    con.forEach(s => cambiar("servicios", s.id, { adelanto: false }));
    fijarAjuste("reservas", Object.assign({}, ajuste("reservas", {}) || {}, { adelantoDesdeMin: 600 }));
    return "Las reservas ya no piden adelanto: se paga al terminar, como dice la web. Si lo quieren de vuelta: Configuración › Horario y reservas.";
  } }
];
export function migrar() {
  try {
    if (!estado.cargado || !puedeAjuste("migraciones")) return false;
    let hechas = ajuste("migraciones", {}) || {};
    const avisos = [];
    ARREGLOS.forEach(m => {
      if (hechas[m.k] || !m.puede()) return;
      let txt = "";
      try { txt = m.hacer() || ""; } catch (e) { console.warn(m.k, e); return; }
      hechas = Object.assign({}, hechas, { [m.k]: Date.now() });
      fijarAjuste("migraciones", hechas);
      if (txt) avisos.push(txt);
    });
    if (avisos.length) alMigrar(avisos);
    return avisos.length > 0;
  } catch (e) { console.warn(e); return false; }
}

let arrancado = false;
export function arrancarSync() {
  if (arrancado) return;
  arrancado = true;
  setInterval(() => { if (document.visibilityState === "visible") { if (COLA.length) enviar(); traerSeguro(); } }, 40000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { enviar(); traerSeguro(); } });
  window.addEventListener("online", () => { reintentos = 0; enviar(); traerSeguro(); });
  window.addEventListener("offline", () => fijarSync("sinred", "Sin internet"));
  window.addEventListener("pagehide", () => volcar());
  enviar(); traerSeguro();
}

// ---------------------------------------------------------------- fotos
/** Guarda la foto en el equipo y devuelve una referencia "local:…" que se cambia sola cuando sube a Drive */
export async function agregarFoto(dataUrl, tipo = "orden", nombre = "") {
  const lid = llave(12), f = { lid, data: dataUrl, tipo, nombre, creado: Date.now() };
  FOTOS.set(lid, f); estado.fotos = FOTOS.size;
  if (db) { try { const t = db.transaction("fotos", "readwrite"); t.objectStore("fotos").put(f); await hecho(t); } catch (e) { } }
  programarEnvio(300);
  notificar();
  return "local:" + lid;
}
async function subirFotos() {
  for (const f of Array.from(FOTOS.values())) {
    if (!REAL[f.lid]) {
      try {
        const j = await api("subirFoto", { data: f.data, tipo: f.tipo, nombre: f.nombre }, { espera: 120000 });
        REAL = Object.assign({}, REAL, { [f.lid]: j.id }); ponerKv("real", REAL);
        VISTA[j.id] = f.data;
      } catch (err) {
        if (err.codigo === "RED" || err.codigo === "SESION" || err.codigo === "SIN_URL") throw err;
        if (pasajero(err) && ++tropiezos < 12) throw err;     // la foto se queda en el equipo hasta que suba
        alRechazo({ e: "fotos", op: "foto" }, err.message);
      }
    }
    if (REAL[f.lid]) reemplazarReferencias(f.lid);
    FOTOS.delete(f.lid); estado.fotos = FOTOS.size;
    if (db) { try { const t = db.transaction("fotos", "readwrite"); t.objectStore("fotos").delete(f.lid); await hecho(t); } catch (e) { } }
    notificar();
  }
}
function reemplazarReferencias(lid) {
  const viejo = "local:" + lid;
  Object.keys(L).forEach(e => {
    Array.from(L[e].values()).forEach(r => { if (JSON.stringify(r).includes(viejo)) guardar(e, r); });
  });
  Object.keys(AJ).forEach(k => { if (JSON.stringify(AJ[k]).includes(viejo)) fijarAjuste(k, AJ[k]); });
}
/** Dirección para mostrar una foto (local, recién subida o en Drive) */
export function srcFoto(ref, ancho = 800) {
  if (!ref) return "";
  ref = String(ref);
  if (ref.startsWith("data:") || ref.startsWith("http")) return ref;
  if (ref.startsWith("local:")) {
    const lid = ref.slice(6);
    if (FOTOS.has(lid)) return FOTOS.get(lid).data;
    if (REAL[lid]) ref = REAL[lid]; else return "";
  }
  if (VISTA[ref]) return VISTA[ref];
  return `https://drive.google.com/thumbnail?id=${encodeURIComponent(ref)}&sz=w${ancho}`;
}
export const fotoPendiente = ref => String(ref || "").startsWith("local:") && FOTOS.has(String(ref).slice(6));
export const idReal = ref => { ref = String(ref || ""); return ref.startsWith("local:") ? REAL[ref.slice(6)] || "" : ref; };
/** Trae fotos como datos (para dibujarlas en el estudio sin que el navegador las bloquee) */
export async function fotosComoDatos(refs) {
  const out = {}, faltan = [];
  refs.forEach(r => {
    const s = srcFoto(r);
    if (s.startsWith("data:")) out[r] = s; else { const id = idReal(r); if (id) faltan.push([r, id]); }
  });
  if (faltan.length) {
    const j = await api("fotos", { ids: faltan.map(x => x[1]) });
    faltan.forEach(([r, id]) => { if (j.fotos[id]) { out[r] = j.fotos[id]; VISTA[id] = j.fotos[id]; } });
  }
  return out;
}

// ---------------------------------------------------------------- sesión y respaldo
export const hayPendientes = () => COLA.length + FOTOS.size;
export async function salir() {
  try { await api("salir", {}, { espera: 8000 }); } catch (e) { }
  await borrarLocal(true);
}
/** A este equipo le quitaron el acceso (se perdió, o esa persona ya no trabaja aquí): no queda nada guardado */
export async function borrarTodo() {
  await borrarLocal(true); fijarEquipo("");
  [localStorage, sessionStorage].forEach(s => { try { Object.keys(s).filter(k => k.startsWith("autocare.") && k !== "autocare.tema" && k !== "autocare.mov").forEach(k => s.removeItem(k)); } catch (e) { } });
  try { if (db) { db.close(); db = null; } indexedDB.deleteDatabase(DB_NOMBRE); } catch (e) { }
}
export async function borrarLocal(conToken) {
  if (conToken) {
    fijarToken("");
    // restos con nombres de clientes o tareas que otra persona no debería encontrar
    ["autocare.esquema", "autocare.friday.tiempos", "autocare.friday.visto"].forEach(k => { try { localStorage.removeItem(k); } catch (e) { } });
  }
  Object.keys(L).forEach(e => delete L[e]);
  Object.keys(ARR).forEach(e => delete ARR[e]);
  AJ = {}; YO = null; SRV = null; REV = 0; COLA = []; REAL = {}; FOTOS.clear();
  estado.cargado = false; estado.pendientes = 0; estado.fotos = 0;
  if (db) {
    try { const t = db.transaction(["reg", "kv", "fotos"], "readwrite"); ["reg", "kv", "fotos"].forEach(s => t.objectStore(s).clear()); await hecho(t); } catch (e) { }
  }
  notificar();
}
export function fijarYo(u) { YO = u; ponerKv("yo", YO); notificar(); }
export function copiaLocal() {
  const datos = {};
  Object.keys(L).forEach(e => (datos[e] = Array.from(L[e].values())));
  return { app: "autocare", tipo: "copia del equipo", fecha: new Date().toISOString(), datos, ajustes: AJ, pendientes: COLA };
}
