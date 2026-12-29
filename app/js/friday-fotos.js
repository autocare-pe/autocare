// AUTOCARE · FRIDAY y las fotos. Llega solo cuando alguien lo pide.
//   PrecioFoto · el precio con una foto: mira qué vehículo es y qué tan sucio está, y arma el mensaje con TUS precios.
//   Historia   · el antes y después listo para tu historia. Se arma sola al entregar el auto; la placa se tapa aquí con el dedo.
// La foto del precio pasa por la IA de Cloudflare y no se guarda. La historia se dibuja en tu equipo.
import { html, useState, useEffect, useRef } from "../vendor/preact-htm.js";
import * as D from "./datos.js";
import * as N from "./negocio.js";
import { Icono, aviso } from "./ui.js";
import { mirarFoto } from "./friday-cerebro.js";
import { cargar, letra, redondo, placaAC, entregar } from "./lienzo.js";
import { hoy, sumarDias, copiar, comprimir, clases, soles, relativa, fechaCorta, n0 } from "./util.js";

const Pastillas = ({ l, v, pon, nombre }) => html`<div class="fz-past" role="group" aria-label=${nombre}>${l.map(([x, n]) => html`<button type="button" class=${clases("fp-chip", v === x && "usado")} aria-pressed=${v === x} onClick=${() => pon(x)}>${n}</button>`)}</div>`;

// ---------------------------------------------------------------- el precio con una foto
const TAM = [["auto", "Auto"], ["suv", "SUV"], ["pickup", "Camioneta"], ["van", "Van"]], UN = { auto: "un auto", suv: "un SUV", pickup: "una camioneta", van: "una van" }, TU = { auto: "auto", suv: "SUV", pickup: "camioneta", van: "van" };
const FALLA = { APAGADA: "Mi IA está apagada.", SIN_INTERNET: "Sin internet no puedo mirarla.", CUOTA: "Por hoy ya usé lo gratis de mi IA; vuelve a las 7 p. m.", SESION: "No pude confirmar que eres tú: cierra la app y vuelve a entrar.", TARDA: "Se demoró mucho en contestar." };
const corto = n => String(n || "").replace(/ AUTOCARE$/i, "");
const paquetes = () => N.serviciosActivos().filter(s => s.paquete && s.web !== false).sort((a, c) => n0(a.precio) - n0(c.precio));   // del más chico al más completo, como en la web
export const sucio = () => N.serviciosActivos().find(s => !s.paquete && /suciedad\s+fuerte/i.test(s.nombre || ""));
/** El mensaje para el cliente: corto, con los precios de hoy y una sola pregunta */
export function mensajePrecio(m) {
  const x = m.fuerte && sucio(), porque = m.v && m.v.fuerte && m.v.motivo;
  return `Para tu ${TU[m.tam]}:\n\n${paquetes().map(s => `*${corto(s.nombre)} ${soles(N.precioCon(s, m.tam))}*${s.destacado ? " (el recomendado)" : ""}`).join("\n")}${x ? `\n\n${porque ? `En la foto se ve ${porque}` : "Se ve suciedad fuerte"}: se suman ${soles(N.precioCon(x, m.tam))}. Lo confirmamos al ver el auto.` : ""}\n\n¿Cuál te separo? También puedes elegir tu hora aquí: ${N.webBase()}/reservar`;
}
export function PrecioFoto({ r }) {
  const m = r.mem, arch = useRef(), [est, setEst] = useState(m.foto ? "listo" : ""), [dice, setDice] = useState(""), [, rep] = useState(0), pon = x => { Object.assign(m, x); rep(n => n + 1); }, x = sucio();
  const abre = async e => {
    const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return; setDice(""); let foto;
    try { foto = await comprimir(f, 896, .78); } catch (z) { setDice("No pude abrir esa foto. Prueba con otra."); return; }
    pon({ foto, tam: "auto", fuerte: false, v: null, falla: "" }); setEst("mira");
    try { const v = await mirarFoto(foto); if (m.foto !== foto) return; pon(v.hay ? { v, tam: v.tipo || "auto", fuerte: v.fuerte } : { falla: "No veo un vehículo en esa foto." }); } catch (z) { if (m.foto !== foto) return; pon({ falla: FALLA[z.codigo] || "Mi IA no me contestó." }); }
    setEst("listo");
  };
  const v = m.v, texto = est === "listo" ? mensajePrecio(m) : "";
  return html`<div class="fz fz-pf"><input ref=${arch} type="file" accept="image/*" hidden onChange=${abre} />
    ${!m.foto ? html`<button type="button" class="fz-sube" onClick=${() => arch.current.click()}><${Icono} n="camera" t=${26} /><b>Elegir o tomar una foto</b><small>Sirve la que te mandó por WhatsApp</small></button>`
      : html`<div class=${clases("fz-pf-foto", est === "mira" && "mira")}><img src=${m.foto} alt="La foto del auto" />${est === "mira" && html`<span role="status">La estoy mirando…</span>`}</div>`}
    ${est === "listo" && html`<p class="fp-s">${m.falla ? m.falla + " Elige tú el tamaño y te doy el precio." : `Veo ${v.dentro && !v.tipo ? "el interior" : UN[m.v.tipo || "auto"]}${v.motivo ? `, con ${v.fuerte ? "suciedad fuerte" : "suciedad normal"} (${v.motivo})` : ""}. Corrígeme si no es así.`}</p>
      <${Pastillas} nombre="Tamaño" l=${TAM} v=${m.tam} pon=${t => pon({ tam: t })} />
      ${x && html`<${Pastillas} nombre="Suciedad" l=${[[false, "Suciedad normal"], [true, `Suciedad fuerte +${soles(N.precioCon(x, m.tam))}`]]} v=${!!m.fuerte} pon=${t => pon({ fuerte: t })} />`}
      <div class="fz-precios">${paquetes().map(s => html`<div class=${s.destacado ? "dest" : ""}><span>${corto(s.nombre)}</span><b>${soles(N.precioCon(s, m.tam) + (m.fuerte && x ? N.precioCon(x, m.tam) : 0))}</b></div>`)}</div>
      <div class="fp-acc"><a class="fp-b p" href=${"https://wa.me/?text=" + encodeURIComponent(texto)} target="_blank" rel="noopener"><${Icono} n="message-circle" t=${17} />Enviar por WhatsApp</a><button type="button" class="fp-b" onClick=${async () => { await copiar(texto); setDice("Mensaje copiado."); }}><${Icono} n="copy" t=${17} />Copiar</button><button type="button" class="fp-b" onClick=${() => arch.current.click()}>Otra foto</button></div>`}
    ${dice && html`<p class="fp-s" role="status">${dice}</p>`}<p class="fp-nota">El tamaño y la suciedad se confirman al ver el auto. La foto no se guarda.</p></div>`;
}

// ---------------------------------------------------------------- la historia del antes y después
// Instagram tapa arriba y abajo de la historia: lo que se lee va entre 250 y 1700 de 1920.
const W = 1080, H = 1920, CORTE = 768, PISO = 1452, ZONA = { a: [0, 0, W, CORTE], d: [0, CORTE, W, PISO - CORTE + 70] };
const lim = v => Math.max(0, Math.min(1, v));
let ADORNOS = null;
const adornos = () => ADORNOS || (ADORNOS = Promise.all([cargar("../assets/medios/espuma-sube.webp"), cargar("../assets/medios/espuma-baja.webp"), cargar("../assets/medios/gotas.webp"), cargar("../assets/logo-horizontal.svg"), document.fonts.load("800 40px Archivo"), document.fonts.load("600 40px Archivo")]).catch(e => { ADORNOS = null; throw e; }));
/** Dónde cae la foto dentro de su zona: la cubre toda y «foco» dice qué parte se ve */
function encuadre(i, z, f) { const k = Math.max(z[2] / i.width, z[3] / i.height), w = i.width * k, h = i.height * k; return { k, w, h, sx: w - z[2], sy: h - z[3], x: z[0] - (w - z[2]) * f.x, y: z[1] - (h - z[3]) * f.y }; }
function pintar(c, m, [sube, baja, gotas, logo]) {
  const x = c.getContext("2d"), M = 64; x.fillStyle = "#0A0A0A"; x.fillRect(0, 0, W, H);
  ["a", "d"].forEach(q => { const i = m[q], z = ZONA[q], e = encuadre(i, z, m.foco[q]); x.save(); x.beginPath(); x.rect(...z); x.clip(); x.drawImage(i, e.x, e.y, e.w, e.h); m.tapas.filter(t => t.f === q).forEach(t => placaAC(x, e.x + t.c[0] * e.k, e.y + t.c[1] * e.k, t.c[2] * e.k, t.c[3] * e.k)); x.restore(); });
  x.drawImage(sube, 0, CORTE - 132, W, 240); x.drawImage(baja, 0, CORTE - 108, W, 240);
  const pill = (t, y, fondo) => { letra(x, 800, 44); const w = x.measureText(t).width + 64; redondo(x, M, y, w, 84, 42); x.fillStyle = fondo; x.fill(); x.fillStyle = "#0A0A0A"; x.textAlign = "left"; x.textBaseline = "middle"; x.fillText(t, M + 32, y + 45); };
  pill("Antes", 262, "#fff"); pill("Después", PISO - 130, "#D0FF14");
  x.save(); redondo(x, 0, PISO, W, H - PISO + 80, 64); x.clip(); x.fillStyle = "#D0FF14"; x.fillRect(0, PISO, W, H - PISO); x.globalAlpha = .55; x.drawImage(gotas, 0, PISO, W, W); x.restore();
  x.fillStyle = "#0A0A0A"; x.textAlign = "left"; x.textBaseline = "alphabetic"; let t = 92; letra(x, 850, t); const an = x.measureText("Así llegó, así quedó.").width; if (an > W - 2 * M) { t *= (W - 2 * M) / an; letra(x, 850, t); } x.fillText("Así llegó, así quedó.", M, PISO + 128);
  if (m.pie) { letra(x, 640, 40, "normal"); let p = m.pie; while (p.length > 8 && x.measureText(p).width > W - 2 * M) p = p.slice(0, -2).trim() + "…"; x.fillText(p, M, PISO + 190); }
  const lw = 330, lh = lw * logo.height / logo.width; x.drawImage(logo, M, PISO + 232, lw, lh); letra(x, 700, 38, "normal"); x.textAlign = "right"; x.textBaseline = "middle"; x.fillText("Vamos a tu casa", W - M, PISO + 232 + lh / 2 + 2);
}
export const conFotos = () => D.lista("ordenes").filter(o => (o.fotosAntes || []).length && (o.fotosDespues || []).length && !o.fotosBorradas && o.fotosRedes !== "no").sort((a, c) => String(c.fecha).localeCompare(String(a.fecha)));
const autoDe = o => String(o._vehiculo || "").replace(/\s*\(.*\)$/, "").trim();
/** Mañana o ahora: la historia sale a las 7 p. m., cuando más gente mira. Si ya son más de las 6:30, va para mañana. */
function cuandoSale() { const a = new Date(), min = a.getHours() * 60 + a.getMinutes(); return min < 18 * 60 + 30 ? hoy() : sumarDias(hoy(), 1); }
const pieDeFoto = auto => `Así llegó, así quedó ✨${auto ? `\n${auto}` : ""}\n\nLo lavamos en su casa: llevamos agua, energía y productos. Tú no te mueves.\n\n📲 Reserva en el enlace de nuestro perfil\n\n#Arequipa #LavadoDeAutos #Detailing #AntesYDespues`;

/** El lienzo: se arrastra cada foto para acomodarla y la placa se tapa arrastrando encima */
export function Historia({ o, guardar, alOtra }) {
  const cv = useRef(), mem = useRef(null), [est, setEst] = useState("carga"), [modo, setModo] = useState("mover"), [dice, setDice] = useState(""), [, rep] = useState(0), post = o.historiaId ? D.uno("contenido", o.historiaId) : null;
  const dibuja = () => { if (cv.current && mem.current && mem.current.ad) pintar(cv.current, mem.current, mem.current.ad); };
  useEffect(() => {
    let vivo = true; setEst("carga"); setDice(""); const a = o.fotosAntes[0], d = o.fotosDespues[0];
    Promise.all([D.fotosComoDatos([a, d]).then(f => Promise.all([cargar(f[a]), cargar(f[d])])), adornos()]).then(([[ia, id], ad]) => { if (!vivo) return; mem.current = { a: ia, d: id, ad, foco: { a: { x: .5, y: .5 }, d: { x: .5, y: .5 } }, tapas: [], pie: [autoDe(o), N.nombresItems(o.items || [])].filter(Boolean).join(" · ") }; setEst("listo"); }).catch(() => vivo && setEst("falla"));
    return () => { vivo = false; };
  }, [o.id]);
  useEffect(dibuja);
  const punto = e => { const b = cv.current.getBoundingClientRect(), k = W / b.width; return [(e.clientX - b.left) * k, (e.clientY - b.top) * k]; };
  const baja = e => {
    const m = mem.current, [x0, y0] = punto(e), q = y0 < CORTE ? "a" : y0 < PISO ? "d" : ""; if (!m || !q) return; e.preventDefault(); const c = cv.current, en = encuadre(m[q], ZONA[q], m.foco[q]), f0 = Object.assign({}, m.foco[q]); try { c.setPointerCapture(e.pointerId); } catch (z) { }
    let raf = 0, t = null; const pide = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; dibuja(); }); };
    if (modo === "tapar") { t = { f: q, c: [(x0 - en.x) / en.k, (y0 - en.y) / en.k, 0, 0] }; m.tapas.push(t); }
    const mueve = ev => { const [a, b] = punto(ev); if (t) t.c = [(Math.min(x0, a) - en.x) / en.k, (Math.min(y0, b) - en.y) / en.k, Math.abs(a - x0) / en.k, Math.abs(b - y0) / en.k]; else m.foco[q] = { x: en.sx > 1 ? lim(f0.x - (a - x0) / en.sx) : f0.x, y: en.sy > 1 ? lim(f0.y - (b - y0) / en.sy) : f0.y }; pide(); };
    const fin = () => { ["pointermove", "pointerup", "pointercancel"].forEach((n, i) => c.removeEventListener(n, i ? fin : mueve)); if (t && (t.c[2] * en.k < 40 || t.c[3] * en.k < 14)) { const w = 230 / en.k, h = w / 3; t.c = [(x0 - en.x) / en.k - w / 2, (y0 - en.y) / en.k - h / 2, w, h]; } rep(n => n + 1); };
    c.addEventListener("pointermove", mueve); c.addEventListener("pointerup", fin); c.addEventListener("pointercancel", fin); pide();
  };
  const programar = async () => {
    setEst("guarda");
    try {
      const auto = autoDe(o), fecha = cuandoSale(), ref = await D.agregarFoto(cv.current.toDataURL("image/jpeg", .9), "marketing", "historia " + (o.numero || ""));
      const c = D.guardar("contenido", { fecha, hora: "19:00", titulo: "Antes y después" + (auto ? ": " + auto : ""), formato: "historia", pilar: "antesdespues", estado: "listo", imagenId: ref, redes: ["instagram", "facebook"], caption: pieDeFoto(auto), recordar: true, ordenId: o.id });
      guardar({ historiaId: c.id }); aviso(`Lista. Te llega ${relativa(fecha)} a las 7 p. m. por Telegram.`, { icono: "circle-check" });
    } catch (e) { setDice("No pude guardarla. Revisa tu internet e inténtalo otra vez."); } setEst("listo");
  };
  if (est === "falla") return html`<p class="fp-s">No pude traer las fotos. Revisa tu internet y vuelve a entrar.</p>`;
  return html`<div class="hist">
    <div class="fz-modos" role="group" aria-label="Qué hace tu dedo"><button type="button" class=${clases("fp-chip", modo === "mover" && "usado")} aria-pressed=${modo === "mover"} onClick=${() => setModo("mover")}>Acomodar las fotos</button><button type="button" class=${clases("fp-chip", modo === "tapar" && "usado")} aria-pressed=${modo === "tapar"} onClick=${() => setModo("tapar")}>Tapar la placa</button>${mem.current && mem.current.tapas.length > 0 && html`<button type="button" class="fp-chip" onClick=${() => { mem.current.tapas.pop(); rep(n => n + 1); }}>Deshacer</button>`}</div>
    <canvas ref=${cv} width=${W} height=${H} class=${est === "carga" ? "cg-sk" : ""} onPointerDown=${baja} role="img" aria-label=${"Historia de antes y después" + (autoDe(o) ? " de " + autoDe(o) : "")}></canvas>
    <p class="fp-s">${modo === "mover" ? "Arrastra cada foto hasta que se vea lo mejor." : "Arrastra encima de la placa, de una esquina a la otra."}</p>
    ${post ? html`<p class="fp-s hist-ok"><${Icono} n="circle-check" t=${18} />${post.recordado ? "Ya te la mandé por Telegram." : `Te llega ${relativa(post.fecha)} a las ${post.hora === "19:00" ? "7 p. m." : post.hora} por Telegram, con el texto.`}</p>` : null}
    <div class="fp-acc">${!post && html`<button type="button" class="fp-b p" disabled=${est !== "listo"} onClick=${programar}><${Icono} n="send" t=${17} />${est === "guarda" ? "Guardando…" : `Mándamela ${relativa(cuandoSale())} a las 7 p. m.`}</button>`}
      <button type="button" class=${clases("fp-b", post && "p")} disabled=${est !== "listo"} onClick=${async () => { await copiar(pieDeFoto(autoDe(o))); const d = await entregar(cv.current, "autocare-historia.jpg"); setDice(d && d + " El texto ya está copiado."); }}><${Icono} n="share" t=${17} />Compartir ahora</button>${alOtra && html`<button type="button" class="fp-b" onClick=${alOtra}>Otro auto</button>`}</div>
    ${dice && html`<p class="fp-s" role="status">${dice}</p>`}</div>`;
}
/** Dentro de FRIDAY: primero se elige el auto */
export function HistoriaFriday({ r }) {
  D.useDatos(); const m = r.mem, [, rep] = useState(0), l = conFotos().slice(0, 6), o = m.id && D.uno("ordenes", m.id);
  if (!l.length) return html`<p class="fp-s">Todavía no hay una orden con foto de antes y de después. Cuando entregues un auto con sus fotos, la historia se arma sola.</p>`;
  if (!o) return html`<div class="fz">${l.map(x => html`<button type="button" class="fz-clase" onClick=${() => { m.id = x.id; rep(n => n + 1); }}><${Icono} n="camera" t=${20} /><span><b>${autoDe(x) || x._cliente || "Orden"}</b><small>${fechaCorta(x.fecha)}${x.fotosRedes === "si" ? " · con permiso" : " · falta su permiso"}</small></span><${Icono} n="chevron-right" t=${16} /></button>`)}</div>`;
  return html`<div class="fz"><${Permiso} o=${o} /><${Historia} o=${o} guardar=${p => D.cambiar("ordenes", o.id, p)} alOtra=${l.length > 1 ? () => { m.id = ""; rep(n => n + 1); } : null} /></div>`;
}
/** Sin permiso del cliente no se publica (Ley 29733). Se pregunta una vez por auto y queda la fecha. */
export function Permiso({ o }) {
  if (o.fotosRedes === "si") return null; const cli = D.uno("clientes", o.clienteId), si = v => D.cambiar("ordenes", o.id, { fotosRedes: v, fotosRedesEn: Date.now() });
  return html`<div class="hist-perm"><b>¿Te dejó mostrar su auto?</b><p>Sin placa, sin personas y sin mostrar su casa.</p><div class="fp-acc"><button type="button" class="fp-b p" onClick=${() => si("si")}>Sí, me dio permiso</button>${cli && cli.tel && html`<a class="fp-b" href=${"https://wa.me/51" + String(cli.tel).replace(/\D/g, "").slice(-9) + "?text=" + encodeURIComponent(N.mensaje("fotos-redes", N.varsOrden(o)))} target="_blank" rel="noopener">Preguntarle por WhatsApp</a>`}<button type="button" class="fp-b" onClick=${() => si("no")}>No</button></div></div>`;
}
/** En la orden entregada: la pregunta del permiso y, con el sí, la historia ya armada */
export default function HistoriaOrden({ o }) {
  if (o.fotosRedes === "no") return html`<p class="nota">Prefirió que no mostremos su auto. No se usa en redes. <button type="button" class="enlace-btn" onClick=${() => D.cambiar("ordenes", o.id, { fotosRedes: "" })}>Cambiar</button></p>`;
  return html`<div class="panel hist-panel">${o.fotosRedes === "si" ? html`<${Historia} o=${o} guardar=${p => D.cambiar("ordenes", o.id, p)} />` : html`<${Permiso} o=${o} />`}</div>`;
}
