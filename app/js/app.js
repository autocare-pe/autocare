// AUTOCARE · armazón de la app: menú, rutas, barra superior, búsqueda y botón "+"
import { html, useState, useEffect, useMemo, useRef } from "../vendor/preact-htm.js";
import * as D from "./datos.js";
import { Icono, Logo, LogoHorizontal, Boton, Hoja, Capas, menu, capaExtra, aviso, useSalto, Esqueleto } from "./ui.js";
import { GUIAS } from "./guias.js";
import { clases, coincide, nombreDe, telBonito, esMovil, fechaCorta, plural, hoy as hoyISO } from "./util.js";
import { srcFoto } from "./datos.js";
import { cuadros } from "../../assets/movimiento.js";
import { soyWhatsapp, bandeja, caminosPorAvisar, modoTrabajo } from "./negocio.js";

// ---------------------------------------------------------------- menú
export const NAV = [
  { g: "", items: [{ r: "", n: "Mi día", i: "sun" }] },
  { g: "Dirección", items: [
    { r: "piloto", n: "Piloto automático", i: "bot", d: "Lo que la app hace sola: avisos por Telegram y WhatsApp listos para enviar" },
    { r: "tablero", n: "Tablero", i: "layout-dashboard", mod: "direccion", d: "Tus indicadores en 4 perspectivas" },
    { r: "plan", n: "Plan y revisión", i: "target", mod: "direccion", d: "Prioridades del trimestre, revisión semanal y mejoras" }] },
  { g: "Operación", items: [
    { r: "agenda", n: "Agenda", i: "calendar-days", mod: "agenda", d: "Citas, reservas web y capacidad" },
    { r: "ordenes", n: "Órdenes de servicio", i: "clipboard-list", mod: "ordenes", d: "Llegada, trabajo, revisión y entrega" }] },
  { g: "Clientes y ventas", items: [
    { r: "clientes", n: "Clientes", i: "users", mod: "clientes", d: "Ficha completa, vehículos y segmentos" },
    { r: "ventas", n: "Ventas", i: "filter", mod: "comercial", d: "Embudo, cotizaciones y seguimientos" },
    { r: "campanas", n: "Campañas", i: "megaphone", mod: "comercial", d: "Mensajes por tipo de cliente y plantillas" }] },
  { g: "Marketing", items: [
    { r: "contenido", n: "Contenido", i: "calendar-range", mod: "marketing", d: "Calendario, estudio de diseño y publicación" },
    { r: "resultados", n: "Resultados", i: "chart-column", mod: "marketing", d: "Redes, canales que traen clientes y reseñas" },
    { r: "merch", n: "Merchandising", i: "shirt", mod: "marketing", d: "Polo, gorra, stickers y sus QR con gancho" },
    { r: "fidelidad", n: "Fidelidad y planes", i: "gift", mod: "clientes", d: "Sellos, referidos, planes y membresías" }] },
  { g: "Administración", items: [
    { r: "finanzas", n: "Finanzas", i: "wallet", mod: "finanzas", d: "Caja, por cobrar, gastos, reparto y rentabilidad" },
    { r: "inventario", n: "Inventario", i: "package", mod: "inventario", d: "Productos, movimientos, compras y proveedores" },
    { r: "activos", n: "Activos y vehículo", i: "car", mod: "activos", d: "Equipos, mantenimientos y depreciación" }] },
  { g: "Sistema", items: [{ r: "config", n: "Configuración", i: "settings", d: "Negocio, servicios, horario, usuarios e integraciones" }, { r: "datos", n: "Mis datos", i: "database", d: "Practicar, corregir y borrar datos" }, { r: "ayuda", n: "Ayuda", i: "circle-help", d: "Primeros pasos, uso diario, WhatsApp Business, Google y redes" }] }
];
const VISTAS = {
  "": () => import("./vistas/inicio.js"), agenda: () => import("./vistas/agenda.js"), ordenes: () => import("./vistas/ordenes.js"),
  clientes: () => import("./vistas/clientes.js"), ventas: () => import("./vistas/ventas.js"), campanas: () => import("./vistas/campanas.js"),
  contenido: () => import("./vistas/contenido.js"), resultados: () => import("./vistas/resultados.js"), fidelidad: () => import("./vistas/fidelidad.js"),
  finanzas: () => import("./vistas/finanzas.js"), inventario: () => import("./vistas/inventario.js"), activos: () => import("./vistas/activos.js"),
  piloto: () => import("./vistas/piloto.js"), tablero: () => import("./vistas/tablero.js"), plan: () => import("./vistas/plan.js"), config: () => import("./vistas/config.js"), ayuda: () => import("./vistas/ayuda.js"), datos: () => import("./vistas/datos.js"), arranque: () => import("./vistas/arranque.js"), merch: () => import("./vistas/merch.js"), mas: () => import("./vistas/mas.js")
};
// Enlaces que manda el servidor por Telegram
const ALIAS = { comercial: "ventas", direccion: "tablero", marketing: "contenido" };
export const puedeRuta = it => !it.mod || D.puede(it.mod, 1);
// Menú más simple: cada persona ve primero las secciones de sus áreas (las demás, en «Ver todas las secciones»)
const MOD_AREAS = { tablero: ["pagos"], agenda: ["campo", "ventas", "logistica"], ordenes: ["campo", "pagos"], ventas: ["ventas"], campanas: ["ventas", "marketing"],
  contenido: ["marketing"], resultados: ["marketing"], merch: ["marketing"], fidelidad: ["ventas", "marketing"], finanzas: ["pagos"], inventario: ["campo", "logistica"], activos: ["campo", "logistica"] };
// Secciones por etapas. Es el método de las «ruedas de entrenamiento» (Carroll y Carrithers, 1984, Communications of
// the ACM): quienes empezaron con las funciones avanzadas guardadas aprendieron más rápido, con menos errores, y
// después dominaron mejor el sistema completo. Aquí nada se quita (Ley de Tesler: la complejidad no desaparece, la
// carga el programa): lo que todavía no toca queda en «Ver todas las secciones» y se abre solo cuando el negocio llega.
// Los cortes son los del plan: 10 servicios (ya hay clientes a quienes fidelizar) y 40 (la meta del mes).
export const ETAPAS = [
  { n: "Lanzamiento", hasta: 10, r: [] },
  { n: "Primeros clientes", hasta: 40, r: ["fidelidad", "campanas", "resultados", "activos"] },
  { n: "Negocio en marcha", hasta: Infinity, r: ["tablero", "plan", "merch"] }];
let ET = { ref: null, pref: "", v: null };
export function etapa() {
  let pref = "etapas"; try { pref = localStorage.getItem("autocare.secciones") || "etapas"; } catch (e) { }
  const l = D.lista("ordenes");
  if (ET.ref === l && ET.pref === pref) return ET.v;
  const hechos = l.filter(o => o.estado === "entregado" && !o.prueba).length;
  const i = pref === "todas" || hechos >= 40 ? 2 : hechos >= 10 ? 1 : 0;
  ET = { ref: l, pref, v: { i, n: ETAPAS[i].n, hechos, falta: i < 2 ? ETAPAS[i].hasta - hechos : 0, todas: pref === "todas" } };
  return ET.v;
}
// Lo que ya usas no se esconde: con el plan escrito o prioridades cargadas, «Plan y revisión» se ve desde el lanzamiento,
// porque la revisión semanal sirve desde la semana 1 (ciclo de Deming: planear, hacer, revisar, ajustar).
const EN_USO = { plan: D.planEnUso };
export const esDeEtapa = it => { const e = ETAPAS.findIndex(x => x.r.includes(it.r)); return e < 1 || e <= etapa().i || !!(EN_USO[it.r] && EN_USO[it.r]()); };
export const guardadas = () => itemsNav().filter(puedeRuta).filter(it => !esDeEtapa(it));
export const esMio = it => { const a = MOD_AREAS[it.r]; return (!a || a.some(x => D.tengoArea(x))) && esDeEtapa(it); };
export const itemsNav = () => NAV.flatMap(g => g.items);
// El menú en el orden del trabajo de cada puesto (Cooper: diseñar para cada persona; Krug: lo que más usas, primero).
// Oficina: los mismos números que sus prioridades en «Mi día». Campo: lo que se usa en la calle, arriba.
const ORDEN_NAV = {
  campo: [{ g: "", r: [""] }, { g: "1 · Antes de salir", r: ["inventario", "activos"] }, { g: "2 · En el servicio", r: ["agenda", "ordenes"] }, { g: "3 · Después del servicio", r: ["clientes", "fidelidad"] },
    { g: "Oficina", r: ["ventas", "finanzas", "campanas", "contenido", "resultados", "merch"] }, { g: "Dirección", r: ["piloto", "tablero", "plan"] }, { g: "Sistema", r: ["config", "datos", "ayuda"] }],
  oficina: [{ g: "", r: [""] }, { g: "1 · Responder", r: ["ventas"] }, { g: "2 · Acompañar el servicio", r: ["ordenes", "clientes"] }, { g: "3 · Cobros", r: ["finanzas"] },
    { g: "4 · Preparar mañana", r: ["agenda"] }, { g: "5 · Hacer crecer", r: ["campanas", "contenido", "fidelidad", "resultados", "merch"] }, { g: "6 · Compras y logística", r: ["inventario", "activos"] },
    { g: "Dirección", r: ["piloto", "tablero", "plan"] }, { g: "Sistema", r: ["config", "datos", "ayuda"] }]
};
export function navOrdenado() {
  const todos = itemsNav(), orden = ORDEN_NAV[modoTrabajo()] || ORDEN_NAV.oficina, usados = new Set(orden.flatMap(g => g.r));
  const grupos = orden.map(g => ({ g: g.g, items: g.r.map(r => todos.find(i => i.r === r)).filter(Boolean) }));
  const resto = todos.filter(i => !usados.has(i.r));
  return resto.length ? [...grupos, { g: "Otros", items: resto }] : grupos;
}

// ---------------------------------------------------------------- rutas (#/agenda/cita/123)
function leerRuta() {
  let partes = decodeURI(location.hash.replace(/^#\/?/, "")).split("?")[0].split("/").filter(Boolean);
  if (ALIAS[partes[0]]) {
    if (partes[0] === "marketing" && partes[1] === "contenido") partes = ["contenido", ...partes.slice(2)];
    else partes = [ALIAS[partes[0]], ...partes.slice(1)];
  }
  const q = {}; (location.hash.split("?")[1] || "").split("&").filter(Boolean).forEach(x => { const [k, v] = x.split("="); q[k] = decodeURIComponent(v || ""); });
  return { modulo: partes[0] || "", partes: partes.slice(1), q, hash: location.hash };
}
export function ir(ruta, reemplazar) {
  const h = "#/" + String(ruta || "").replace(/^#?\/?/, "");
  if (reemplazar) history.replaceState(null, "", h); else if (location.hash !== h) location.hash = h;
  if (reemplazar) window.dispatchEvent(new HashChangeEvent("hashchange"));
}
export function useRuta() {
  const [r, setR] = useState(leerRuta);
  useEffect(() => { const f = () => setR(leerRuta()); window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); }, []);
  return r;
}
let tituloActual = "";
const subsTitulo = new Set();
export function usarTitulo(t) { useEffect(() => { tituloActual = t || ""; subsTitulo.forEach(f => f(t)); document.title = (t ? t + " · " : "") + "AUTOCARE"; }, [t]); }

// ---------------------------------------------------------------- abrir formularios desde cualquier parte
export async function abrir(cargar, nombre, props = {}) {
  const m = await cargar();
  const Comp = m[nombre];
  const cerrar = r => { capaExtra(null); if (props.alCerrar) props.alCerrar(r); };
  capaExtra(html`<${Comp} ...${props} cerrar=${cerrar} />`);
}
export const CREAR = [
  { n: "Nueva cita", i: "calendar-plus", mod: "agenda", f: () => abrir(VISTAS.agenda, "FormCita") },
  { n: "Nueva orden de servicio", i: "clipboard-list", mod: "ordenes", f: () => abrir(VISTAS.ordenes, "NuevaOrden") },
  { n: "Registrar cobro", i: "banknote", mod: "finanzas", f: () => abrir(VISTAS.finanzas, "FormCobro") },
  { n: "Registrar gasto", i: "receipt", mod: "finanzas", alt: ["inventario", "activos"], f: () => abrir(VISTAS.finanzas, "FormGasto") },
  { n: "Nuevo cliente", i: "user-plus", mod: "clientes", f: () => abrir(VISTAS.clientes, "FormCliente", { alGuardar: c => ir("clientes/" + c.id) }) },
  { n: "Nueva consulta (prospecto)", i: "message-circle", mod: "comercial", f: () => abrir(VISTAS.ventas, "FormLead") },
  { n: "Nuevo seguimiento", i: "list-checks", mod: "comercial", alt: ["agenda", "clientes"], f: () => abrir(VISTAS.ventas, "FormTarea") },
  { n: "Nueva publicación", i: "wand-sparkles", mod: "marketing", f: () => ir("contenido/estudio") }
];
export function menuCrear() {
  menu("Crear", CREAR.filter(c => D.puede(c.mod, 2) || (c.alt || []).some(m => D.puede(m, 2))).map(c => ({ n: c.n, icono: c.i, f: c.f })));
}

// ---------------------------------------------------------------- cuentas en el menú
function cuentas() {
  const H = new Date().toISOString().slice(0, 10);
  return {
    agenda: D.lista("citas").filter(c => c.estado === "solicitada" && c.fecha >= H).length,
    ordenes: D.lista("ordenes").filter(o => ["recepcion", "proceso", "calidad", "listo"].includes(o.estado)).length,
    ventas: D.lista("leads").filter(l => l.etapa === "nuevo").length,
    "": (() => { try { return soyWhatsapp() ? bandeja().length + caminosPorAvisar().length : 0; } catch (e) { return 0; } })()   // mensajes por enviar
  };
}

// Cuando un contador sube, el ícono «suena» una vez y el número salta (Weinschenk: el movimiento atrae la mirada).
// Cada menú lleva su propia cuenta de lo que ya vio.
function vigia() { const antes = {}, golpes = {}; return (k, n) => { n = n || 0; if (n > (antes[k] || 0)) golpes[k] = (golpes[k] || 0) + 1; antes[k] = n; return golpes[k] || 0; }; }
const golpeTab = vigia(), golpeLat = vigia();
function Marca() {
  const n = D.ajuste("negocio", {});
  return html`<a class="marca" href="#/" style="display:block"><${LogoHorizontal} /><span class="marca-esl">${n.eslogan || "Gestión del negocio"}</span></a>`;
}
function Lateral({ ruta }) {
  const c = cuentas(), u = D.yo() || {}, [todo, setTodo] = useState(false);
  const ocultos = itemsNav().filter(puedeRuta).filter(it => !esMio(it)).length, caja = useSalto(".nav-item.activo", ruta.modulo, { alto: 0 });
  return html`<aside class="lateral" aria-label="Menú principal" ref=${caja}>
    <${Marca} />
    ${navOrdenado().map(g => {
      const items = g.items.filter(puedeRuta).filter(it => todo || esMio(it) || ruta.modulo === it.r || c[it.r] > 0);
      if (!items.length) return null;
      return html`${g.g && html`<div class="nav-grupo">${g.g}</div>`}
        ${items.map(it => { const n = c[it.r] || 0, g = golpeLat(it.r, n); return html`<a class=${clases("nav-item", ruta.modulo === it.r && "activo")} href=${"#/" + it.r} title=${it.n}>
          <${Icono} n=${it.i} clase=${n > 0 && g > 0 ? "suena" : ""} key=${"i" + g} /><span>${it.n}</span>${n ? html`<span class="cuenta" key=${"n" + n}>${n}</span>` : null}</a>`; })}`;
    })}
    ${ocultos > 0 && html`<button class="nav-item" aria-label=${todo ? "Ver menos" : "Ver todas las secciones"} aria-expanded=${!!todo} style="width:100%;background:none;border:0;cursor:pointer;text-align:left" onClick=${() => setTodo(!todo)}><${Icono} n=${todo ? "chevron-up" : "chevron-down"} /><span>${todo ? "Ver menos" : "Ver todas las secciones"}</span></button>`}
    ${ocultos > 0 && !todo && guardadas().length > 0 && html`<p class="nav-etapa">Etapa ${etapa().i + 1} de 3 · ${etapa().n}. Lo demás se abre solo al llegar a ${ETAPAS[etapa().i].hasta} servicios (llevas ${etapa().hechos}).</p>`}
    <div class="lateral-pie">
      <a class="yo" href="#/config/cuenta" title="Mi cuenta"><span class="avatar">${(u.nombre || "?").slice(0, 1).toUpperCase()}</span><div><b>${u.nombre}</b><small>${u.rol === "admin" ? "Administrador" : u.rol === "ventas" ? "Ventas" : "Técnico"}</small></div></a>
    </div>
  </aside>`;
}
function EstadoSync({ chico }) {
  const e = D.estado, p = e.pendientes + e.fotos;
  const txt = e.sync === "enviando" ? "Guardando…" : e.sync === "sinred" ? (p ? `${plural(p, "cambio")} por enviar` : "Sin internet") : e.sync === "error" ? "No se pudo guardar" : p ? `${p} por enviar` : "Guardado";
  const clic = () => {
    if (e.sync === "error") aviso(e.error || "Revisa tu conexión.", { error: true, accion: { n: "Reintentar", f: () => D.enviar() } });
    else { D.enviar(); D.traerSeguro(); aviso(p ? "Enviando tus cambios…" : "Todo está guardado en tu hoja de Google.", { icono: "cloud" }); }
  };
  return html`<button class=${clases("sync", e.sync)} onClick=${clic} title=${e.error || txt}><span class="punto"></span>${!chico && html`<span>${txt}</span>`}</button>${e.sync === "enviando" && html`<span class="cg-barra cg-tarde sync-linea" aria-hidden="true"></span>`}`;
}
// ---------------------------------------------------------------- ayuda de cada pantalla (botón «?»)
// FRIDAY vive en friday-*.js: su cuerpo (el logo vivo) llega un momento después de abrir la app, para no pesarle al arranque.
const cuerpoFriday = () => import("./friday-cuerpo.js");
export function abrirFriday(frase) {
  // si la tocan antes de que llegue su cuerpo, se espera un momento
  cuerpoFriday().then(() => import("./friday-base.js")).then(m => { let n = 0; const va = () => (m.hayOyentes() || n++ > 20 ? (m.decir("abrir", {}), frase && import("./friday-hilo.js").then(h => setTimeout(() => h.enviar(frase), 350))) : setTimeout(va, 100)); va(); })
    .catch(() => aviso("FRIDAY no pudo abrirse. Revisa tu conexión e inténtalo otra vez.", { error: true }));
}
function FridayFlotante({ sobre }) {
  const [Cuerpo, setCuerpo] = useState(null);
  useEffect(() => {
    let vivo = true, t = 0; const cargar = () => cuerpoFriday().then(m => { if (vivo) setCuerpo(() => m.default); }).catch(() => { t = setTimeout(cargar, 20000); });
    t = setTimeout(cargar, 500); return () => { vivo = false; clearTimeout(t); };
  }, []);
  return Cuerpo ? html`<${Cuerpo} sobre=${sobre} />` : null;
}
export function abrirGuia(modulo) { capaExtra(html`<${GuiaPantalla} modulo=${modulo} cerrar=${() => capaExtra(null)} />`); }
function GuiaPantalla({ modulo, cerrar }) {
  const g = GUIAS[modulo] || GUIAS[""];
  return html`<${Hoja} titulo=${"Cómo se usa: " + g.t} cerrar=${cerrar} pie=${html`<${Boton} tipo="fantasma" onClick=${() => { cerrar(); ir("ayuda"); }}>Más ayuda<//><${Boton} tipo="primario" onClick=${cerrar}>Entendido<//>`}>
    <div class="guia"><p class="guia-para">${g.para}</p>
      ${g.pasos.length > 0 && html`<h3>Cómo se usa</h3><ol>${g.pasos.map(p => html`<li>${p}</li>`)}</ol>`}
      ${g.datos.length > 0 && html`<h3>Qué significa</h3><dl>${g.datos.map(([t, d]) => html`<dt>${t}</dt><dd>${d}</dd>`)}</dl>`}
      ${g.consejo && html`<p class="guia-consejo"><${Icono} n="lightbulb" />${g.consejo}</p>`}
      ${!D.enPractica() && D.esAdmin() && html`<p class="nota" style="margin-top:14px">¿Quieres probar sin miedo? En <a class="enlace" href="#/datos" onClick=${cerrar}>Mis datos</a> activa el modo práctica y carga datos de ejemplo.</p>`}</div><//>`;
}
const visto = m => { try { return !!localStorage.getItem("autocare.visto." + m); } catch (e) { return true; } };
const marcarVisto = m => { try { localStorage.setItem("autocare.visto." + m, "1"); } catch (e) { } };
function PrimeraVez({ modulo }) {
  const [, rep] = useState(0);
  const g = GUIAS[modulo];
  if (!g || modulo === "arranque" || visto(modulo)) return null;   // el paso a paso ya se explica solo
  const listo = () => { marcarVisto(modulo); rep(x => x + 1); };
  return html`<div class="primera-vez"><${Icono} n="circle-help" /><div><b>¿Primera vez en ${g.t}?</b> ${g.para}
    <div class="btns" style="margin-top:8px"><${Boton} chico tipo="primario" onClick=${() => { listo(); abrirGuia(modulo); }}>Ver cómo se usa<//><${Boton} chico tipo="fantasma" onClick=${listo}>Ya entendí<//></div></div></div>`;
}
function BannerPractica() {
  if (!D.enPractica()) return null;
  return html`<a class="banner-practica" href="#/datos"><${Icono} n="flask-conical" t=${16} /><span><b>Modo práctica</b><span class="solo-ancho"> · lo que crees se borra junto después</span></span><span class="ir">Mis datos ›</span></a>`;
}
// GitHub publica por su cuenta otra copia de la app, sin las protecciones de Cloudflare. Si alguien la abre, se le dice cuál es la buena.
function BannerCopia() {
  if (!/(^|\.)github\.io$/.test(location.hostname)) return null;
  const p = D.estado.pendientes + D.estado.fotos;
  return html`<a class="banner-practica" href="https://autocare-pe.pages.dev/app/"><${Icono} n="circle-alert" t=${16} /><span><b>Esta es la copia antigua.</b> ${p ? "Espera a que diga «Guardado» y abre la buena." : "Abre la app buena y agrégala a tu pantalla de inicio."}</span><span class="ir">Abrir ›</span></a>`;
}
function Barra({ titulo, abrirPaleta, modulo }) {
  const [borde, setBorde] = useState(false);
  useEffect(() => { const f = () => setBorde(window.scrollY > 4); window.addEventListener("scroll", f, { passive: true }); return () => window.removeEventListener("scroll", f); }, []);
  return html`<header class=${clases("barra", borde && "con-borde")}>
    <span class="barra-titulo">${titulo}</span>
    <button class="barra-buscar" onClick=${abrirPaleta}><${Icono} n="search" t=${17} /><span>Buscar cliente, placa, orden…</span><kbd>${/Mac/.test(navigator.platform) ? "⌘K" : "Ctrl K"}</kbd></button>
    <${EstadoSync} />
    <${Boton} tipo="fantasma" icono="circle-help" titulo="¿Cómo se usa esta pantalla?" onClick=${() => abrirGuia(modulo)} />
    <${Boton} icono="friday" titulo="FRIDAY, tu asistente (Ctrl J)" clase="btn-friday" onClick=${() => abrirFriday()}>FRIDAY<//>
    <${Boton} tipo="primario" icono="plus" onClick=${menuCrear}>Nuevo<//>
  </header>`;
}
function BarraMovil({ titulo, abrirPaleta, modulo }) {
  return html`<header class="barra-movil">
    <${Logo} />
    <span class="titulo">${titulo}</span>
    <${EstadoSync} chico />
    <${Boton} tipo="fantasma" icono="circle-help" titulo="¿Cómo se usa esta pantalla?" onClick=${() => abrirGuia(modulo)} />
    <${Boton} tipo="fantasma" icono="search" titulo="Buscar" onClick=${abrirPaleta} />
  </header>`;
}
// Pestañas de abajo según el puesto: en campo, lo de la calle; en oficina, responder primero
const TABS = {
  campo: [{ r: "", n: "Mi día", i: "sun" }, { r: "agenda", n: "Agenda", i: "calendar-days", mod: "agenda" }, { r: "ordenes", n: "Órdenes", i: "clipboard-list", mod: "ordenes" }, { r: "clientes", n: "Clientes", i: "users", mod: "clientes" }],
  oficina: [{ r: "", n: "Mi día", i: "sun" }, { r: "ventas", n: "Ventas", i: "filter", mod: "comercial" }, { r: "agenda", n: "Agenda", i: "calendar-days", mod: "agenda" }, { r: "ordenes", n: "Órdenes", i: "clipboard-list", mod: "ordenes" }]
};
function Tabbar({ ruta }) {
  const c = cuentas();
  const tabs = (TABS[modoTrabajo()] || TABS.campo).filter(puedeRuta);
  const enMas = !tabs.some(t => t.r === ruta.modulo), caja = useSalto(".activo", enMas ? "mas" : ruta.modulo, { alto: -9 });
  return html`<nav class="tabbar" ref=${caja} style=${{ gridTemplateColumns: `repeat(${tabs.length + 1}, 1fr)` }} aria-label="Navegación">
    ${tabs.map(t => { const n = c[t.r] || 0, g = golpeTab(t.r, n); return html`<a class=${clases("tab", ruta.modulo === t.r && "activo")} href=${"#/" + t.r}><${Icono} n=${t.i} clase=${n > 0 && g > 0 ? "suena" : ""} key=${"i" + g} /><span>${t.n}</span>${n ? html`<span class="cuenta" key=${"n" + n}>${n}</span>` : null}</a>`; })}
    ${(() => { const n = tabs.some(t => t.r === "ventas") ? 0 : c.ventas || 0, g = golpeTab("mas", n); return html`<a class=${clases("tab", enMas && "activo")} href="#/mas"><${Icono} n="layout-grid" clase=${n > 0 && g > 0 ? "suena" : ""} key=${"i" + g} /><span>Más</span>${n ? html`<span class="cuenta" key=${"n" + n}>${n}</span>` : null}</a>`; })()}
  </nav>`;
}

// ---------------------------------------------------------------- búsqueda rápida
function Paleta({ cerrar }) {
  const [q, setQ] = useState(""), [sel, setSel] = useState(0);
  const inp = useRef();
  useEffect(() => { inp.current && inp.current.focus(); }, []);
  const res = useMemo(() => {
    const out = [];
    const t = q.trim();
    const paginas = itemsNav().filter(puedeRuta).filter(i => !t || coincide(i.n + " " + (i.d || ""), t)).map(i => ({ g: "Ir a", t: i.n, s: "", i: i.i, f: () => ir(i.r) }));
    if (!t) return [...CREAR.filter(c => D.puede(c.mod, 2)).slice(0, 5).map(c => ({ g: "Crear", t: c.n, i: c.i, f: c.f })), ...paginas];
    const vehs = D.lista("vehiculos");
    if (D.puedeVer("clientes")) D.lista("clientes").forEach(c => {
      const placas = vehs.filter(v => v.clienteId === c.id).map(v => v.placa + " " + (v.marca || "")).join(" ");
      if (coincide(nombreDe(c) + " " + c.tel + " " + placas + " " + (c.codigo || ""), t)) out.push({ g: "Clientes", t: nombreDe(c), s: telBonito(c.tel), i: "user", f: () => ir("clientes/" + c.id) });
    });
    if (D.puedeVer("ordenes")) D.lista("ordenes").forEach(o => { if (coincide((o.numero || "") + " " + (o._cliente || "") + " " + (o._vehiculo || ""), t)) out.push({ g: "Órdenes", t: (o.numero || "Orden") + " · " + (o._cliente || ""), s: fechaCorta(o.fecha), i: "clipboard-list", f: () => ir("ordenes/" + o.id) }); });
    if (D.puedeVer("cotizaciones")) D.lista("cotizaciones").forEach(c => { if (coincide((c.numero || "") + " " + (c._cliente || ""), t)) out.push({ g: "Cotizaciones", t: (c.numero || "Cotización") + " · " + (c._cliente || ""), s: fechaCorta(c.fecha), i: "file-text", f: () => ir("ventas/cotizaciones/" + c.id) }); });
    if (D.puedeVer("leads")) D.lista("leads").forEach(l => { if (!l.clienteId && coincide(l.nombre + " " + (l.tel || ""), t)) out.push({ g: "Prospectos", t: l.nombre, s: l.etapa, i: "filter", f: () => ir("ventas/lead/" + l.id) }); });
    if (D.puedeVer("productos")) D.lista("productos").forEach(p => { if (coincide(p.nombre + " " + (p.marca || ""), t)) out.push({ g: "Inventario", t: p.nombre, s: "stock " + (p.stock || 0), i: "package", f: () => ir("inventario/producto/" + p.id) }); });
    return [...out.slice(0, 40), ...paginas];
  }, [q]);
  useEffect(() => setSel(0), [q]);
  const elegir = r => { cerrar(); r.f(); };
  const tecla = e => {
    if (e.key === "ArrowDown") { e.preventDefault(); setSel(s => Math.min(res.length - 1, s + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSel(s => Math.max(0, s - 1)); }
    else if (e.key === "Enter" && res[sel]) { e.preventDefault(); elegir(res[sel]); }
    else if (e.key === "Escape") cerrar();
  };
  let grupo = "";
  return html`<div class="velo" onClick=${cerrar}></div><div class="paleta" role="dialog" aria-label="Buscar">
    <div class="paleta-entrada"><${Icono} n="search" /><input ref=${inp} value=${q} onInput=${e => setQ(e.currentTarget.value)} onKeyDown=${tecla} placeholder="Nombre, celular, placa, número de orden…" /><${Boton} tipo="fantasma" chico onClick=${cerrar}>Cerrar<//></div>
    <div class="paleta-lista">
      ${res.length ? res.map((r, i) => {
        const cab = r.g !== grupo ? (grupo = r.g, html`<div class="paleta-grupo">${r.g}</div>`) : null;
        return html`${cab}<button class=${clases("paleta-item", i === sel && "sel")} onMouseEnter=${() => setSel(i)} onClick=${() => elegir(r)}><${Icono} n=${r.i} /><span class="t">${r.t}</span>${r.s && html`<span class="s">${r.s}</span>`}</button>`;
      }) : html`<p class="nota" style="padding:16px">No encontré nada con «${q}».</p>`}
    </div></div>`;
}

// Accesos directos: los íconos del escritorio y el menú del ícono instalado abren la app justo donde se necesita.
// Solo estas palabras hacen algo, y ninguna guarda ni borra nada: un enlace ajeno no puede darle órdenes a FRIDAY.
const ATAJOS = { friday: { "": "", dia: "Empecemos el día", cierre: "Cierra el día", trucos: "Trucos", placa: "Tapa una placa", horas: "Historia con mis horas libres", clases: "Enséñame a usar la app", revisar: "¿Funciona todo?" }, crear: { cita: "Nueva cita", cobro: "Registrar cobro", gasto: "Registrar gasto", cliente: "Nuevo cliente" } };
function atajo(r) {
  const l = Object.keys(ATAJOS).includes(r.modulo) && ATAJOS[r.modulo], k = r.partes[0] || ""; if (!l) return; ir("", true); if (!Object.keys(l).includes(k)) return;
  if (r.modulo === "friday") abrirFriday(l[k]); else { const c = CREAR.find(x => x.n === l[k]); if (c && (D.puede(c.mod, 2) || (c.alt || []).some(m => D.puede(m, 2)))) c.f(); }
}

// ---------------------------------------------------------------- la app
const cacheVistas = {};
// Los botones sin color se llenan de cuadritos desde donde los tocas (movimiento.js). Se preparan la primera vez que alguien se acerca
["pointerover", "pointerdown"].forEach(k => document.addEventListener(k, e => { const b = e.target.closest && e.target.closest(".btn:not(.primario):not(.fantasma):not(.peligro):not(.verde):not([disabled])"); if (b) cuadros(b); }, { capture: true, passive: true }));
export function App() {
  D.useDatos();
  const ruta = useRuta();
  const clave = VISTAS[ruta.modulo] ? ruta.modulo : "";
  const [mod, setMod] = useState(() => (cacheVistas[clave] ? { clave, m: cacheVistas[clave] } : null));
  const [paleta, setPaleta] = useState(false);
  const [titulo, setTitulo] = useState(tituloActual);
  useEffect(() => {
    subsTitulo.add(setTitulo);
    const limpiar = () => { tituloActual = ""; setTitulo(""); };
    window.addEventListener("hashchange", limpiar);
    return () => { subsTitulo.delete(setTitulo); window.removeEventListener("hashchange", limpiar); };
  }, []);
  useEffect(() => {
    if (cacheVistas[clave]) { setMod({ clave, m: cacheVistas[clave] }); return; }
    let vivo = true;
    VISTAS[clave]().then(m => { cacheVistas[clave] = m; if (vivo) setMod({ clave, m }); }).catch(e => { console.error(e); aviso("No se pudo abrir esta sección. Revisa tu conexión.", { error: true }); });
    return () => { vivo = false; };
  }, [ruta.modulo]);
  useEffect(() => { window.scrollTo(0, 0); }, [ruta.modulo, ruta.partes[0]]);
  useEffect(() => { atajo(ruta); }, [ruta.hash]);
  useEffect(() => {
    const f = e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPaleta(p => !p); } };
    window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f);
  }, []);
  const item = itemsNav().find(i => i.r === ruta.modulo);
  const permitido = !item || puedeRuta(item);
  const Vista = mod && mod.clave === clave && mod.m.default;   // si la sección todavía baja, se ve su forma y no la anterior
  const conFab = ["", "agenda", "ordenes", "clientes"].includes(ruta.modulo) && !ruta.partes.length;
  return html`<div class="app">
    <${Lateral} ruta=${ruta} />
    <div class="principal">
      <${Barra} titulo=${titulo || (item ? item.n : "")} abrirPaleta=${() => setPaleta(true)} modulo=${ruta.modulo} />
      <${BarraMovil} titulo=${titulo || (item ? item.n : "AUTOCARE")} abrirPaleta=${() => setPaleta(true)} modulo=${ruta.modulo} />
      <${BannerCopia} />
      <${BannerPractica} />
      <main class="contenido" id="contenido">
        ${permitido && !ruta.partes.length && html`<${PrimeraVez} key=${ruta.modulo} modulo=${ruta.modulo} />`}
        ${!permitido ? html`<div class="vacio"><h3>No tienes acceso a esta sección</h3><p>Pídele al administrador que te dé permiso en Configuración → Usuarios.</p></div>`
          : Vista ? html`<${Vista} key=${ruta.modulo} ruta=${ruta} />` : html`<${Esqueleto} titulo filas=${4} texto="Abriendo la sección…" />`}
      </main>
    </div>
    <${Tabbar} ruta=${ruta} />
    ${conFab && html`<button class="fab" onClick=${menuCrear} aria-label="Crear"><${Icono} n="plus" /></button>`}
    <${FridayFlotante} sobre=${conFab} />
    ${paleta && html`<${Paleta} cerrar=${() => setPaleta(false)} />`}
    <${Capas} />
  </div>`;
}
