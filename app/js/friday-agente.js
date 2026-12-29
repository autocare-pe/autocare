// AUTOCARE · FRIDAY agente: lo que hace por ti (citas, clientes, mensajes, cobros, pendientes, órdenes y compras).
//
// Cómo trabaja:
//  · Una frase puede traer todo («agenda a Lucía el sábado a las 10 para un Impecable») o solo una parte. Lo que falta
//    lo pregunta de a uno, con opciones para tocar (Grice: decir lo justo; Krug: que no tenga que pensar).
//  · Lo que cambia la agenda, mueve plata o le llega a un cliente se confirma antes. Lo demás lo hace y ofrece «Deshacer».
//  · Recuerda de quién venían hablando: después de «¿quién es Lucía?» basta con «escríbele que ya voy».
//  · Todo pasa en tu aparato. Los mensajes a clientes siempre los envías tú: ella abre WhatsApp con el texto listo.
import * as D from "./datos.js";
import * as N from "./negocio.js";
import { ir } from "./app.js";
import { enviarWa } from "./piezas.js";
import { METODOS, CANALES } from "./esquema.js";
import { hoy, sumarDias, fechaLarga, fechaCorta, diasEntre, soles, n0, norm, nombreDe, primerNombre, telBonito, telNorm, duracion, minutos, hhmm, suma, capital, recorta, mapa, abrir, plural, copiar } from "./util.js";
import { uno, jefe, fechaDe, horaDeFrase, minutosDe, cuando, decirFecha, diaCorto, ahoraMin, serviciosEn, tamanoEn, telEn, placaEn, montoEn, metodoEn, clientesEn, palabras, raiz, puntaje, yoId, PARADA, nomTam, conMetodo } from "./friday-base.js";
import { entenderCharla, responderCharla, armarNota, esLibre } from "./friday-charla.js";
import { MAS, loQueToca, cuenta } from "./friday-mas.js";
import { TALLER } from "./friday-taller.js";

// ---------------------------------------------------------------- de qué venían hablando
export const CTX = { cliente: "", cita: "", espera: null, si: null, no: null, toque: null, nones: null, deshacer: null, ultima: null };
const recuerda = (c, cita) => { if (c) CTX.cliente = c.id || c; if (cita) CTX.cita = cita.id || cita; };
const pregunta = (f, resp) => { CTX.espera = f; return resp; };
const suelta = () => { CTX.espera = null; CTX.si = null; CTX.no = null; };
const PRON = /\b(\w+(?:le|lo|la|les)|le|lo|la|el|ella|ese|esa|este|esta|su|sus)\b/;
const noPuedo = que => ({ texto: `Con tu usuario no puedo ${que}, ${jefe()}.`, sub: "Pídele a quien administra la app que te dé el permiso." });

const btnWa = (tel, texto, n = "Abrir WhatsApp", despues) => ({ n, i: "message-circle", primario: true, f: () => { if (!enviarWa(tel, texto)) return { texto: "Ese cliente no tiene un WhatsApp de 9 dígitos." }; despues && despues(); return { ok: true, texto: uno(["Te abrí WhatsApp con el mensaje. Solo dale a enviar 📲", "Listo en WhatsApp: revísalo y envíalo 📲"]) }; } });
const btnIr = (n, r, i) => ({ n, i, f: () => { ir(r); return { quieta: true }; } });
const btnDecir = (n, t, i) => ({ n, i, di: t || n });
const btnDeshacer = f => { CTX.deshacer = f; return { n: "Deshacer", i: "rotate-ccw", f }; };

// ---------------------------------------------------------------- citas: encontrarlas
export const activasDesde = (f = hoy()) => D.lista("citas").filter(c => c.fecha >= f && N.citaActiva(c)).sort((a, b) => (a.fecha + (a.hora || "99")).localeCompare(b.fecha + (b.hora || "99")));
/** La siguiente parada: la primera cita de hoy que aún no se entrega o, si ya no hay, la próxima */
export function siguienteCita() {
  const H = hoy(), m = ahoraMin();
  return activasDesde(H).find(c => c.fecha > H || c.estado === "en_curso" || c.camino || minutos(c.hora || "23:59") + 90 > m) || null;
}
export const enCurso = () => D.lista("ordenes").filter(o => ["recepcion", "proceso", "calidad", "listo"].includes(o.estado)).sort((a, b) => (b.act || 0) - (a.act || 0))[0] || null;
const filaCita = c => ({ t: `${c.fecha === hoy() ? "" : fechaCorta(c.fecha) + " · "}${c.hora || "sin hora"} · ${c._cliente || "Cliente"}`, d: [c._servicios, c.direccion, c.estado === "solicitada" && "por confirmar"].filter(Boolean).join(" · "), ir: "agenda/cita/" + c.id });
/** De qué cita habla la frase. Devuelve { c } si hay una sola, { l } si pueden ser varias o {} si ninguna. */
function citaEn(txt, { solo, estricto } = {}) {
  let l = activasDesde().filter(c => !solo || c.estado === solo);
  const cs = clientesEn(txt), n = norm(txt), ids = cs.map(c => c.id);
  let porNombre = l.filter(c => ids.includes(c.clienteId));
  if (!porNombre.length) { const P = palabras(txt).map(raiz); porNombre = l.filter(c => !c.clienteId && palabras(c._cliente || "").map(raiz).some(w => w.length > 2 && P.includes(w))); }
  if (cs.length && !porNombre.length) return { cli: cs[0] };
  if (porNombre.length) l = porNombre;
  const f = fechaDe(txt), h = horaDeFrase(txt.replace(/\bde las\b/i, "a las"));
  if (l.length > 1 && f.fecha && l.some(c => c.fecha === f.fecha)) l = l.filter(c => c.fecha === f.fecha);
  if (l.length > 1 && h.hora && l.some(c => c.hora === h.hora)) l = l.filter(c => c.hora === h.hora);
  if (porNombre.length || (l.length === 1 && (f.fecha || h.hora || /\bcita|reserva|siguiente|proxima\b/.test(n)))) return l.length === 1 ? { c: l[0] } : { l };
  if (/\b(siguiente|proxima|primera)\b/.test(n)) { const s = siguienteCita(); return s ? { c: s } : {}; }
  if (estricto) return {};
  const u = D.uno("citas", CTX.cita); if (u && N.citaActiva(u) && (!cs.length)) return { c: u };
  return l.length === 1 ? { c: l[0] } : l.length ? { l } : {};
}
const elegirCita = (l, verbo, f) => pregunta(t => { const e = citaEn(t, { estricto: true }); return e.c && l.some(x => x.id === e.c.id) ? (suelta(), f(e.c)) : null; },
  { texto: `¿Cuál cita ${verbo}?`, filas: l.slice(0, 6).map(c => Object.assign(filaCita(c), { ir: null, toca: () => { suelta(); return f(c); } })) });

// ---------------------------------------------------------------- citas: agendar
const DISTRITOS = ["Cayma", "Yanahuara", "Cerro Colorado", "Sachaca", "Cercado", "José Luis Bustamante y Rivero", "Bustamante", "Paucarpata", "Socabaya", "Mariano Melgar", "Miraflores", "Alto Selva Alegre", "Selva Alegre", "Hunter", "Tiabaya", "Characato", "Sabandía", "Uchumayo", "Umacollo", "Challapampa", "Tahuaycani", "Vallecito", "Zamácola"];
export const distritoEn = t => { const n = " " + norm(t).replace(/[.,;]/g, " ") + " "; return DISTRITOS.find(d => n.includes(" " + norm(d) + " ")) || ""; };
const NO_NOMBRE = new Set("lunes martes miercoles jueves viernes sabado domingo enero febrero marzo abril mayo junio julio agosto setiembre septiembre octubre noviembre diciembre hoy manana pasado proximo proxima cita citas servicio lavado reserva turno cliente clienta senor senora don dona auto carro camioneta suv van sedan pickup express completo impecable exposicion whatsapp instagram facebook tiktok google yape plin efectivo numero celular telefono interesa interesado precio".split(" "));
/** El nombre de alguien que aún no es cliente: «a Pedro Salas», «para la señora Rosa» */
export function nombreEn(txt, previas = "a|para|con|de|cliente|clienta|es") {
  const limpio = telEn(txt).resto.replace(/[,.;:]/g, " ").replace(/\s+/g, " ");
  const sirve = s => { const w = s.trim().split(/\s+/); while (w.length && (NO_NOMBRE.has(norm(w[w.length - 1])) || PARADA.has(norm(w[w.length - 1])))) w.pop(); while (w.length && NO_NOMBRE.has(norm(w[0]))) w.shift(); const r = w.join(" "); return r.length >= 3 && !serviciosEn(r).length && !distritoEn(r) ? r.replace(/(^|\s)([a-záéíóúñ])/g, (m, a, b) => a + b.toUpperCase()).replace(/ (De|Del|La|Las|Los|Y) /g, x => x.toLowerCase()) : ""; };
  let m = limpio.match(new RegExp("\\b(?:" + previas + ")\\s+(?:la\\s+se[ñn]ora\\s+|el\\s+se[ñn]or\\s+|do[ñn]a\\s+|don\\s+)?([A-ZÁÉÍÓÚÑ][\\wáéíóúñ]+(?:\\s+(?:de\\s+la\\s+|de\\s+|del\\s+)?[A-ZÁÉÍÓÚÑ][\\wáéíóúñ]+){0,3})"));
  let r = m && sirve(m[1]); if (r) return r;
  const re = new RegExp("\\b(?:" + previas + ")\\s+(?:la\\s+se[ñn]ora\\s+|el\\s+se[ñn]or\\s+|do[ñn]a\\s+|don\\s+)?([a-záéíóúñ]{3,}(?:\\s+[a-záéíóúñ]{3,}){0,2}?)(?=\\s+(?:el|la|los|para|ma[ñn]ana|hoy|pasado|con|un|una|de|en|por|a|al|que|este|quiere|pregunta|s\\/|\\d)|\\s*$)", "gi");
  while ((m = re.exec(limpio))) { r = sirve(m[1]); if (r && !r.split(" ").every(w => PARADA.has(norm(w)))) return r; re.lastIndex = m.index + m[0].length - m[1].length; }
  return "";
}
const serviciosDe = b => (b.servicios || []).map(id => D.uno("servicios", id)).filter(Boolean);
const durCita = b => { const s = serviciosDe(b); return s.length ? N.minutosCon(s, b.tamano || "auto") + (b.sucio ? 30 : 0) : 60; };
const totalCita = b => suma(serviciosDe(b), s => N.precioCita(s, b));
/** Llena el borrador con todo lo que diga la frase. Devuelve true si encontró algo. */
function llenarCita(b, txt, campo) {
  let algo = false; const pone = (k, v) => { if (v) { b[k] = v; algo = true; } };
  const tel = telEn(txt), s = serviciosEn(txt), t = tamanoEn(txt);
  if (!b.clienteId) {
    const cs = clientesEn(txt);
    if (cs.length === 1) { ponerCliente(b, cs[0], txt); algo = true; }
    else if (cs.length > 1) { b.varios = cs.slice(0, 6); algo = true; }
    else { if (tel.tel) pone("tel", tel.tel); const q = campo === "cliente" ? nombreEn("a " + txt) || nombreEn(txt) : campo ? "" : nombreEn(txt, "a|para|con"); if (q && !b.nombre) pone("nombre", q); }
  }
  const f = fechaDe(tel.resto), h = horaDeFrase(f.resto);
  pone("fecha", f.fecha); pone("hora", h.hora);
  if (!h.hora && campo === "hora") { const m = norm(txt).match(/^(?:tipo |como )?(\d{1,2})$/); if (m) pone("hora", horaDeFrase("a las " + m[1]).hora); }
  if (/\b(por|en) la manana\b/.test(norm(txt))) pone("parte", "am"); else if (/\b(por|en) la tarde\b/.test(norm(txt))) pone("parte", "pm");
  if (s.length) { const suma_ = /\b(agrega|agregale|suma|sumale|tambien|mas|aparte|adicional|y)\b/.test(norm(txt)) && b.servicios.length; b.servicios = Array.from(new Set([...(suma_ ? b.servicios : s.every(x => x.categoria === "adicional") ? b.servicios : []), ...s.map(x => x.id)])); algo = true; }
  if (t && (t !== "auto" || /\b(es|para) (un |su )?(auto|carro|sedan|hatch\w*)\b/.test(norm(txt)))) { b.tamano = t; b.tamanoDicho = true; algo = true; }
  if (/\b(muy sucio|mascota|perro|pelos|barro)\b/.test(norm(txt)) && !b.sucio) { b.sucio = true; algo = true; }
  const d = distritoEn(txt), dir = txt.match(/(?:^|\b(?:en|es|direcci[oó]n:?)\s+)((?:la\s+)?(?:calle|av|avenida|jr|jir[oó]n|urb|urbanizaci[oó]n|pasaje|psje|residencial|condominio|coop|villa|mz|edificio)\b.*?)(?=\s+(?:el|ma[ñn]ana|hoy|a las|para|con)\b|$)/i);
  if (dir) pone("direccion", dir[1].trim() + (d && !norm(dir[1]).includes(norm(d)) ? ", " + d : "")); else if (d && !b.direccion) pone("direccion", d);
  return algo;
}
function ponerCliente(b, c, txt = "") {
  const vs = N.vehiculosDe(c.id), n = norm(txt), pl = placaEn(txt);
  const v = vs.find(x => (pl && norm(x.placa) === norm(pl)) || [x.marca, x.modelo].filter(Boolean).some(k => norm(k).length > 2 && (" " + n + " ").includes(" " + norm(k) + " "))) || (vs.length === 1 ? vs[0] : null);
  Object.assign(b, { clienteId: c.id, nombre: nombreDe(c), tel: c.tel || "", varios: null, autos: v ? null : vs.length > 1 ? vs : null, vehiculoId: v ? v.id : "", direccion: b.direccion || [c.direccion, c.distrito].filter(Boolean).join(", ") });
  if (v && v.tamano && !b.tamanoDicho) b.tamano = v.tamano;
  recuerda(c);
}
const diasConEspacio = (b, desde, cuantos = 5) => { const out = [], dur = durCita(b); for (let i = 0; i < 21 && out.length < cuantos; i++) { const f = sumarDias(desde, i), l = N.slotsDia(f, dur, { excluir: b.id }); if (l.length) out.push({ f, l }); } return out; };
const dePartes = (l, parte) => { const x = parte === "am" ? l.filter(h => h < "12:00") : parte === "pm" ? l.filter(h => h >= "12:00") : l; return x.length ? x : l; };
const repartir = (l, k) => (l.length <= k ? l : Array.from({ length: k }, (_, i) => l[Math.round((i * (l.length - 1)) / (k - 1))]));
/** El siguiente paso para completar la cita: pregunta lo que falta o muestra el resumen para confirmar. */
function pasoCita(b) {
  const sigue = campo => t => { const n = norm(t);
    if (/^(cancela|cancelar|olvidalo|dejalo|ya no|nada|no importa)\b/.test(n)) { suelta(); return { texto: "Listo, lo dejamos ahí. No agendé nada." }; }
    if (campo === "tel" && /^(sin|no tengo|no se|despues|luego)\b/.test(n)) { b.sinTel = true; return pasoCita(b); }
    if (campo === "direccion") { if (/^(despues|luego|sin|no se)\b/.test(n)) b.sinDir = true; else b.direccion = t.trim(); return pasoCita(b); }
    if (campo === "auto") { const v = (b.autos || []).find(x => norm(N.nombreVehiculo(x)).split(/[\s()]+/).some(w => w.length > 2 && norm(t).includes(w))); if (v) { b.vehiculoId = v.id; b.autos = null; if (v.tamano) b.tamano = v.tamano; return pasoCita(b); } }
    return llenarCita(b, t, campo) ? pasoCita(b) : null; };
  if (!b.clienteId && b.varios) return pregunta(t => { const cs = clientesEn(t).filter(c => b.varios.some(v => v.id === c.id)); if (cs.length === 1) { ponerCliente(b, cs[0], t); return pasoCita(b); } return null; },
    { texto: `Tengo ${b.varios.length} clientes con ese nombre. ¿Cuál es?`, filas: b.varios.map(c => ({ t: nombreDe(c), d: [telBonito(c.tel), c.distrito].filter(Boolean).join(" · "), i: "user", toca: () => { ponerCliente(b, c); return pasoCita(b); } })) });
  if (!b.clienteId && !b.nombre) {
    const rec = D.lista("clientes").slice().sort((a, c) => (c.act || 0) - (a.act || 0)).slice(0, 4);
    return pregunta(sigue("cliente"), { texto: "¿Para quién es la cita?", sub: "Dime el nombre. Si es nuevo, también su WhatsApp.", opciones: rec.map(c => ({ n: nombreDe(c), v: nombreDe(c) })) });
  }
  if (!b.clienteId && !b.tel && !b.sinTel) return pregunta(sigue("tel"), { texto: `${b.nombre} todavía no está en tus clientes. ¿Cuál es su WhatsApp?`, sub: "Así lo registro y le mandas la confirmación.", opciones: [{ n: "Sin número por ahora", v: "sin número" }] });
  if (b.autos) return pregunta(sigue("auto"), { texto: `¿Cuál de los autos de ${primerNombre({ nombre: b.nombre })}?`, opciones: b.autos.map(v => ({ n: N.nombreVehiculo(v), v: N.nombreVehiculo(v) })) });
  if (!b.servicios.length) {
    const l = N.serviciosActivos().filter(s => s.categoria !== "adicional").slice(0, 5);
    return pregunta(sigue("servicio"), { texto: "¿Qué servicio le hacemos?", opciones: l.map(s => ({ n: `${s.nombre} · ${soles(N.precioCon(s, b.tamano || "auto", b.fecha))}`, v: s.nombre })) });
  }
  const dur = durCita(b), H = hoy();
  if (!b.fecha) { const ds = diasConEspacio(b, H); return pregunta(sigue("fecha"), ds.length ? { texto: "¿Qué día?", sub: `Dura ${duracion(dur)}. Estos días tienen espacio:`, opciones: ds.map(d => ({ n: `${diaCorto(d.f)} · desde ${d.l[0]}`, v: decirFecha(d.f) })) } : { texto: `No encuentro espacio para ${duracion(dur)} en las próximas 3 semanas. ¿Qué día quieres probar?` }); }
  const libres = N.slotsDia(b.fecha, dur, { excluir: b.id });
  if (!b.hora) {
    if (!libres.length) { const ds = diasConEspacio(b, sumarDias(b.fecha, 1), 4), que = N.capacidadDia(b.fecha) ? "ya no tiene espacio" : "está cerrado"; const f0 = b.fecha; b.fecha = ""; return pregunta(sigue("fecha"), { texto: `${capital(cuando(f0))} ${que} para ${duracion(dur)}. ¿Otro día?`, opciones: ds.map(d => ({ n: `${diaCorto(d.f)} · ${d.l[0]}`, v: decirFecha(d.f) })) }); }
    return pregunta(sigue("hora"), { texto: `¿A qué hora ${cuando(b.fecha)}?`, sub: "Estas horas están libres, ya contando el traslado:", opciones: repartir(dePartes(libres, b.parte), 6).map(h => ({ n: h, v: "a las " + h })) });
  }
  const ch = N.choqueCita(b.fecha, b.hora, dur, b.id);
  if (ch) {
    const h0 = b.hora; b.hora = "";
    if (!libres.length) { const ds = diasConEspacio(b, sumarDias(b.fecha, 1), 4), f0 = b.fecha; b.fecha = ""; return pregunta(sigue("fecha"), { texto: `${capital(cuando(f0))} a las ${h0} ya está ${ch.cita._cliente || "otra cita"}, y ese día no queda otro espacio de ${duracion(dur)}.`, sub: "Lo más cercano:", animo: "alerta", opciones: ds.map(d => ({ n: `${diaCorto(d.f)} · ${d.l[0]}`, v: `${decirFecha(d.f)} a las ${d.l[0]}` })) }); }
    return pregunta(sigue("hora"), { texto: `A las ${h0} ya está ${ch.cita._cliente || "otra cita"} (hasta las ${ch.fin}, más ${ch.traslado} min de traslado).`, sub: "¿Cuál de estas te sirve?", opciones: repartir(libres, 5).map(h => ({ n: h, v: "a las " + h })), animo: "alerta" });
  }
  if (!b.direccion && !b.sinDir) return pregunta(sigue("direccion"), { texto: "¿A qué dirección vamos?", sub: "Calle, número y distrito. Si aún no la tienes, la dejamos pendiente.", opciones: [{ n: "Después te digo", v: "después" }] });
  // todo listo: resumen y confirmación
  const s = serviciosDe(b), total = totalCita(b), fuera = !libres.includes(b.hora);
  const ok = () => { suelta(); return guardarCita(b); }, no = () => { suelta(); return { texto: "No agendé nada. Tranquilidad 👌" }; };
  CTX.si = ok; CTX.no = no;
  const crece = N.serviciosActivos().find(x => x.categoria === "adicional" && !b.servicios.includes(x.id) && /motor|interior/.test(norm(x.nombre)));
  return pregunta(sigue("todo"), { texto: b.id ? "¿Guardo el cambio?" : `¿La agendo, ${jefe()}?`, tarjeta: { t: b.nombre, i: "calendar-days", l: [["clock", capital(cuando(b.fecha, b.hora)) + ` · ${duracion(dur)}`], ["droplets", s.map(x => x.nombre).join(" + ") + ` · ${N.tamanoDe(b.tamano || "auto").n}`], b.direccion && ["map-pin", b.direccion], b.tel && ["phone", telBonito(b.tel) + (b.clienteId ? "" : " · cliente nuevo")], b.sucio && ["info", "Se reservan 30 min más porque está muy sucio o con mascota"]].filter(Boolean), total: soles(total) },
    sub: fuera ? "Ojo: esa hora está fuera de tu horario o ya pasó." : "Si algo cambia, dímelo: «a las 11», «es SUV», «agrega motor».",
    acciones: [{ n: "Sí, agendar", i: "check", primario: true, f: ok }, { n: "No", f: no }], opciones: [!b.tamanoDicho && !b.vehiculoId && { n: "Es SUV", v: "es SUV" }, !b.tamanoDicho && !b.vehiculoId && { n: "Es camioneta", v: "es camioneta" }, crece && { n: "Agregar " + crece.nombre.toLowerCase(), v: "agrega " + crece.nombre }].filter(Boolean) });
}
function guardarCita(b) {
  let cli = b.clienteId ? D.uno("clientes", b.clienteId) : null, nuevo = "";
  if (!cli) { const [nombre, ...ap] = b.nombre.split(" "); cli = N.asegurarPortal(D.guardar("clientes", { nombre, apellido: ap.join(" "), tel: b.tel || "", direccion: b.sinDir ? "" : b.direccion || "", distrito: distritoEn(b.direccion || ""), estado: "activo", alta: hoy() })); nuevo = cli.id; }
  const s = serviciosDe(b), total = totalCita(b), dur = durCita(b), R = Object.assign({ adelantoDesdeMin: 180, adelantoPct: 30 }, D.ajuste("reservas", {}));
  const adelanto = dur >= n0(R.adelantoDesdeMin) || s.some(x => x.adelanto) ? Math.ceil((total * n0(R.adelantoPct)) / 100 / 5) * 5 : 0;
  const r = D.guardar("citas", { fecha: b.fecha, hora: b.hora, servicios: b.servicios, tamano: b.tamano || "auto", sucio: !!b.sucio, estado: "confirmada", origen: "app", direccion: b.direccion || "", nota: b.nota || "", clienteId: cli.id, vehiculoId: b.vehiculoId || "", minutos: dur, total, precios: Object.fromEntries(s.map(x => [x.id, N.precioCita(x, b)])), adelanto, adelantoEstado: adelanto ? "pendiente" : "", _cliente: nombreDe(cli), _servicios: s.map(x => x.nombre).join(" + ") });
  N.asegurarPortal(cli); recuerda(cli, r);
  const msg = N.mensaje(adelanto ? "adelanto" : "confirmar", N.varsCita(r));
  return { ok: true, animo: "feliz", texto: uno([`Agendado, ${jefe()} ✅`, "Quedó en la agenda ✅", `Hecho, ${jefe()} ✅`]) + ` ${primerNombre(cli)}, ${cuando(r.fecha, r.hora)}.`, sub: nuevo ? "También lo registré como cliente." : "", mensaje: cli.tel ? msg : "",
    acciones: [cli.tel && btnWa(cli.tel, msg, "Avisarle por WhatsApp"), btnIr("Ver la cita", "agenda/cita/" + r.id), btnDeshacer(() => { D.borrar("citas", r.id); if (nuevo) D.borrar("clientes", nuevo); return { texto: "Deshecho: la cita ya no está en la agenda." }; })].filter(Boolean) };
}
function citaNueva(txt) {
  if (!D.puedeEditar("citas")) return noPuedo("agendar citas");
  const b = { servicios: [], tamano: "", nombre: "", tel: "", fecha: "", hora: "", direccion: "" };
  llenarCita(b, txt);
  if (!b.clienteId && !b.varios && !b.nombre && !b.tel && CTX.cliente && /\b(agendal[oa]|agendale|reservale|separale|para (el|ella)|a (el|ella))\b/.test(norm(txt))) { const c = D.uno("clientes", CTX.cliente); if (c) ponerCliente(b, c, txt); }
  return pasoCita(b);
}

// ---------------------------------------------------------------- citas: mover, cancelar, confirmar
function citaMover(txt) {
  if (!D.puedeEditar("citas")) return noPuedo("mover citas");
  const n = norm(txt), rel = minutosDe(txt), corre = /^(atrasa|atrasar|posterga|postergar|corre|retrasa|retrasar|demora)/.test(n) ? 1 : /^(adelanta|adelantar)/.test(n) ? -1 : 0;
  let quien = txt, destino = "";
  const p = txt.search(/\s+para\s+(?!.*\s+para\s+)/i);
  if (p > 0 && (fechaDe(txt.slice(p)).fecha || horaDeFrase(txt.slice(p).replace(/\bpara las\b/i, "a las")).hora)) { quien = txt.slice(0, p); destino = txt.slice(p).replace(/\bpara las\b/i, "a las"); }
  else { const m = txt.match(/^(.*?)\s+(al\s+.*|a\s+las?\s+\d.*|a\s+ma[ñn]ana.*|a\s+hoy.*)$/i); if (m) { quien = m[1]; destino = m[2]; } }
  const mover = c => {
    recuerda(D.uno("clientes", c.clienteId), c);
    const b = Object.assign({}, c, { nombre: c._cliente || "", servicios: c.servicios || [], hora: "" });
    if (corre && rel) { b.fecha = c.fecha; b.hora = hhmm(minutos(c.hora || "08:00") + corre * rel); }
    else { const f = fechaDe(destino), h = horaDeFrase(f.resto); b.fecha = f.fecha || (h.hora ? c.fecha : ""); b.hora = h.hora || (f.fecha ? c.hora : ""); }
    const paso = () => {
      const dur = n0(c.minutos) || durCita(b), libres = b.fecha ? N.slotsDia(b.fecha, dur, { excluir: c.id }) : [];
      const oir = t => { if (/^(cancela|olvidalo|dejalo|nada|ya no)\b/.test(norm(t))) { suelta(); return { texto: "Listo, la cita se queda como estaba." }; } const f = fechaDe(t), h = horaDeFrase(f.resto); if (!f.fecha && !h.hora) return null; if (f.fecha) b.fecha = f.fecha; b.hora = h.hora || (f.fecha && !h.hora ? "" : b.hora); return paso(); };
      if (!b.fecha) return pregunta(oir, { texto: `¿Para cuándo movemos la cita de ${primerNombre({ nombre: c._cliente })}?`, sub: `Ahora está ${cuando(c.fecha, c.hora)}.`, opciones: diasConEspacio(Object.assign({}, b, { id: c.id }), hoy(), 4).map(d => ({ n: `${diaCorto(d.f)} · ${d.l[0]}`, v: `${decirFecha(d.f)} a las ${d.l[0]}` })) });
      const ch = b.hora && N.choqueCita(b.fecha, b.hora, dur, c.id);
      if (!b.hora || ch) return pregunta(oir, { texto: ch ? `A las ${b.hora} ya está ${ch.cita._cliente || "otra cita"}.` : libres.length ? `¿A qué hora ${cuando(b.fecha)}?` : `${capital(cuando(b.fecha))} no tiene espacio.`, sub: libres.length ? "Horas libres:" : `Ese día no queda espacio de ${duracion(dur)}. Lo más cercano:`, opciones: libres.length ? repartir(libres, 6).map(h => ({ n: h, v: "a las " + h })) : diasConEspacio(Object.assign({}, b, { id: c.id }), sumarDias(b.fecha, 1), 4).map(d => ({ n: `${diaCorto(d.f)} · ${d.l[0]}`, v: `${decirFecha(d.f)} a las ${d.l[0]}` })), animo: ch ? "alerta" : "" });
      const ok = () => {
        suelta(); const antes = { fecha: c.fecha, hora: c.hora }; const r = D.cambiar("citas", c.id, { fecha: b.fecha, hora: b.hora }), cli = D.uno("clientes", c.clienteId);
        const msg = N.mensaje("{saludo}, {nombre}. Tu cita pasó al {fecha} a las {hora} ({servicio}). ¿Te queda bien? 🙌", N.varsCita(r));
        return { ok: true, animo: "feliz", texto: `Movida, ${jefe()}: ahora es ${cuando(b.fecha, b.hora)}.`, mensaje: cli && cli.tel ? msg : "", acciones: [cli && cli.tel && btnWa(cli.tel, msg, "Avisarle por WhatsApp"), btnDeshacer(() => { D.cambiar("citas", c.id, antes); return { texto: `Deshecho: volvió a ${cuando(antes.fecha, antes.hora)}.` }; })].filter(Boolean) };
      }, no = () => { suelta(); return { texto: "Listo, la cita se queda como estaba." }; };
      CTX.si = ok; CTX.no = no;
      return pregunta(oir, { texto: `¿Muevo la cita de ${primerNombre({ nombre: c._cliente })}?`, tarjeta: { t: c._cliente, i: "calendar-days", l: [["clock", `Antes: ${cuando(c.fecha, c.hora)}`], ["arrow-right", `Ahora: ${cuando(b.fecha, b.hora)}`], c._servicios && ["droplets", c._servicios]].filter(Boolean) }, sub: libres.includes(b.hora) ? "" : "Ojo: esa hora está fuera de tu horario o ya pasó.", acciones: [{ n: "Sí, mover", i: "check", primario: true, f: ok }, { n: "No", f: no }] });
    };
    return paso();
  };
  const e = citaEn(quien);
  if (e.c) return mover(e.c);
  if (e.l) return elegirCita(e.l, "movemos", mover);
  return { texto: e.cli ? `${nombreDe(e.cli)} no tiene citas por venir.` : "No encuentro esa cita en la agenda.", acciones: [btnIr("Ver la agenda", "agenda", "calendar-days"), e.cli && btnDecir("Agendarle una", "agenda a " + nombreDe(e.cli))].filter(Boolean) };
}
function citaCancelar(txt) {
  if (!D.puedeEditar("citas")) return noPuedo("cancelar citas");
  const cancelar = c => {
    const cli = D.uno("clientes", c.clienteId); recuerda(cli, c);
    const ok = () => {
      suelta(); const antes = c.estado; D.cambiar("citas", c.id, { estado: "cancelada", motivo: "Sin motivo", canceladaPor: "negocio" });
      const msg = N.mensaje("{saludo}, {nombre}. Te escribo por tu cita del {fecha} a las {hora}: no vamos a poder atenderte ese día. ¿Te busco otra hora esta semana?", N.varsCita(c));
      return { ok: true, texto: `Cancelada la cita de ${primerNombre({ nombre: c._cliente })}.`, sub: "Si fue el cliente quien canceló, no hace falta escribirle.", acciones: [cli && cli.tel && btnWa(cli.tel, msg, "Ofrecerle otra hora"), btnDeshacer(() => { D.cambiar("citas", c.id, { estado: antes, motivo: "", canceladaPor: "" }); return { texto: "Deshecho: la cita sigue en pie." }; })].filter(Boolean) };
    }, no = () => { suelta(); return { texto: "La cita sigue en pie 👌" }; };
    CTX.si = ok; CTX.no = no;
    return { texto: `¿Cancelo la cita de ${c._cliente}?`, sub: `${capital(cuando(c.fecha, c.hora))} · ${c._servicios || ""}`, animo: "alerta", acciones: [{ n: "Sí, cancelarla", peligro: true, f: ok }, { n: "No", f: no }] };
  };
  const e = citaEn(txt);
  if (e.c) return cancelar(e.c);
  if (e.l) return elegirCita(e.l, "cancelamos", cancelar);
  return { texto: e.cli ? `${nombreDe(e.cli)} no tiene citas por venir.` : "No encuentro esa cita." };
}
export function confirmarUna(c) {
  const antes = c.estado; D.cambiar("citas", c.id, { estado: "confirmada", confirmadaEn: Date.now() });
  const lead = D.lista("leads").find(l => l.citaId === c.id && !l.contactadoEn); if (lead) D.cambiar("leads", lead.id, { contactadoEn: Date.now() });
  const cli = D.uno("clientes", c.clienteId); recuerda(cli, c);
  const msg = N.mensaje(c.adelanto && c.adelantoEstado !== "recibido" ? "adelanto" : "confirmar", N.varsCita(c));
  return { ok: true, animo: "feliz", texto: `Confirmada: ${c._cliente}, ${cuando(c.fecha, c.hora)} ✅`, mensaje: cli && cli.tel ? msg : "", acciones: [cli && cli.tel && btnWa(cli.tel, msg, "Avisarle por WhatsApp"), btnDeshacer(() => { D.cambiar("citas", c.id, { estado: antes }); return { texto: "Deshecho: quedó por confirmar." }; })].filter(Boolean) };
}
function citaConfirmar(txt) {
  if (!D.puedeEditar("citas")) return noPuedo("confirmar citas");
  const pend = activasDesde().filter(c => c.estado === "solicitada");
  if (!pend.length) return { ok: true, texto: `No hay reservas por confirmar, ${jefe()}. Todo al día ✅` };
  if (/\btod[ao]s\b/.test(norm(txt)) && pend.length > 1) { const rs = pend.map(c => ({ c, r: confirmarUna(c) })); return { ok: true, animo: "feliz", texto: `Confirmé las ${rs.length} reservas. Ahora avísales:`, filas: rs.map(({ c }) => { const cli = D.uno("clientes", c.clienteId); return { t: c._cliente, d: cuando(c.fecha, c.hora), wa: cli && cli.tel ? [cli.tel, N.mensaje("confirmar", N.varsCita(c))] : null }; }) }; }
  const e = citaEn(txt, { solo: "solicitada" });
  if (e.c && e.c.estado === "solicitada") return confirmarUna(e.c);
  return elegirCita(pend, "confirmo", confirmarUna);
}

// ---------------------------------------------------------------- la calle: siguiente parada, en camino, llegar, ruta
const mapaDe = c => { const cli = D.uno("clientes", c.clienteId); return c.direccion || (cli && (cli.direccion || cli.distrito)) ? mapa(c.direccion || cli.direccion, (cli && cli.distrito) || "") : ""; };
export function verSiguiente(c = siguienteCita()) {
  if (!c) return { texto: `No tienes citas por venir, ${jefe()}.`, sub: "Buen momento para escribirle a alguien que ya tiene que volver.", acciones: [btnDecir("¿A quién le toca volver?")] };
  const cli = D.uno("clientes", c.clienteId), m = mapaDe(c), falta = c.fecha === hoy() && c.hora ? minutos(c.hora) - ahoraMin() : null; recuerda(cli, c);
  return { texto: `${c.fecha === hoy() ? "Sigue" : "Tu próxima cita es"} ${c._cliente || "un cliente"}, ${cuando(c.fecha, c.hora)}.`, sub: falta > 0 ? `Faltan ${duracion(falta)}.` : falta !== null && falta > -90 ? "Ya es hora." : "", tarjeta: { t: c._servicios || "Servicio", i: "car-front", l: [c.direccion && ["map-pin", c.direccion], cli && cli.tel && ["phone", telBonito(cli.tel)], ["clock", duracion(n0(c.minutos) || 60)], c.nota && ["notebook-pen", c.nota]].filter(Boolean), total: c.total ? soles(c.total) : "" },
    acciones: [c.fecha === hoy() && !c.camino && !c.ordenId && { n: "Voy en camino", i: "navigation", primario: true, f: () => camino(c) }, c.fecha === hoy() && !c.ordenId && c.camino && { n: "Ya llegué", i: "play", primario: true, f: () => llegue(c) }, m && { n: "Cómo llegar", i: "map-pin", f: () => { abrir(m); return { quieta: true }; } }, cli && cli.tel && { n: "Llamar", i: "phone", f: () => { location.href = "tel:+51" + telNorm(cli.tel); return { quieta: true }; } }, c.ordenId && btnIr("Abrir la orden", "ordenes/" + c.ordenId)].filter(Boolean) };
}
export function camino(c) {
  const cli = D.uno("clientes", c.clienteId); recuerda(cli, c);
  D.cambiar("citas", c.id, { camino: Date.now() }); const m = mapaDe(c), llegar = m && { n: "Cómo llegar", i: "map-pin", f: () => { abrir(m); return { quieta: true }; } };
  if (!N.soyWhatsapp()) { N.avisarA(N.idWhatsapp(), `🚗 <b>Va en camino</b> donde ${c._cliente || ""} (${c.hora || ""}). Avísale desde la app (Por enviar).`, "agenda/cita/" + c.id); return { ok: true, texto: `Buen viaje, ${jefe()}. ${N.nombreWhatsapp()} le avisa a ${primerNombre({ nombre: c._cliente })}.`, acciones: [llegar].filter(Boolean) }; }
  const msg = N.mensaje("camino", N.varsCita(c));
  return { ok: true, texto: `Buen viaje, ${jefe()} 🚗 Marqué que vas donde ${primerNombre({ nombre: c._cliente })}.`, mensaje: cli && cli.tel ? msg : "", acciones: [cli && cli.tel && btnWa(cli.tel, msg, "Avisarle que voy", () => D.cambiar("citas", c.id, { caminoEnviado: Date.now() })), llegar, { n: "Ya llegué", i: "play", f: () => llegue(c) }].filter(Boolean) };
}
export async function llegue(c) {
  if (c.ordenId && D.uno("ordenes", c.ordenId)) { ir("ordenes/" + c.ordenId); return { ok: true, texto: "La orden ya estaba abierta. Te la muestro." }; }
  if (!D.puedeEditar("ordenes")) return noPuedo("abrir órdenes");
  const m = await import("./vistas/ordenes.js"), o = m.crearOrdenDesdeCita(c); recuerda(D.uno("clientes", c.clienteId), c); ir("ordenes/" + o.id);
  return { ok: true, animo: "feliz", texto: `¡A trabajar! Abrí la orden de ${primerNombre({ nombre: c._cliente })}.`, sub: "Primero las fotos de llegada. Después dime «empieza» y te voy cantando los pasos." };
}
function rutaDe(txt) {
  const f = fechaDe(txt).fecha || hoy(), cs = clientesEn(txt);
  if (cs.length === 1) { const c = cs[0], cita = activasDesde().find(x => x.clienteId === c.id), m = cita ? mapaDe(cita) : c.direccion || c.distrito ? mapa(c.direccion, c.distrito) : ""; recuerda(c); return m ? { texto: `${nombreDe(c)}: ${(cita && cita.direccion) || [c.direccion, c.distrito].filter(Boolean).join(", ")}`, acciones: [{ n: "Abrir el mapa", i: "map-pin", primario: true, f: () => { abrir(m); return { quieta: true }; } }] } : { texto: `No tengo la dirección de ${nombreDe(c)}.`, acciones: [btnIr("Abrir su ficha", "clientes/" + c.id)] }; }
  const l = activasDesde(f).filter(c => c.fecha === f && (c.direccion || mapaDe(c)));
  if (!l.length) return { texto: `No hay paradas ${cuando(f)}.` };
  const url = "https://www.google.com/maps/dir/" + l.map(c => { const cli = D.uno("clientes", c.clienteId); return encodeURIComponent([c.direccion || (cli && cli.direccion), "Arequipa"].filter(Boolean).join(", ")); }).join("/");
  return { texto: `${capital(cuando(f))} tienes ${plural(l.length, "parada")}:`, filas: l.map(filaCita), acciones: [{ n: l.length > 1 ? "Abrir la ruta completa" : "Abrir el mapa", i: "navigation", primario: true, f: () => { abrir(l.length > 1 ? url : mapaDe(l[0])); return { quieta: true }; } }] };
}

// ---------------------------------------------------------------- horas libres
/** «entre las 08:00 y las 17:00», «de 08:00 a 10:30 o de 15:00 a 17:00»: se entiende más rápido que «hay 19 horas libres» */
function tramos(l) {
  const T = []; l.forEach(h => { const m = minutos(h), u = T[T.length - 1]; if (u && m - u[1] <= 30) u[1] = m; else T.push([m, m]); });
  if (T.length === 1) return T[0][0] === T[0][1] ? `a las ${hhmm(T[0][0])}` : `entre las ${hhmm(T[0][0])} y las ${hhmm(T[0][1])}`;
  const p = T.map(([a, b]) => (a === b ? `a las ${hhmm(a)}` : `de ${hhmm(a)} a ${hhmm(b)}`)); return p.slice(0, -1).join(", ") + " o " + p[p.length - 1];
}
function horasLibres(txt) {
  const s = serviciosEn(txt), t = tamanoEn(txt) || "auto", dur = s.length ? N.minutosCon(s, t) : 60, f = fechaDe(txt).fecha, n = norm(txt);
  const parte = /\b(por|en) la manana\b/.test(n) ? "am" : /\btarde\b/.test(n) ? "pm" : "", nom = s.length ? ` para ${s.map(x => x.nombre).join(" + ")}` : "";
  if (f) {
    const l = N.slotsDia(f, dur), d = parte && l.filter(h => (parte === "am" ? h < "12:00" : h >= "12:00")), v = d && d.length ? d : l;
    if (l.length) {
      const texto = `${capital(cuando(f))}${d && d.length ? (parte === "am" ? " en la mañana" : " en la tarde") : ""}${nom} puedes empezar ${tramos(v)}.`;
      return { texto, voz: texto, opciones: repartir(v, 8).map(h => ({ n: h, v: `agenda una cita ${decirFecha(f)} a las ${h}${s.length ? " para " + s[0].nombre : ""}` })),
        sub: `${d && !d.length ? (parte === "am" ? "En la mañana ya no hay espacio. " : "En la tarde ya no hay espacio. ") : ""}${s.length ? `Dura ${duracion(dur)}.` : "Contando 1 hora de trabajo."} Toca una hora para agendar.` };
    }
    const p = N.proximoLibre(dur, f); return { texto: `${capital(cuando(f))} ${N.capacidadDia(f) ? "ya no queda espacio" : "está cerrado"}${nom}.`, sub: p ? `Lo más cercano: ${cuando(p.fecha, p.hora)}.` : "" }; }
  const ds = []; for (let i = 0; i < 14 && ds.length < 5; i++) { const d = sumarDias(hoy(), i), l = N.slotsDia(d, dur); if (l.length) ds.push({ d, l }); }
  return ds.length ? { texto: `Tus próximos espacios${nom}:`, filas: ds.map(x => ({ t: capital(cuando(x.d)), d: repartir(x.l, 5).join(" · "), i: "calendar-days", toca: () => procesarSync(`agenda una cita ${decirFecha(x.d)}${s.length ? " para " + s[0].nombre : ""}`) })) } : { texto: "No veo espacios en las próximas dos semanas." };
}

// ---------------------------------------------------------------- clientes
function clienteNuevo(txt) {
  if (!D.puedeEditar("clientes")) return noPuedo("registrar clientes");
  const t = telEn(txt), distrito = distritoEn(txt), canal = CANALES.find(c => norm(txt).includes(norm(c))) || (/\brecomend/.test(norm(txt)) ? "Recomendado" : "");
  let nombre = nombreEn(txt.replace(/^\s*(?:registra(?:r|me)?|agrega(?:r|me)?|crea(?:r|me)?|anota(?:r|me)?|guarda(?:r|me)?|nuevo|nueva)?\s*(?:a\s+)?(?:un\s+|una\s+|al\s+|la\s+)?(?:nuev[oa]\s+)?(?:client[ea]s?)?\s*(?:nuev[oa])?\s*(?:llamad[oa])?\s*/i, "cliente ").replace(/\b(?:de|en|desde)\s+(?:cayma|yanahuara|cerro colorado|sachaca|cercado|\w+aque[ñn]a)\b.*/i, ""), "cliente");
  const x = { nombre, tel: t.tel, distrito, canal };
  const paso = () => {
    if (!x.nombre) return pregunta(r => { const c = telEn(r); if (c.tel) x.tel = c.tel; x.nombre = nombreEn("a " + c.resto, "a"); return x.nombre ? paso() : null; }, { texto: "¿Cómo se llama?", sub: "Dime nombre, apellido y su WhatsApp." });
    if (!x.tel && !x.sin) return pregunta(r => { if (/^(sin|no tengo|no se|despues|luego)\b/.test(norm(r))) { x.sin = true; return paso(); } const c = telEn(r); if (!c.tel) return null; x.tel = c.tel; return paso(); }, { texto: `¿Cuál es el WhatsApp de ${x.nombre}?`, opciones: [{ n: "Sin número por ahora", v: "sin número" }] });
    suelta(); const ya = x.tel && N.clientePorTel(x.tel); if (ya) { recuerda(ya); return { texto: `Ese número ya es de ${nombreDe(ya)}.`, acciones: [btnIr("Ver su ficha", "clientes/" + ya.id, "user")] }; }
    const [n1, ...ap] = x.nombre.split(" "), c = N.asegurarPortal(D.guardar("clientes", { nombre: n1, apellido: ap.join(" "), tel: x.tel || "", distrito: x.distrito || "", direccion: "", canal: x.canal || "", estado: "activo", alta: hoy() })); recuerda(c);
    return { ok: true, animo: "feliz", texto: `${x.nombre} ya está en tus clientes ✅`, sub: [x.tel && telBonito(x.tel), x.distrito, x.canal].filter(Boolean).join(" · "), acciones: [btnDecir("Agendarle una cita", "agenda a " + nombreDe(c), "calendar-days"), btnIr("Ver su ficha", "clientes/" + c.id, "user"), btnDeshacer(() => { D.borrar("clientes", c.id); return { texto: "Deshecho: ya no está en tus clientes." }; })] };
  };
  return paso();
}
const unCliente = (txt, f, que) => {
  const cs = clientesEn(txt);
  if (cs.length === 1) { recuerda(cs[0]); return f(cs[0]); }
  if (cs.length > 1) return pregunta(t => { const x = clientesEn(t); return x.length === 1 ? (suelta(), recuerda(x[0]), f(x[0])) : null; }, { texto: "¿Cuál de ellos?", filas: cs.slice(0, 6).map(c => ({ t: nombreDe(c), d: [telBonito(c.tel), c.distrito].filter(Boolean).join(" · "), i: "user", toca: () => { suelta(); recuerda(c); return f(c); } })) });
  const c = CTX.cliente && PRON.test(norm(txt)) && D.uno("clientes", CTX.cliente); if (c) return f(c);
  return que ? { texto: que } : null;
};
export function ficha(c) {
  const p = N.perfil(c.id), v = N.vehiculosDe(c.id), prox = activasDesde().find(x => x.clienteId === c.id), debe = suma(N.porCobrar().filter(x => x.o.clienteId === c.id), x => x.s.saldo), seg = N.SEGMENTOS[p.seg] || {}; recuerda(c, prox);
  return { texto: `${nombreDe(c)}${p.visitas ? `: ${plural(p.visitas, "visita")}, ${soles(p.gasto)} en total` : ": todavía no le hacen ningún servicio"}.`, tarjeta: { t: seg.n || "Cliente", i: "user", l: [c.tel && ["phone", telBonito(c.tel)], v.length && ["car-front", v.map(N.nombreVehiculo).join(", ")], (c.direccion || c.distrito) && ["map-pin", [c.direccion, c.distrito].filter(Boolean).join(", ")], p.ultima && ["history", `Última visita: ${fechaLarga(p.ultima)} (hace ${plural(diasEntre(p.ultima, hoy()), "día")})`], prox && ["calendar-days", `Próxima cita: ${cuando(prox.fecha, prox.hora)}`], c.notas && ["notebook-pen", recorta(c.notas, 120)]].filter(Boolean), total: debe ? "Debe " + soles(debe) : "" },
    acciones: [c.tel && btnDecir("Escribirle", "escríbele", "message-circle"), !prox && btnDecir("Agendarle", "agenda a " + nombreDe(c), "calendar-days"), btnIr("Abrir su ficha", "clientes/" + c.id)].filter(Boolean) };
}
function llamar(txt) {
  const t = telEn(txt).tel; const va = (tel, n) => ({ texto: `Llamando a ${n}…`, acciones: [{ n: "Llamar ahora", i: "phone", primario: true, f: () => { location.href = "tel:+51" + telNorm(tel); return { quieta: true }; } }] });
  if (t) return va(t, telBonito(t));
  return unCliente(txt, c => (c.tel ? va(c.tel, nombreDe(c)) : { texto: `No tengo el número de ${nombreDe(c)}.` }), "¿A quién llamo? Dime el nombre como está en tus clientes.");
}
/** «escríbele a Lucía que llego en 10 minutos»; también con mensajes ya hechos: precios, Yape, recordatorio, enlace… */
function escribir(txt) {
  const t = telEn(txt), n = norm(t.resto);
  const libre = (t.resto.match(/^(?:\S+\s+)(?:un\s+(?:mensaje|whatsapp|wsp)\s+)?(?:.*?)(?:\bque\b|:|\bdiciendo(?:le)?(?:\s+que)?\b)\s*(.+)$/i) || [])[1] || "";
  const negocio = N.negocio(), yape = negocio.yape && negocio.yape.numero;
  const armar = c => {
    const v = c ? N.varsCliente(c) : { nombre: "" }, cita = c && activasDesde().find(x => x.clienteId === c.id), hola = c ? `${N.saludoHora()}, ${primerNombre(c)}. ` : `${N.saludoHora()}. `;
    if (!libre && /\b(yape|plin|cuenta|numero para pagar|datos de pago)\b/.test(n) && yape) return `${hola}Puedes pagar por Yape o Plin al ${telBonito(yape)}${negocio.yape.titular ? ` (${negocio.yape.titular})` : ""}. Me mandas la captura y listo ✅`;
    if (!libre && /\b(precios?|lista|tarifas?)\b/.test(n)) return N.mensaje(/\blista\b/.test(n) ? "r-lista" : "r-precios", Object.assign(N.varsRespuesta(), v));
    if (!libre && /\b(link|enlace|web|reservar|pagina)\b/.test(n)) return N.mensaje("r-reserva", Object.assign(N.varsRespuesta(), v));
    if (!libre && /\brecordatorio|recuerdale\b/.test(n) && cita) return N.mensaje("recordatorio", N.varsCita(cita));
    if (!libre && /\bconfirma(cion|r|le)?\b/.test(n) && cita) return N.mensaje("confirmar", N.varsCita(cita));
    if (!libre && /\b(tarjeta|sellos)\b/.test(n) && c) return N.mensaje("tarjeta", v);
    if (!libre && /\b(resena|opinion|calificacion)\b/.test(n) && c) return N.mensaje("resena", v);
    if (!libre && /\bplan\b/.test(n) && c) return N.mensaje("plan", Object.assign(N.varsRespuesta(), v));
    if (/\b(en camino|ya voy|estoy yendo|voy para alla)\b/.test(n) && !libre.match(/\d/) && cita) return N.mensaje("camino", N.varsCita(cita));
    if (libre) { const m = libre.trim().replace(/\s*[.!]*$/, ""); return hola + capital(m) + "."; }
    return "";
  };
  const enviar = (tel, nombre, c) => {
    const msg = armar(c);
    if (msg) return { texto: `Este es el mensaje para ${nombre}:`, mensaje: msg, acciones: [btnWa(tel, msg), { n: "Copiar", i: "copy", f: () => { copiar(msg); return { ok: true, texto: "Copiado." }; } }] };
    return pregunta(r => { suelta(); const m = hola2(c) + capital(r.trim().replace(/^que\s+/i, "")) + (/[.!?…]$/.test(r.trim()) ? "" : "."); return { texto: "Quedó así:", mensaje: m, acciones: [btnWa(tel, m), { n: "Copiar", i: "copy", f: () => { copiar(m); return { ok: true, texto: "Copiado." }; } }] }; }, { texto: `¿Qué le escribo a ${nombre}?`, sub: "Dímelo con tus palabras y lo dejo listo en WhatsApp.", opciones: [{ n: "Que ya voy en camino", v: "ya voy en camino, llego en unos 20 minutos" }, { n: "Los precios", v: "los precios" }, { n: "Mi Yape", v: "mi Yape" }].map(o => /precios|Yape/.test(o.v) ? Object.assign(o, { v: `mándale ${o.v.replace("mi ", "el ")}` + (c ? " a " + nombreDe(c) : " a " + tel) }) : o) });
  };
  const hola2 = c => (c ? `${N.saludoHora()}, ${primerNombre(c)}. ` : `${N.saludoHora()}. `);
  if (t.tel) { const c = N.clientePorTel(t.tel); return enviar(t.tel, c ? nombreDe(c) : telBonito(t.tel), c); }
  return unCliente(txt.replace(libre, " "), c => (c.tel ? enviar(c.tel, primerNombre(c), c) : { texto: `${nombreDe(c)} no tiene WhatsApp guardado.`, acciones: [btnIr("Abrir su ficha", "clientes/" + c.id)] }), "¿A quién le escribo? Dime su nombre o su número.");
}
function leadNuevo(txt) {
  if (!D.puedeEditar("leads")) return noPuedo("anotar consultas");
  const t = telEn(txt), s = serviciosEn(txt), canal = CANALES.find(c => norm(txt).includes(norm(c))) || "WhatsApp", nombre = nombreEn(t.resto, "de|a|para|cliente|consulta") || "Interesado";
  const l = D.guardar("leads", { fecha: hoy(), nombre, tel: t.tel || "", canal, interes: s.map(x => x.nombre).join(" + ") || recorta(t.resto.replace(/^.*?\b(quiere|pregunta(?: por)?|interesad[oa] en)\b\s*/i, ""), 60), valor: s.length ? suma(s, x => N.precioBase(x)) : null, etapa: "nuevo", notas: "", origen: "Manual" });
  return { ok: true, texto: `Anoté la consulta de ${nombre} ✅`, sub: "Respóndele en la primera hora: es cuando más se concreta.", acciones: [t.tel && btnDecir("Mandarle los precios", "mándale los precios a " + t.tel, "message-circle"), btnIr("Ver consultas", "ventas"), btnDeshacer(() => { D.borrar("leads", l.id); return { texto: "Deshecho." }; })].filter(Boolean) };
}
function notaCliente(txt, c) {
  const m = txt.match(/\b(?:que|:)\s*(.+)$/i) || txt.match(/\b((?:no le gusta|le gusta|prefiere|es al[eé]rgic[oa]|tiene|pide|siempre|nunca)\b.*)$/i), nota = m && capital(m[1].trim().replace(/[.]+$/, ""));
  if (!nota) return null;
  const antes = c.notas || ""; D.cambiar("clientes", c.id, { notas: [antes, nota + "."].filter(Boolean).join("\n") }); recuerda(c);
  return { ok: true, texto: `Guardado en la ficha de ${primerNombre(c)}: «${nota}».`, sub: "Te lo muestro cuando te toque atenderlo.", acciones: [btnDeshacer(() => { D.cambiar("clientes", c.id, { notas: antes }); return { texto: "Deshecho." }; })] };
}
function aQuienVolver() {
  const l = Array.from(N.perfiles().entries()).filter(([, p]) => ["toca", "riesgo", "dormido"].includes(p.seg)).map(([id, p]) => ({ c: D.uno("clientes", id), p })).filter(x => x.c && x.c.tel && x.c.estado !== "inactivo" && x.c.acepta !== false && !activasDesde().some(a => a.clienteId === x.c.id)).sort((a, b) => b.p.gasto - a.p.gasto).slice(0, 6);
  if (!l.length) return { ok: true, texto: "Por ahora nadie está atrasado con su lavado.", sub: "Cuando a alguien le toque volver, te lo digo aquí." };
  return { texto: l.length === 1 ? "A este cliente ya le toca volver. Es la venta más fácil:" : `A estos ${l.length} ya les toca volver. Son la venta más fácil:`, filas: l.map(({ c, p }) => ({ t: nombreDe(c), d: `hace ${plural(p.dias, "día")} · ${plural(p.visitas, "visita")}`, i: "user", wa: [c.tel, N.mensaje(p.seg === "dormido" ? "dormido" : "volver", N.varsCliente(c))] })), sub: "Toca el botón verde: el mensaje ya va escrito." };
}
function cumples() {
  const H = hoy(), l = D.lista("clientes").filter(c => c.cumple).map(c => { let f = H.slice(0, 4) + String(c.cumple).slice(4); if (f < H) f = Number(H.slice(0, 4)) + 1 + String(c.cumple).slice(4); return { c, f, d: diasEntre(H, f) }; }).sort((a, b) => a.d - b.d).slice(0, 5);
  return l.length ? { texto: l[0].d === 0 ? `¡Hoy cumple años ${nombreDe(l[0].c)}! 🎂` : "Los próximos cumpleaños:", filas: l.map(x => ({ t: nombreDe(x.c), d: x.d === 0 ? "¡hoy!" : `${fechaLarga(x.f)} · en ${plural(x.d, "día")}`, i: "cake", wa: x.d === 0 && x.c.tel ? [x.c.tel, N.mensaje("cumple", N.varsCliente(x.c))] : null })) } : { texto: "Todavía no tienes cumpleaños guardados.", sub: "Se anotan en la ficha de cada cliente, en «Más datos»." };
}

// ---------------------------------------------------------------- precios y cobros
function cotizar(txt) {
  const s = serviciosEn(txt), t = tamanoEn(txt);
  if (!s.length) { const l = N.serviciosActivos(); return { texto: "Tus precios (auto o sedán):", filas: l.map(x => ({ t: `${x.nombre}: ${soles(N.precioCon(x, "auto"))}`, d: (N.porqueEspecial(x) ? N.porqueEspecial(x) + " · " : "") + duracion(n0(x.minutos)) + (x.porTamano ? " · sube con el tamaño" : "") })), acciones: [btnIr("Cambiar precios", "config/servicios", "settings")] }; }
  const tams = t ? [t] : N.tamanos().map(x => x.id), total = id => suma(s, x => N.precioCon(x, id)), nom = s.map(x => x.nombre).join(" + "), cs = clientesEn(txt), c = cs.length === 1 ? cs[0] : null;
  const esp = s.find(x => N.enLanzamiento(x)), lanza = esp ? ` Precio de lanzamiento hasta el 31 de enero; después, ${soles(esp.precio)} el auto.` : "";
  const msg = id => `${N.saludoHora()}${c ? ", " + primerNombre(c) : ""}. ${nom}${id !== "auto" ? " para " + nomTam(id) : ""}: ${soles(total(id))}. Vamos hasta tu casa u oficina con agua y todo incluido, y demora unos ${duracion(N.minutosCon(s, id))}. ¿Qué día te queda bien? 🚗`;
  if (t) return { texto: `${nom} para ${nomTam(t)}: ${soles(total(t))}.`, sub: `Demora ${duracion(N.minutosCon(s, t))}.${lanza}` + (s.length > 1 ? " " + s.map(x => `${x.nombre} ${soles(N.precioCon(x, t))}`).join(" + ") + "." : ""), mensaje: c || telEn(txt).tel ? msg(t) : "", acciones: [c && c.tel ? btnWa(c.tel, msg(t), "Mandárselo") : telEn(txt).tel ? btnWa(telEn(txt).tel, msg(t), "Mandárselo") : { n: "Copiar para WhatsApp", i: "copy", primario: true, f: () => { copiar(msg(t)); return { ok: true, texto: "Copiado. Pégalo en el chat.", mensaje: msg(t) }; } }, btnDecir("Agendar", `agenda una cita de ${s.map(x => x.nombre).join(" y ")} para ${{ suv: "SUV", pickup: "camioneta", van: "van" }[t] || "auto"}`, "calendar-days")] };
  return { texto: `${nom}:`, filas: tams.map(id => ({ t: `${N.tamanoDe(id).n}: ${soles(total(id))}`, d: duracion(N.minutosCon(s, id)) })), sub: s[0].incluye ? "Incluye: " + String(s[0].incluye).split("\n").filter(Boolean).slice(0, 5).join(", ") + "." + lanza : lanza.trim(), acciones: [{ n: "Copiar para WhatsApp", i: "copy", primario: true, f: () => { copiar(msg("auto")); return { ok: true, texto: "Copiado. Pégalo en el chat.", mensaje: msg("auto") }; } }, btnDecir("Agendar", "agenda una cita de " + s.map(x => x.nombre).join(" y "), "calendar-days")] };
}
function registrarPago(txt) {
  if (!D.puedeEditar("pagos")) return noPuedo("registrar cobros");
  const metodo0 = metodoEn(txt), monto0 = montoEn(txt), cs = clientesEn(txt);
  const seguir = (c, o) => {
    const x = { metodo: metodo0, monto: monto0 || (o ? N.saldoOrden(o).saldo : 0) };
    const paso = () => {
      if (!(x.monto > 0)) return pregunta(r => { const m = montoEn(r); if (!m) return null; x.monto = m; return paso(); }, { texto: "¿Cuánto cobraste?", opciones: o ? [] : N.serviciosActivos().slice(0, 4).map(s => ({ n: soles(N.precioBase(s)), v: N.precioBase(s) + " soles" })) });
      if (!x.metodo) return pregunta(r => { const m = metodoEn(r); if (!m) return null; x.metodo = m; return paso(); }, { texto: `¿Cómo te pagó los ${soles(x.monto)}?`, opciones: Object.keys(METODOS).map(k => ({ n: METODOS[k], v: METODOS[k] })) });
      const saldo = o ? N.saldoOrden(o).saldo : 0;
      const ok = () => { suelta(); const r = N.avisarCobro(D.guardar("pagos", { fecha: hoy(), _cliente: c ? nombreDe(c) : (o && o._cliente) || "", concepto: o ? "Orden " + (o.numero || "") : "Cobro", monto: x.monto, metodo: x.metodo, referencia: "", ordenId: o ? o.id : "", clienteId: c ? c.id : (o && o.clienteId) || "", citaId: o ? o.citaId || "" : "" })); const queda = o ? N.saldoOrden(o).saldo : 0; return { ok: true, animo: "feliz", texto: `Cobro registrado: ${soles(x.monto)} ${conMetodo(x.metodo)} 💰`, sub: queda > 0 ? `Todavía debe ${soles(queda)}.` : o ? "La orden quedó pagada completa." : "", acciones: [btnDeshacer(() => { D.borrar("pagos", r.id); return { texto: "Deshecho: borré ese cobro." }; }), btnDecir("¿Cuánto llevo hoy?", "¿cuánto cobré hoy?")] }; }, no = () => { suelta(); return { texto: "No registré nada 👌" }; };
      CTX.si = ok; CTX.no = no;
      return pregunta(r => { const m = metodoEn(r), q = /\b(son|fueron|eran|es)\b/.test(norm(r)) && montoEn(r); if (m) x.metodo = m; if (q) x.monto = q; return m || q ? paso() : null; }, { texto: "¿Registro este cobro?", tarjeta: { t: c ? nombreDe(c) : o ? o._cliente : "Sin cliente", i: "banknote", l: [["wallet", METODOS[x.metodo]], o && ["clipboard-list", `Orden ${o.numero || ""} · saldo ${soles(saldo)}`]].filter(Boolean), total: soles(x.monto) }, sub: o && x.monto > saldo + 0.009 ? `Ojo: es más de lo que debe (${soles(saldo)}).` : "", acciones: [{ n: "Sí, registrar", i: "check", primario: true, f: ok }, { n: "No", f: no }] });
    };
    return paso();
  };
  const conC = c => { const os = D.lista("ordenes").filter(o => o.clienteId === c.id && o.estado !== "anulado" && N.saldoOrden(o).saldo > 0).sort((a, b) => (b.act || 0) - (a.act || 0)); return seguir(c, os[0] || null); };
  if (cs.length) return unCliente(txt, conC);
  if (CTX.cliente && /\b(le|me pago|cobrale)\b/.test(norm(txt))) { const c = D.uno("clientes", CTX.cliente); if (c) return conC(c); }
  const q = nombreEn(txt, "a|de"), o = enCurso(); if (!q && o && N.saldoOrden(o).saldo > 0) return seguir(D.uno("clientes", o.clienteId), o);
  return seguir(null, null);
}
function deudas(txt) {
  if (!D.puedeVer("pagos")) return { texto: `Eso es de Finanzas y tu usuario no lo tiene, ${jefe()}.` };
  const cs = clientesEn(txt), l = N.porCobrar().filter(x => !cs.length || cs.some(c => c.id === x.o.clienteId)).sort((a, b) => b.s.saldo - a.s.saldo), total = suma(l, x => x.s.saldo);
  if (!l.length) return { ok: true, animo: "feliz", texto: cs.length === 1 ? `${nombreDe(cs[0])} no te debe nada ✅` : `Nadie te debe, ${jefe()}. Cuentas limpias ✨` };
  if (cs.length === 1) recuerda(cs[0]);
  return { texto: `Por cobrar: ${soles(total)}`, filas: l.slice(0, 8).map(({ o, s }) => { const c = D.uno("clientes", o.clienteId); return { t: `${o._cliente || "Cliente"}: ${soles(s.saldo)}`, d: `${N.nombresItems(o.items)} · ${fechaCorta(o.fecha)}`, i: "hand-coins", ir: "ordenes/" + o.id, wa: c && c.tel ? [c.tel, `${N.saludoHora()}, ${primerNombre(c)}. Te dejo el saldo de tu ${N.nombresItems(o.items)}: ${soles(s.saldo)}.${N.negocio().yape && N.negocio().yape.numero ? ` Puedes pagar por Yape o Plin al ${telBonito(N.negocio().yape.numero)}.` : ""} ¡Gracias! 🙌`] : null }; }) };
}

// ---------------------------------------------------------------- pendientes: hacer, mover, borrar
// «ya conecté el bot», «ya le escribí a Rosa»: cuenta algo que terminó. Se mira la frase tal cual, porque preparar() le quita el «ya».
let crudo = ""; const YA_HICE = /^ya (me |lo |la |le |les |los |las )?[a-z]{2,}(e|i|amos|imos)\b/;
const misTareas = () => D.lista("tareas").filter(t => !t.hecho && (!t.asignadoId || t.asignadoId === yoId()));
function tareaEn(txt) {
  const q = palabras(txt).filter(w => !/^(hice|termine|complete|listo|marca|marcar|hecho|hecha|pospon|posponer|pasa|mueve|borra|elimina|pendiente|tarea|nota|lunes|martes|miercoles|jueves|viernes|sabado|domingo|hoy|manana|ya)$/.test(w)); if (!q.length) return null;
  const l = misTareas().map(t => ({ t, s: puntaje(q, t.titulo) })).filter(x => x.s >= Math.min(2, q.length * 2)).sort((a, b) => b.s - a.s);
  return l.length && (l.length === 1 || l[0].s > l[1].s) ? { t: l[0].t } : l.length ? { l: l.slice(0, 5).map(x => x.t) } : null;
}
const conTarea = (e, f, verbo) => (e.t ? f(e.t) : pregunta(() => null, { texto: `¿Cuál ${verbo}?`, filas: e.l.map(t => ({ t: t.titulo, d: cuando(t.fecha, t.hora), toca: () => { suelta(); return f(t); } })) }));
const hacer = t => { D.cambiar("tareas", t.id, { hecho: true, hechoEn: Date.now() }); const q = misTareas().filter(x => x.fecha && x.fecha <= hoy()).length; return { ok: true, animo: "feliz", texto: uno([`¡Hecho! Tachado: «${t.titulo}»`, `Una menos, ${jefe()} 💪 «${t.titulo}»`]), sub: q ? `Te ${q === 1 ? "queda 1" : "quedan " + q} para hoy.` : "No te queda nada para hoy 🙌", acciones: [btnDeshacer(() => { D.cambiar("tareas", t.id, { hecho: false, hechoEn: null }); return { texto: "Deshecho: sigue pendiente." }; })] }; };
function posponer(txt) {
  const f = fechaDe(txt), h = horaDeFrase(f.resto), a = f.fecha || sumarDias(hoy(), 1);
  if (/\b(atrasad[oa]s|todo|todos|todas|pendientes de hoy|los pendientes|mis pendientes)\b/.test(norm(txt))) {
    const l = misTareas().filter(t => t.fecha && (/\batrasad/.test(norm(txt)) ? t.fecha < hoy() : t.fecha <= hoy())); if (!l.length) return { ok: true, texto: "No tienes pendientes atrasados 🙌" };
    const antes = l.map(t => [t.id, t.fecha]); l.forEach(t => D.cambiar("tareas", t.id, { fecha: a }));
    return { ok: true, texto: `Pasé ${plural(l.length, "pendiente")} para ${cuando(a)}.`, acciones: [btnDeshacer(() => { antes.forEach(([id, x]) => D.cambiar("tareas", id, { fecha: x })); return { texto: "Deshecho: volvieron a su día." }; })] };
  }
  const e = tareaEn(f.resto); if (!e) return null;
  return conTarea(e, t => { const antes = { fecha: t.fecha, hora: t.hora || "" }; D.cambiar("tareas", t.id, { fecha: a, hora: h.hora || t.hora || "" }); return { ok: true, texto: `Listo: «${t.titulo}» queda para ${cuando(a, h.hora || t.hora)}.`, acciones: [btnDeshacer(() => { D.cambiar("tareas", t.id, antes); return { texto: "Deshecho." }; })] }; }, "muevo");
}

// ---------------------------------------------------------------- manos libres en el lavado: pasos y reloj de la orden
const conReloj = (o, corre) => { const r = o.reloj || { desde: null, acum: 0 }, ms = n0(r.acum) + (r.desde ? Date.now() - r.desde : 0); return D.cambiar("ordenes", o.id, { reloj: corre ? (r.desde ? r : { desde: Date.now(), acum: ms }) : { desde: null, acum: ms } }); };
const minReloj = o => { const r = o.reloj || {}; return Math.round((n0(r.acum) + (r.desde ? Date.now() - r.desde : 0)) / 60000); };
const pasoActual = o => (o.pasos || []).findIndex(p => !p.ok);
export function comoVaOrden(o = enCurso()) {
  if (!o) return { texto: "No hay ningún servicio en curso ahora.", acciones: [btnDecir("¿Cuál sigue?", "siguiente cita")] };
  const P = o.pasos || [], h = P.filter(p => p.ok).length, i = pasoActual(o), m = minReloj(o), est = N.minutosEstandar(o); recuerda(D.uno("clientes", o.clienteId));
  return { texto: P.length ? `${o._cliente || "Servicio"}: ${h} de ${P.length} pasos${m ? `, llevas ${duracion(m)}` : ""}.` : `${o._cliente || "Servicio"}: ${m ? "llevas " + duracion(m) : "todavía no corre el reloj"}.`, sub: m ? (m > est ? `Vas ${duracion(m - est)} por encima del tiempo estándar.` : `Te quedan ${duracion(est - m)} del tiempo estándar.`) : `Tiempo estándar: ${duracion(est)}.`, progreso: P.length ? h / P.length : 0, lista: i >= 0 ? [`Ahora toca: ${P[i].t}`, P[i + 1] && `Después: ${P[i + 1].t}`].filter(Boolean) : P.length ? ["Todos los pasos listos: falta la revisión final."] : null,
    acciones: [i >= 0 && { n: "Paso listo", i: "check", primario: true, f: () => pasoListo() }, { n: (o.reloj || {}).desde ? "Pausar el reloj" : "Seguir el reloj", i: (o.reloj || {}).desde ? "pause" : "play", f: () => reloj(!(o.reloj || {}).desde) }, btnIr("Abrir la orden", "ordenes/" + o.id)].filter(Boolean) };
}
function pasoListo() {
  let o = enCurso(); if (!o) return null;
  if (o.estado === "recepcion") o = D.cambiar("ordenes", o.id, { estado: "proceso", inicio: o.inicio || Date.now(), reloj: { desde: Date.now(), acum: n0((o.reloj || {}).acum) } });
  const P = o.pasos || [], i = pasoActual(o); if (i < 0) return { ok: true, animo: "feliz", texto: "Ya no quedan pasos. Toca la revisión final.", acciones: [btnIr("Abrir la orden", "ordenes/" + o.id)] };
  if (!(o.reloj || {}).desde && o.estado === "proceso") conReloj(o, true);
  D.cambiar("ordenes", o.id, x => ({ pasos: (x.pasos || []).map((p, j) => (j === i ? Object.assign({}, p, { ok: true, en: Date.now() }) : p)) })); const sig = P[i + 1];
  return { ok: true, animo: sig ? "" : "feliz", texto: sig ? `Listo. Sigue: ${sig.t}` : "¡Último paso hecho! Falta la revisión final 🏁", sub: `${i + 1} de ${P.length} · «${P[i].t}» tachado.`, progreso: (i + 1) / P.length, manos: true, acciones: [sig ? { n: "Paso listo", i: "check", primario: true, f: () => pasoListo() } : btnIr("Hacer la revisión", "ordenes/" + o.id), btnDeshacer(() => { D.cambiar("ordenes", o.id, x => ({ pasos: (x.pasos || []).map((p, j) => (j === i ? Object.assign({}, p, { ok: false, en: null }) : p)) })); return { texto: "Deshecho." }; })] };
}
function empezarOrden() {
  const o = enCurso(); if (!o) return null;
  if (o.estado === "recepcion") D.cambiar("ordenes", o.id, { estado: "proceso", inicio: o.inicio || Date.now(), reloj: { desde: Date.now(), acum: 0 } }); else conReloj(o, true);
  const P = o.pasos || [], i = pasoActual(o); return { ok: true, manos: true, texto: i >= 0 ? `Reloj corriendo ⏱️ Primero: ${P[i].t}` : "Reloj corriendo ⏱️", sub: "Cuando termines cada paso, dime «listo» y te digo el que sigue.", acciones: [i >= 0 && { n: "Paso listo", i: "check", primario: true, f: () => pasoListo() }, btnIr("Abrir la orden", "ordenes/" + o.id)].filter(Boolean) };
}
function reloj(corre) { const o = enCurso(); if (!o) return null; conReloj(o, corre); return { ok: true, texto: corre ? "Reloj corriendo de nuevo ⏱️" : `Reloj en pausa. Llevas ${duracion(Math.max(1, minReloj(o)))}.`, acciones: [{ n: corre ? "Pausar" : "Seguir", i: corre ? "pause" : "play", f: () => reloj(!corre) }] }; }

// ---------------------------------------------------------------- compras
function queComprar() {
  const bajos = N.stockBajo(), l = N.pendientesDeCompra(), urg = l.filter(x => n0(x.prioridad) === 1), cero = bajos.filter(p => !n0(p.stock)).length;
  if (!l.length && !bajos.length) return { ok: true, texto: "No falta comprar nada 🙌" };
  if (!l.length) return { texto: `${plural(bajos.length, "producto")} por acabarse:`, filas: bajos.slice(0, 6).map(p => ({ t: p.nombre, d: `quedan ${n0(p.stock)} · mínimo ${n0(p.minimo)}`, i: "package", rojo: true, ir: "inventario/producto/" + p.id })), acciones: [btnIr("Ver el inventario", "inventario", "package")] };
  const ver = (urg.length ? urg : l).slice(0, 8), provs = [...new Set(ver.map(x => N.proveedorDe(x)).filter(p => p && p.tel))].slice(0, 2);
  return { texto: urg.length ? `Lo urgente suma ${soles(suma(urg, N.costoCompra))}:` : `Tu lista suma ${soles(suma(l, N.costoCompra))}:`, filas: ver.map(x => ({ t: (n0(x.cant) > 1 ? x.cant + " × " : "") + x.item, d: [n0(x.precio) ? soles(N.costoCompra(x)) : "por cotizar", (N.proveedorDe(x) || {}).nombre || x.donde].filter(Boolean).join(" · "), i: "shopping-cart", rojo: n0(x.prioridad) === 1 })),
    sub: [l.length > ver.length && `Hay ${l.length - ver.length} más para después.`, cero && `En tu inventario, ${plural(cero, "producto está", "productos están")} en cero.`].filter(Boolean).join(" "),
    acciones: [...provs.map(p => btnWa(p.tel, N.textoPedido(p), "Pedir a " + p.nombre.split(" / ")[0])), btnIr("Ver la lista", "inventario/comprar", "shopping-cart")] };
}
/** «Haz el pedido», «escríbele al proveedor»: el mensaje listo, para leerlo antes de mandarlo */
function hacerPedido(txt) {
  const t = norm(txt), ps = D.lista("proveedores").filter(p => p.tel), con = ps.filter(p => N.pedidoDe(p).length), urg = con.filter(p => N.pedidoDe(p).some(x => n0(x.prioridad) === 1)), suyos = urg.length ? urg : con;
  const p = ps.find(x => norm(x.nombre).split(/[^a-z0-9]+/).some(w => w.length > 4 && t.includes(w))) || (suyos.length === 1 && suyos[0]);
  if (!p) return suyos.length ? { texto: "¿A quién le pido?", opciones: suyos.map(x => ({ n: x.nombre, v: "haz el pedido a " + x.nombre })) } : { texto: ps.length ? "Tu lista de compras está vacía. Dime qué falta: «hay que comprar guantes»." : "Todavía no tienes proveedores con WhatsApp.", acciones: [btnIr(ps.length ? "Ver la lista" : "Agregar un proveedor", ps.length ? "inventario/comprar" : "inventario/proveedores")] };
  const l = N.pedidoDe(p), m = N.textoPedido(p);
  return { texto: l.length ? `El pedido para ${p.nombre} suma ${soles(suma(l, N.costoCompra))}. Léelo antes de mandarlo:` : `No tienes nada anotado para ${p.nombre}.`, mensaje: m, acciones: [btnWa(p.tel, m, "Pedir por WhatsApp"), btnIr("Cambiar la lista", "inventario/comprar", "pencil")] };
}
function agregarCompra(txt) {
  if (!D.puedeEditar("porComprar")) return null;
  const precio = /soles|s\//i.test(txt) ? montoEn(txt) : null, item = capital(txt.replace(/^\s*(?:agrega(?:r|me)?|a[ñn]ade|pon(?:er|me)?|suma|mete|anota(?:r|me)?|apunta|hay que comprar|falta(?:n)? comprar|falta(?:n)?|comprar|se acab[oó](?: el| la| los| las)?|se est[aá] acabando(?: el| la)?)\s+/i, "").replace(/\s*(?:a|en|para)\s+(?:la\s+|mi\s+)?(?:lista(?:\s+de\s+(?:compras|la compra|cosas por comprar))?|compras|lo que hay que comprar|por comprar).*$/i, "").replace(/\b(?:por|de)\s+(?:s\/\.?\s*)?\d+(?:[.,]\d+)?\s*(?:soles)?\s*$/i, "").trim());
  if (item.length < 3) return null;
  const x = D.guardar("porComprar", { item, tipo: "insumo", cant: 1, precio, prioridad: /\burgente|se acabo\b/.test(norm(txt)) ? 1 : 2, estado: "pendiente", donde: "", revisar: "" });
  return { ok: true, texto: `Agregado a la lista de compras: «${item}» 🛒`, acciones: [btnDecir("Ver qué falta comprar", "¿qué falta comprar?"), btnDeshacer(() => { D.borrar("porComprar", x.id); return { texto: "Deshecho." }; })] };
}

// ---------------------------------------------------------------- qué responder cuando preguntan o ponen peros
const PEROS = [[/\b(caro|muy alto|mucho cobras|carisimo)\b/, "r-caro"], [/\b(lo va a pensar|lo voy a pensar|lo piensa|lo consulta|te aviso)\b/, "r-pensar"], [/\b(descuento|rebaja|menos|promocion)\b/, "r-descuento"], [/\b(mas barato|otro lo hace|en otro lado|competencia)\b/, "r-barato"], [/\b(zona|llegan a|van a|atienden en)\b/, "r-zona"], [/\b(cuanto demora|cuanto tarda|cuanto tiempo)\b/, "r-tiempo"], [/\b(como pago|formas de pago|aceptan tarjeta)\b/, "r-pago"], [/\b(cuanto cuesta|precios?)\b/, "r-precios"]];
function queRespondo(txt) {
  const n = norm(txt), p = PEROS.find(([re]) => re.test(n)); if (!p) return null;
  const cs = clientesEn(txt), c = cs.length === 1 ? cs[0] : null, msg = N.mensaje(p[1], Object.assign(N.varsRespuesta(), c ? N.varsCliente(c) : { nombre: "" })).replace(/^[\s,]+/, "");
  return { texto: "Respóndele algo así:", mensaje: msg, sub: "Escucha primero, da valor y no regales el precio.", acciones: [c && c.tel ? btnWa(c.tel, msg) : { n: "Copiar", i: "copy", primario: true, f: () => { copiar(msg); return { ok: true, texto: "Copiado. Pégalo en el chat." }; } }] };
}

// ---------------------------------------------------------------- la lista de lo que entiende como agente
// Cada una dice cuándo es suya (si) y qué hace (f). Gana la primera que responde algo.
const D7 = "hoy|manana|pasado manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo";
const VERBO = /^(agenda|agendar|agendame|agendale|agendalo|agendala|reserva|reservar|reservale|separa|separar|separale|programa|programar)\b/;
const HABLA = [
  { id: "deshacer", si: n => /^(deshaz|deshacer|deshazlo|deshace( eso)?|me equivoque|regresa eso)\b/.test(n), f: () => { const f = CTX.deshacer; CTX.deshacer = null; return f ? f() : { texto: "No tengo nada que deshacer." }; } },
  // manos libres: solo si hay un servicio en curso
  { id: "paso", si: n => enCurso() && /^(listo|paso listo|siguiente( paso)?|ya( esta)?|hecho|termine( el paso| ese)?|continua con el siguiente|que sigue|el que sigue|next)$/.test(n), f: pasoListo },
  { id: "empieza", si: n => enCurso() && /^(empieza|empezar|empezamos|comienza|arranca|inicia|dale)( el)?( reloj| cronometro| servicio| trabajo| lavado)?$/.test(n), f: empezarOrden },
  { id: "pausa", si: n => enCurso() && /^(pausa|pausar|para|deten|detener|pare)( el)?( reloj| cronometro| tiempo| servicio)?$/.test(n), f: () => reloj(false) },
  { id: "sigue", si: n => enCurso() && /^(sigue|seguir|continua|reanuda|reanudar)( el)?( reloj| cronometro| tiempo| servicio)?$/.test(n), f: () => reloj(true) },
  { id: "comova", si: n => /^(como va|en que va|como vamos con|cuanto (le )?falta (a|al|para terminar)|estado de(l)?)( el| la)? ?(servicio|lavado|trabajo|auto|orden|carro)/.test(n), f: () => comoVaOrden() },
  // citas
  { id: "vercitas", si: (n, t) => new RegExp("^(ver |mi |la |muestrame la )?agenda( de| del| para)?( la| el| este)?( proxima| proximo)?( " + D7 + "| semana)?$").test(n) && !clientesEn(t).length, f: t => (/\bsemana\b/.test(norm(t)) ? verSemana() : responderCharla({ tipo: "citas", fecha: fechaDe(t).fecha || hoy() })) },
  { id: "semana", si: n => /\b(que (tengo|hay|toca)|como (esta|viene|va)|mis citas|citas)\b.*\b(la|esta|de la|proxima) semana\b/.test(n), f: () => verSemana() },
  { id: "mover", si: (n, t) => /^(mueve|mover|muevela|muevelo|muevele|pasa|pasar|pasala|pasalo|cambia|cambiar|cambiala|reprograma|reprogramar|reagenda|reagendar|posterga|postergar|corre|correr|adelanta|adelantar|atrasa|atrasar|retrasa)\b/.test(n) && (/\b(cita|reserva|turno)\b/.test(n) || clientesEn(t).some(c => activasDesde().some(x => x.clienteId === c.id)) || (/^(muevel|pasal|cambial)/.test(n) && CTX.cita)) && !/\b(precio|clave|foto|tema|horario)\b/.test(n), f: citaMover },
  { id: "cancelar", si: (n, t) => /^(cancela|cancelar|cancelala|anula|anular|anulala|borra|elimina|suspende)\b/.test(n) && (/\b(cita|reserva|turno)\b/.test(n) || /^(cancelala|anulala)/.test(n) || clientesEn(t).some(c => activasDesde().some(x => x.clienteId === c.id))) && !/\b(temporizador|alarma|timer)\b/.test(n), f: citaCancelar },
  { id: "confirmar", si: (n, t) => /^(confirma|confirmar|confirmala|confirmalo|acepta|aceptar)\b/.test(n) && (/\b(cita|citas|reserva|reservas|todas|todos)\b/.test(n) || clientesEn(t).length || n.split(" ").length === 1), f: citaConfirmar },
  { id: "libres", si: n => !/\bmanos libres\b/.test(n) && /\b(libres?|disponibles?|disponibilidad|huecos?|cupos?|espacios?)\b/.test(n) && !/^(anota|recuerda|apunta|agenda)/.test(n), f: horasLibres },
  { id: "agendar", si: (n, t) => (VERBO.test(n) && !new RegExp("^agenda (de|del|para)( el| la)? (" + D7 + "|semana)$").test(n)) || /^(pon|ponme|ponle|poner|crea|crear|haz|hazme|hazle|nueva|una|quiero|registra|anota|apunta|dame)\b.*\b(cita|reserva|turno)\b/.test(n) || /^cita (para|con|a|de)\b/.test(n), f: citaNueva },
  { id: "camino", si: n => /\b(en camino|estoy yendo|ya voy|voy saliendo|voy para alla|salgo para|voy donde|saliendo)\b/.test(n) && !/^(escribe|escribele|manda|mandale|dile|avisa|avisale|envia|enviale)\b/.test(n), f: t => { const cs = clientesEn(t), c = cs.length ? activasDesde().find(x => cs.some(k => k.id === x.clienteId)) : siguienteCita(); return c ? camino(c) : { texto: "No tienes una cita a la que ir ahora." }; } },
  { id: "llegue", si: (n, t) => /^(ya )?(llegue|llegamos|estoy (aqui|donde|con))\b/.test(n) || (/^(empieza|empezar|empecemos|inicia|comienza|arranca|abre la orden)\b/.test(n) && (clientesEn(t).length || /\b(servicio|lavado|orden)\b/.test(n))), f: t => { const cs = clientesEn(t), c = cs.length ? activasDesde().find(x => cs.some(k => k.id === x.clienteId)) : siguienteCita(); return c && c.fecha === hoy() ? llegue(c) : c ? { texto: `La cita de ${c._cliente} es ${cuando(c.fecha, c.hora)}, no hoy.`, acciones: [{ n: "Empezar igual", f: () => llegue(c) }, { n: "No", f: () => ({ texto: "Ok 👌" }) }] } : { texto: "No encuentro la cita.", acciones: [btnIr("Crear una orden", "ordenes", "clipboard-list")] }; } },
  { id: "siguiente", si: n => /^(cual es )?(mi |la |el )?(siguiente|proxim[ao])( cita| servicio| cliente| parada| trabajo)?$/.test(n) || /\b(cual|quien|que|donde) (es |me )?(sigue|toca)( ahora| despues)?$/.test(n) || /^a donde (voy|vamos|me toca)/.test(n) || /^adonde (voy|vamos)/.test(n), f: () => verSiguiente() },
  { id: "ruta", si: (n, t) => /\b(ruta|como llego|como llegar|mapa|donde vive|donde queda|direccion de|navega|navegar)\b/.test(n) && (clientesEn(t).length || /\b(ruta|mapa)\b/.test(n)), f: rutaDe },
  // compras y clientes
  { id: "quecomprar", si: n => /\b(que|cual(es)?) .*\b(falta|faltan|hay que|tengo que|debo|debemos)\b.*\bcomprar\b/.test(n) || /^(ver |mi |la )?lista de compras$/.test(n) || /\b(que se (esta )?acab|stock bajo|por acabarse|que esta por acabar|me falta algun producto|falta en el inventario)\b/.test(n), f: queComprar },
  { id: "pedido", si: n => /^(haz|hazme|hacer|arma|armame|prepara|preparame|manda|mandale|quiero hacer|dame|escribe|escribele|pide|pidele)\b.*\b(pedido|proveedor(es)?)\b/.test(n), f: hacerPedido },
  { id: "agregarcompra", si: n => (/^(agrega|agregar|anade|pon|suma|mete|anota|apunta)\b.*\b(lista|compras|por comprar)\b/.test(n)) || /^(hay que comprar|falta comprar|faltan comprar|se acabo|se esta acabando)\b/.test(n), f: agregarCompra },
  { id: "clientenuevo", si: n => /^(nuevo cliente|nueva clienta|cliente nuevo|clienta nueva)\b/.test(n) || /^(registra|registrar|agrega|agregar|crea|crear|anota|guarda)\b( a| al| un| una| la)*( nuev[oa])? client[ea]\b/.test(n), f: clienteNuevo },
  { id: "lead", si: n => /^(nueva consulta|consulta de|nuevo prospecto|nuevo interesado|anota (la|una) consulta|registra (la|una) consulta)\b/.test(n) || /\b(pregunto por|esta preguntando|me escribio por|esta interesad[oa])\b/.test(n), f: leadNuevo },
  // plata
  { id: "deudas", si: n => /\b(quien(es)? (me |nos )?(debe|deben|falta|faltan)( pagar)?|por cobrar|me deben|nos deben|deudas|deudores|cuanto (me |nos )?deben?)\b/.test(n), f: deudas },
  { id: "pago", si: (n, t) => !/^(cuanto|cuantos|que|quien|como|cual|recuerda|recuerdame|anota que|apunta que)\b/.test(n) && ((/^(cobra|cobrar|cobrale|cobre|cobro|cobramos)\b/.test(n) && (montoEn(t) || clientesEn(t).length || enCurso())) || /^(registra|registrar|anota|apunta)\b.*\b(cobro|pago de|pago que)\b/.test(n) || (/\b(me|nos) (pago|cancelo|yapeo|abono|deposito|transfirio|dio)\b/.test(n) && montoEn(t)) || (clientesEn(t).length && /\b(pago|cancelo|yapeo|abono|deposito|transfirio)\b/.test(n) && montoEn(t))), f: registrarPago },
  { id: "cotizar", si: (n, t) => (/^(cuanto (cuesta|sale|vale|seria|es|cobro|cobramos|le cobro)|precio|precios|cotiza|cotizar|cotizame|cotizacion|presupuesto|a cuanto|que precio|dame el precio)\b/.test(n) && serviciosEn(t).length) || /^(mis |los |lista de |ver )?precios$/.test(n) || /^(cotiza|cotizar|cotizacion|presupuesto)\b/.test(n), f: (t, n) => cuenta(t, n, true) || cotizar(t) },
  { id: "volver", si: n => /\b(a quien(es)? (le |les )?(toca|escribo|escribimos|llamo|puedo escribir|le escribo)|les? toca volver|por volver|quien(es)? no (ha|han) vuelto|clientes (dormidos|perdidos|en riesgo|por llamar)|recuperar clientes|a quien le vendo)\b/.test(n), f: aQuienVolver },
  { id: "cumples", si: n => /\bcumple(anos|n)?\b/.test(n) && !/^(anota|recuerda|apunta)/.test(n) && !/\bmeta\b/.test(n), f: cumples },
  // hablar con clientes
  { id: "responder", si: n => /^(que (le )?(respondo|contesto|digo)|como (le )?(respondo|contesto))\b/.test(n) || /^(me |un cliente |el cliente |la clienta )?(dice|dicen|me dice|me dicen|dijo)( que)?\b/.test(n), f: queRespondo },
  { id: "llamar", si: (n, t) => /^(llama|llamar|llamalo|llamala|marca a|marcale|timbra|telefonea)\b/.test(n) && !/^llamame\b/.test(n) && (clientesEn(t).length || telEn(t).tel || CTX.cliente), f: llamar },
  { id: "escribir", si: (n, t) => /^(escribe|escribele|escribir|manda|mandale|mandar|envia|enviale|enviar|dile|avisa|avisale|respondele|contestale|recuerdale|recordale|mensaje (a|para)|whatsapp a|pasale)\b/.test(n) && !/^(escribe|escribeme|manda) (un |una )?(texto|publicacion|post|caption|historia|nota)\b/.test(n) && (clientesEn(t).length || telEn(t).tel || (CTX.cliente && PRON.test(n))), f: escribir },
  { id: "notacliente", si: (n, t) => clientesEn(t).length === 1 && (/^(en la ficha de|en el perfil de|a la ficha de|guarda en la ficha)\b/.test(n) || (/^(a |la |el )?\w+/.test(n) && /\b(no le gusta|le gusta|prefiere|es alergic[oa]|siempre pide|nunca quiere)\b/.test(n) && !/^(anota|recuerda|apunta|recuerdame|escribe|agenda|manda)\b/.test(n))), f: t => notaCliente(t, clientesEn(t)[0]) },
  { id: "ficha", si: (n, t) => clientesEn(t).length && (/^(quien es|ficha de|datos de|cuentame (de|sobre)|hablame de|informacion de|info de|historial de|que sabes de|numero de|telefono de|busca a|buscame a|cuando vino|cuando fue la ultima|que auto tiene)\b/.test(n) || palabras(t).length <= 2 && !fechaDe(t).fecha && !/^(anota|recuerda|apunta|gaste|compre|recuerdame|donde|como|que)\b/.test(n)), f: t => unCliente(t, ficha) },
  // pendientes
  { id: "posponer", si: n => /^(pospon|posponer|posterga|postergar|pasa|pasar|mueve|deja|cambia)\b/.test(n), f: posponer },
  { id: "hecho", si: n => /^(ya )?(hice|hicimos|termine|terminamos|complete|marca(r)? (como )?(hech[oa]|list[oa])|tacha|cumpli|acabe)\b/.test(n) || (/^(ya )?(compre|llame|pague|escribi|publique|imprimi|lave|entregue)\b/.test(n) || YA_HICE.test(crudo)) && !montoEn(n), f: t => { const e = tareaEn(t); return e ? conTarea(e, hacer, "terminaste") : null; } }
];
function verSemana() {
  const H = hoy(), l = activasDesde(H).filter(c => c.fecha <= sumarDias(H, 7)), dias = Array.from({ length: 7 }, (_, i) => sumarDias(H, i)).filter(f => N.capacidadDia(f)), libres = dias.filter(f => !l.some(c => c.fecha === f));
  return { texto: l.length ? `En los próximos 7 días tienes ${plural(l.length, "cita")}: ${soles(suma(l, c => n0(c.total)))}.` : "Los próximos 7 días están libres.", filas: l.slice(0, 8).map(filaCita), sub: libres.length ? `Días sin citas: ${libres.map(f => diaCorto(f).toLowerCase()).join(", ")}.` : "", acciones: [btnIr("Abrir la agenda", "agenda", "calendar-days"), libres.length && btnDecir("¿A quién le escribo?", "¿a quién le toca volver?")].filter(Boolean) };
}

// ---------------------------------------------------------------- entrada única
const CORTESIA = /^(?:(?:por favor|porfa|porfavor|porfis|a ver|oye|mira|bueno|ya pues|ya|ok|okey|hey)[\s,]+)*(?:(?:puedes|podrias|me puedes|me podrias|me ayudas a|ayudame a|quiero que|necesito que|quisiera que|quiero|necesito|quisiera|tienes que|vamos a)\s+)?/;
export const sinNombre = t => String(t || "").trim().replace(/^[¿¡\s]*(?:(?:oye|hey|hola|ok|okey)[\s,]+)?(?:friday|fraidei|fraiday|fry ?day)\b[\s,.:!?]*/i, "").trim();
/** Limpia la frase para reconocer órdenes: sin «Friday», sin cortesía y sin signos */
function preparar(texto) {
  let t = sinNombre(texto); const n0_ = norm(t).replace(/[¿?¡!]/g, " ").replace(/\s+/g, " ").trim(), c = (n0_.match(CORTESIA) || [""])[0];
  if (c && n0_.length > c.length + 2) t = t.replace(/^[¿¡\s]+/, "").split(/\s+/).slice(c.trim().split(/\s+/).length).join(" ");
  t = t.replace(/[\s,]*(por favor|porfa|porfavor|gracias)[.!\s]*$/i, "").trim();
  return { t, n: norm(t).replace(/[¿?¡!]/g, " ").replace(/[,;:]/g, " ").replace(/\.(?!\d)/g, " ").replace(/\s+/g, " ").trim() };
}
const SI = /^(si|sip|claro|dale|ok|okey|oki|hazlo|confirmo|confirma|correcto|exacto|de una|ya|listo|perfecto|esta bien|asi es|adelante|bueno)( (claro|por favor|dale|hazlo|jefe|friday|esta bien|agendalo|agendala|guardalo|registralo|muevela))?$/, NO = /^(no|nop|nel|negativo|cancela|cancelar|olvidalo|dejalo|mejor no|no gracias|ya no|espera)( (gracias|lo hagas|todavia))?$/;
const ORDENES = "anota|apunta|recu[eé]rdame|agenda|ag[eé]ndame|reserva|registra|cobra|escr[ií]bele|m[aá]ndale|av[ií]sale|ll[aá]ma|pon|cancela|confirma|mueve|abre|agrega|dime|mu[eé]strame|calcula|cotiza";
/** Una frase puede traer dos órdenes: «agenda a Lucía mañana y recuérdame llevar cera» */
const partir = t => t.split(new RegExp("\\s*(?:;|,?\\s+(?:y|e)\\s+(?:luego\\s+|despu[eé]s\\s+|tambi[eé]n\\s+)?|,\\s*(?:luego|despu[eé]s)\\s+)(?=(?:" + ORDENES + ")\\b)", "i")).map(x => x.trim()).filter(Boolean);
/** Si la respuesta trae un botón principal, un «sí» vale como tocarlo; y un «no», como el botón «No». */
const alcance = r => { if (r && r.then) return r.then(alcance); if (r && !CTX.si) { const a = (r.acciones || []).filter(Boolean), p = a.find(x => x.primario && x.f), n = a.find(x => x.n === "No" && x.f); CTX.toque = p ? p.f : null; CTX.nones = n ? n.f : null; } return r; };
// Reglas que se fijan en una o dos palabras. Si la frase pide crear o aconsejar («un guion para un video de 15 segundos»), no van.
const SUELTAS = new Set(["tiempo", "enlaces", "quehago", "ruta", "posponer", "hecho", "llegue", "camino", "pago"]);
/** Devuelve la respuesta (o una promesa) o null si no lo entendió. */
export const procesarSync = texto => alcance(interpretar(texto));
const GRACIAS = /^((muchas|muchisimas|mil|ok|listo|perfecto|ya|genial|excelente|bravo) )*(gracias|grax|gracia)( (friday|jefa|amiga|por todo|por la ayuda|bro|hermana))*$/;
function interpretar(texto) {
  const { t, n } = preparar(texto); crudo = norm(sinNombre(texto)).trim();
  if (GRACIAS.test(norm(sinNombre(texto)).replace(/[¿?¡!.,]/g, " ").replace(/\s+/g, " ").trim())) return responderCharla({ tipo: "gracias" });
  if (!n) { const l = loQueToca().filter(x => x.p >= 80)[0], r = responderCharla({ tipo: "saludo" }); return l ? { texto: r.texto, sub: `${l.t}${l.d ? " · " + l.d : ""}`, acciones: l.a } : r; }
  if (CTX.si && SI.test(n)) { const f = CTX.si; suelta(); return f(); }
  if (!CTX.espera && CTX.toque && (SI.test(n) || /^(mandalo|mandaselo|envialo|enviaselo|abrelo|abre whatsapp|registralo|copialo)$/.test(n))) { const f = CTX.toque; CTX.toque = null; return f(); }
  if (!CTX.espera && CTX.nones && NO.test(n)) { const f = CTX.nones; CTX.toque = CTX.nones = null; return f(); }
  if (CTX.no && NO.test(n)) { const f = CTX.no; suelta(); return f(); }
  if (CTX.espera) { const r = CTX.espera(t); if (r) return r; if (NO.test(n)) { suelta(); return { texto: "Listo, lo dejamos ahí 👌" }; } }
  if (/^(si|sip|claro)$/.test(n)) return { texto: `¿Sí a qué, ${jefe()}? 😄 Dime y lo hago.` };
  if (NO.test(n)) return { texto: uno(["Listo, no hay nada a medias 👌", `Ok, ${jefe()} 👌`]) };
  const libre = esLibre(texto);
  for (const h of [...TALLER, ...HABLA, ...MAS]) { if (libre && SUELTAS.has(h.id)) continue; let va = false; try { va = h.si(n, t); } catch (e) { console.error("FRIDAY", h.id, e); } if (va) { const r = h.f(t, n); if (r) { CTX.ultima = h.id; return r; } } }
  const x = entenderCharla(texto);
  if (x.tipo === "nose") return null;
  if (x.tipo === "nota" && x.cliente) recuerda(x.cliente);
  CTX.ultima = x.tipo; return responderCharla(x);
}
/** Varias órdenes en una frase: las responde en orden. Devuelve siempre una lista. */
export async function procesar(texto) {
  const partes = partir(sinNombre(texto)), out = [];
  if (partes.length < 2 || CTX.espera) { const r = await procesarSync(texto); return [r]; }
  for (const p of partes) out.push(await procesarSync(p));
  return out.every(r => !r) ? [null] : out.filter(Boolean);
}
export const guardarComoNota = t => responderCharla(Object.assign({ tipo: "nota" }, armarNota(t)));
