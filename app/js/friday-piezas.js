// AUTOCARE · FRIDAY: las piezas que se tocan dentro de la conversación. Llegan solo cuando alguien las pide.
//   Mezclador · Practica · Clases · Tapar (placas y caras) · Cupos (la historia con las horas libres) · Semanas
// Las fotos nunca salen del equipo: se dibujan aquí mismo y se guardan sin su ubicación.
import { html, useState, useEffect, useRef } from "../vendor/preact-htm.js";
import * as N from "./negocio.js";
import { Icono, celebrar } from "./ui.js";
import { decir, jefe } from "./friday-base.js";
import { cuentaMezcla } from "./friday-taller.js";
import { CLASES, hechas, empezarClase } from "./friday-clases.js";
import { hoy, sumarDias, diaSemana, DIAS_CORTOS, copiar, clases, plural, soles } from "./util.js";

const Pastillas = ({ l, v, pon, nombre }) => html`<div class="fz-past" role="group" aria-label=${nombre}>${l.map(([x, n]) => html`<button type="button" class=${clases("fp-chip", v === x && "usado")} aria-pressed=${v === x} onClick=${() => pon(x)}>${n}</button>`)}</div>`;
const lts = ml => (ml >= 1000 ? `${String(Math.round(ml / 10) / 100).replace(".", ",")} L` : `${ml} ml`);

// ---------------------------------------------------------------- el mezclador: una botella que se llena con las dos partes
export function Mezclador({ r }) {
  const m = r.mem, [k, setK] = useState(m.r), [v, setV] = useState(m.v), x = cuentaMezcla(k, v), alto = Math.max(4, Math.min(60, x.producto / v * 100));
  const fr = [[4, "1 a 4"], [10, "1 a 10"], [20, "1 a 20"], [100, "1 a 100"]], fv = [[500, "500 ml"], [1000, "1 litro"], [5000, "5 litros"], [10000, "Balde de 10"]];
  if (!fr.some(y => y[0] === k)) fr.unshift([k, `1 a ${String(k).replace(".", ",")}`]); if (!fv.some(y => y[0] === v)) fv.unshift([v, lts(v)]);
  const cambia = f => y => { f(y); m.r = f === setK ? y : k; m.v = f === setV ? y : v; };
  return html`<div class="fz fz-mez">
    <${Pastillas} nombre="Dilución" l=${fr} v=${k} pon=${cambia(setK)} /><${Pastillas} nombre="Tamaño del envase" l=${fv} v=${v} pon=${cambia(setV)} />
    <div class="fz-mez-r"><span class="fz-bot" aria-hidden="true"><i class="ag"></i><i class="pr" style=${{ height: alto + "%" }}></i></span>
      <ol><li><b>${lts(x.agua)}</b> de agua</li><li class="p"><b>${lts(x.producto)}</b> de producto</li></ol></div>
    <p class="fp-s">El agua va primero: hace menos espuma y no salpica.</p></div>`;
}

// ---------------------------------------------------------------- práctica: un cliente difícil escribe y tú eliges
// Las respuestas buenas usan solo lo que la página ya promete. Nunca se baja el precio: eso lo deciden los dos socios.
const CASOS = [
  { d: "Hola, ¿cuánto cuesta?", o: [["Hola, gracias por escribir. ¿Qué auto tienes y qué quieres que quede mejor: por fuera, por dentro o los dos?", 1, "Preguntas primero: así recomiendas el paquete correcto y el precio tiene sentido."], ["Desde {min}.", 0, "Das un número sin saber qué auto es ni qué necesita."], ["Está todo en la web, revísala.", 0, "Lo mandas a buscar solo. Muchos ya no vuelven."]] },
  { d: "Está caro. En mi esquina me cobran S/ 20.", o: [["Te entiendo. La diferencia es que vamos a tu casa, no haces cola y lavamos a mano, panel por panel. Si quieres probar, empieza con el Express.", 1, "Le das la razón, explicas la diferencia y ofreces la opción más chica. El precio no se toca."], ["Ya, te lo dejo en S/ 20.", 0, "Si bajas al primer reclamo, el próximo también pedirá."], ["Entonces anda a tu esquina.", 0, "Cierras la puerta. Mañana podría querer algo mejor."]] },
  { d: "¿Me haces un descuento?", o: [["Ese ya es el precio final. Lo que sí tienes es tu tarjeta: cada lavado suma un sello y al llenarla te llevas uno gratis.", 1, "Ofreces algo que ya existe, sin tocar el precio."], ["Ya, S/ 10 menos.", 0, "Los precios los cambian los dos juntos, no en un chat."], ["No hacemos descuentos.", 0, "Es verdad, pero lo dejas sin nada. Cuéntale de la tarjeta."]] },
  { d: "¡Me rayaste el auto!", o: [["Lamento el mal rato, vamos a verlo juntos. Cuando lo recibimos tomamos fotos: te las mando ahora y lo revisamos.", 1, "Escuchas, muestras las fotos y das el siguiente paso. Por eso las fotos del inicio no se saltan."], ["Eso ya estaba.", 0, "Quizá sea cierto, pero suena a pelea. Primero las fotos."], ["Te devuelvo la plata.", 0, "Ofreces plata antes de saber qué pasó."]] },
  { d: "Ya van 20 minutos y no llegas.", o: [["Tienes razón, disculpa. Llego en 10 minutos. ¿Empezamos apenas llegue o prefieres otra hora?", 1, "Te haces cargo, das un dato real y lo dejas elegir."], ["Ya estoy llegando.", 0, "Si no es verdad, se va a notar. Mejor un tiempo exacto."], ["Es que hay tráfico.", 0, "Una excusa no le dice a qué hora llegas."]] },
  { d: "Déjame pensarlo.", o: [["Claro. ¿Qué te hace dudar: el precio, la hora o qué incluye? Así te ayudo. Si prefieres, te escribo mañana.", 1, "Descubres la duda de verdad y dejas la puerta abierta."], ["Ok.", 0, "Amable, pero ahí termina la conversación."], ["Decide ya, se acaban los cupos.", 0, "Apurarlo con algo que no es cierto le quita la confianza."]] },
  { d: "No tengo caño ni enchufe cerca.", o: [["No te preocupes: llevamos agua, energía y productos. Solo necesitamos espacio alrededor del auto.", 1, "Resuelves su duda con lo que ya ofreces."], ["Entonces no se puede.", 0, "Sí se puede: el agua y la energía las llevas tú."], ["¿Un vecino que te preste?", 0, "Le das trabajo a él. La gracia es que no haga nada."]] },
  { d: "Me salió algo, quiero cancelar.", o: [["Sin problema, gracias por avisar. ¿Te separo otra hora esta semana o te escribo el lunes?", 1, "Cancelar no cuesta, y ofreces la siguiente cita ahí mismo."], ["Ok, cancelado.", 0, "Bien, pero dejaste ir la próxima cita."], ["Ya estaba en camino…", 0, "Lo haces sentir culpable. La página dice que cancelar no tiene costo."]] },
  { d: "El asiento quedó con una mancha.", o: [["Gracias por decirme. ¿Me mandas una foto? Si algo no quedó bien, volvemos y lo repasamos sin costo.", 1, "Es lo que promete la página: volver sin costo."], ["Esa mancha no sale.", 0, "Tal vez, pero primero mírala. Y eso se dice antes de empezar."], ["Es que no pagaste el Impecable.", 0, "Suena a reproche. Primero ayuda, después ofrece."]] },
  { d: "¿Y si no me gusta cómo queda?", o: [["Revisamos el auto contigo antes de empezar y pagas al terminar, cuando ya lo viste. Si algo no queda bien, lo repasamos sin costo.", 1, "Le quitas el miedo con hechos: ve el resultado antes de pagar."], ["Siempre les gusta a todos.", 0, "Es una frase, no una garantía."], ["No hacemos devoluciones.", 0, "Contestas algo que no preguntó y lo asustas."]] }
];
const desde = () => { const l = N.serviciosActivos().filter(s => s.paquete).map(s => N.precioBase(s)).filter(Boolean); return l.length ? soles(Math.min(...l)) : "S/ 35"; };
const mezclaL = l => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export function Practica({ r }) {
  const m = r.mem, [, rep] = useState(0), pinta = () => rep(n => n + 1), caja = useRef();
  if (!m.l) Object.assign(m, { l: mezclaL(CASOS).slice(0, 5).map(c => ({ d: c.d, o: mezclaL(c.o) })), i: 0, bien: 0, e: null });
  const c = m.l[m.i], fin = m.i >= m.l.length;
  if (fin) return html`<div class="fz fz-pra" ref=${caja}><p class="fz-nota"><b>${m.bien} de ${m.l.length}</b></p><p class="fp-t">${m.bien === m.l.length ? "¡Perfecto! Ya puedes contestar el WhatsApp." : m.bien >= 3 ? "Bien. Con otra ronda lo dominas." : "Para eso es practicar. Otra ronda y sale."}</p><button type="button" class="fp-b p" onClick=${() => { m.l = null; pinta(); }}><${Icono} n="rotate-ccw" t=${17} />Otra ronda</button></div>`;
  const elige = x => { if (m.e) return; m.e = x; if (x[1]) { m.bien++; celebrar(caja.current, .5); } pinta(); };
  return html`<div class="fz fz-pra" ref=${caja}><div class="fz-puntos" role="img" aria-label=${`Cliente ${m.i + 1} de ${m.l.length}`}>${m.l.map((_, i) => html`<i class=${i < m.i ? "ya" : i === m.i ? "aqui" : ""}></i>`)}</div>
    <p class="fz-cli"><small>Cliente</small>${c.d}</p>
    <div class="fz-ops">${c.o.map(x => html`<button type="button" key=${c.d + x[0]} class=${clases("fz-op", m.e && x[1] && "bien", m.e === x && !x[1] && "mal", m.e && m.e !== x && !x[1] && "fuera")} disabled=${!!m.e && m.e !== x && !x[1]} onClick=${() => elige(x)}>${x[0].replace("{min}", desde())}</button>`)}</div>
    ${m.e && html`<div class="fz-porque" role="status"><p><b>${m.e[1] ? "¡Esa es!" : "Mejor la otra."}</b> ${m.e[2]}</p>${!m.e[1] && html`<p class="fp-s">${c.o.find(x => x[1])[2]}</p>`}<button type="button" class="fp-b p" onClick=${() => { m.i++; m.e = null; pinta(); }}>${m.i + 1 < m.l.length ? "Siguiente cliente" : "Ver cómo me fue"}</button></div>`}</div>`;
}

// ---------------------------------------------------------------- las clases
export function Clases() {
  const h = hechas(), sig = CLASES.find(c => !h.includes(c.k));
  return html`<div class="fz fz-cla"><div class="fz-avance"><i style=${{ width: h.length / CLASES.length * 100 + "%" }}></i></div><p class="fp-s">${h.length ? `${h.length} de ${CLASES.length} listas` : `${CLASES.length} clases. Empieza por la primera.`}</p>
    ${CLASES.map(c => { const ya = h.includes(c.k); return html`<button type="button" class=${clases("fz-clase", ya && "ya", sig === c && "sig")} onClick=${() => { decir("cerrar"); setTimeout(() => empezarClase(c.k), 260); }}><${Icono} n=${ya ? "circle-check" : c.i} t=${20} /><span><b>${c.n}</b><small>${ya ? "Lista. Toca para repetirla" : c.d}</small></span><${Icono} n="play" t=${16} /></button>`; })}</div>`;
}

// ---------------------------------------------------------------- compartir una imagen hecha aquí
async function entregar(cv, nombre) {
  const bl = await new Promise(ok => cv.toBlob(ok, "image/jpeg", .93)), file = new File([bl], nombre, { type: "image/jpeg" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return "Lista."; } catch (e) { if (e && e.name === "AbortError") return ""; } }
  const a = document.createElement("a"); a.href = URL.createObjectURL(bl); a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); return "Guardada en tus descargas.";
}
const cargar = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const letra = (x, peso, tam, ancho = "expanded") => { x.font = `${peso} ${tam}px Archivo, sans-serif`; try { x.fontStretch = ancho; } catch (e) { } };
const redondo = (x, a, b, w, h, r) => { x.beginPath(); if (x.roundRect) x.roundRect(a, b, w, h, r); else x.rect(a, b, w, h); };

// ---------------------------------------------------------------- tapar placas y caras
export function Tapar({ r }) {
  const m = r.mem, cv = useRef(), arch = useRef(), [modo, setModo] = useState("placa"), [, rep] = useState(0), [dice, setDice] = useState(""), pinta = () => rep(n => n + 1);
  const dibuja = () => {
    const c = cv.current; if (!c || !m.base) return; const x = c.getContext("2d"), W = c.width, H = c.height; x.drawImage(m.base, 0, 0);
    m.marcas.forEach(k => {
      if (k.t === "placa") { const [a, b, w, h] = k.c; x.save(); redondo(x, a, b, w, h, h * .16); x.fillStyle = "#0A0A0A"; x.fill(); x.lineWidth = Math.max(2, h * .05); x.strokeStyle = "#D0FF14"; redondo(x, a + x.lineWidth, b + x.lineWidth, w - 2 * x.lineWidth, h - 2 * x.lineWidth, h * .12); x.stroke();
        let t = h * .5; letra(x, 800, t); const an = x.measureText("AUTOCARE").width; if (an > w * .84) t *= w * .84 / an; letra(x, 800, t); x.fillStyle = "#D0FF14"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("AUTOCARE", a + w / 2, b + h * .53); x.restore(); return; }
      // borrar con el dedo: cuadros grandes, que no se pueden «des-borrar»
      const q = m.cuadros || (m.cuadros = (() => { const d = document.createElement("canvas"), n = Math.max(14, Math.round(Math.max(W, H) / 46)); d.width = Math.ceil(W / n); d.height = Math.ceil(H / n); d.getContext("2d").drawImage(m.base, 0, 0, d.width, d.height); return d; })());
      x.save(); x.beginPath(); k.p.forEach(([a, b]) => { x.moveTo(a + k.r, b); x.arc(a, b, k.r, 0, Math.PI * 2); }); x.clip(); x.imageSmoothingEnabled = false; x.drawImage(q, 0, 0, W, H); x.restore();
    });
  };
  useEffect(() => { document.fonts && document.fonts.load("800 40px Archivo").then(dibuja, () => { }); dibuja(); });
  const abre = async e => {
    const f = e.target.files && e.target.files[0]; if (!f) return; setDice("");
    try { const u = URL.createObjectURL(f), i = await cargar(u), k = Math.min(1, 2160 / Math.max(i.naturalWidth, i.naturalHeight)), b = document.createElement("canvas"); b.width = Math.round(i.naturalWidth * k); b.height = Math.round(i.naturalHeight * k); b.getContext("2d").drawImage(i, 0, 0, b.width, b.height); URL.revokeObjectURL(u); Object.assign(m, { base: b, marcas: [], cuadros: null }); pinta(); }
    catch (x) { setDice("No pude abrir esa foto. Prueba con otra."); }
    e.target.value = "";
  };
  const punto = e => { const b = cv.current.getBoundingClientRect(), k = cv.current.width / b.width; return [(e.clientX - b.left) * k, (e.clientY - b.top) * k]; };
  const baja = e => {
    e.preventDefault(); const c = cv.current, [x0, y0] = punto(e), W = c.width, H = c.height; try { c.setPointerCapture(e.pointerId); } catch (x) { } let k;
    if (modo === "placa") { k = { t: "placa", c: [x0, y0, 0, 0] }; } else k = { t: "borra", r: Math.max(W, H) * .032, p: [[x0, y0]] };
    m.marcas.push(k); let raf = 0; const pide = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; dibuja(); }); };
    const mueve = ev => { const [a, b] = punto(ev); if (k.t === "placa") k.c = [Math.min(x0, a), Math.min(y0, b), Math.abs(a - x0), Math.abs(b - y0)]; else { const [u, w] = k.p[k.p.length - 1], d = Math.hypot(a - u, b - w), n = Math.max(1, Math.ceil(d / (k.r * .5))); for (let i = 1; i <= n; i++) k.p.push([u + (a - u) * i / n, w + (b - w) * i / n]); } pide(); };
    const sube = () => { c.removeEventListener("pointermove", mueve); c.removeEventListener("pointerup", sube); c.removeEventListener("pointercancel", sube); if (k.t === "placa" && (k.c[2] < W * .04 || k.c[3] < W * .012)) { const w = W * .2, h = w / 3; k.c = [x0 - w / 2, y0 - h / 2, w, h]; } pinta(); };
    c.addEventListener("pointermove", mueve); c.addEventListener("pointerup", sube); c.addEventListener("pointercancel", sube); pide();
  };
  return html`<div class="fz fz-tap"><input ref=${arch} type="file" accept="image/*" hidden onChange=${abre} />
    ${!m.base ? html`<button type="button" class="fz-sube" onClick=${() => arch.current.click()}><${Icono} n="image-plus" t=${26} /><b>Elegir una foto</b><small>No se sube a ningún lado</small></button>`
      : html`<div class="fz-modos" role="group" aria-label="Cómo tapar"><button type="button" class=${clases("fp-chip", modo === "placa" && "usado")} aria-pressed=${modo === "placa"} onClick=${() => setModo("placa")}>Placa AUTOCARE</button><button type="button" class=${clases("fp-chip", modo === "borra" && "usado")} aria-pressed=${modo === "borra"} onClick=${() => setModo("borra")}>Borrar con el dedo</button></div>
        <canvas ref=${cv} width=${m.base.width} height=${m.base.height} onPointerDown=${baja} aria-label="Tu foto. Arrastra encima de lo que quieres tapar"></canvas>
        <p class="fp-s">${modo === "placa" ? "Arrastra de una esquina a la otra de la placa. También sirve un toque." : "Pasa el dedo por la cara o la placa."}</p>
        <div class="fp-acc"><button type="button" class="fp-b p" disabled=${!m.marcas.length} onClick=${async () => setDice(await entregar(cv.current, "autocare-foto.jpg"))}><${Icono} n="share" t=${17} />Guardar o compartir</button><button type="button" class="fp-b" disabled=${!m.marcas.length} onClick=${() => { m.marcas.pop(); pinta(); }}><${Icono} n="rotate-ccw" t=${17} />Deshacer</button><button type="button" class="fp-b" onClick=${() => arch.current.click()}>Otra foto</button></div>`}
    ${dice && html`<p class="fp-s" role="status">${dice}</p>`}<p class="fp-nota">Al guardarla también se le quita la ubicación.</p></div>`;
}

// ---------------------------------------------------------------- la historia con las horas libres (sale de tu agenda)
const repartir = (l, n) => (l.length <= n ? l : Array.from({ length: n }, (_, i) => l[Math.round(i * (l.length - 1) / (n - 1))]));
export function horasLibresSemana(dias = 7, cuantos = 5) {
  const out = []; for (let i = 0; i <= dias && out.length < cuantos; i++) { const d = sumarDias(hoy(), i), l = N.slotsDia(d, 60, { estricto: true }); if (l.length) out.push({ d, n: i === 0 ? "Hoy" : i === 1 ? "Mañana" : DIAS_CORTOS[diaSemana(d)].replace(/^./, x => x.toUpperCase()) + " " + Number(d.slice(8)), h: repartir(l, 3) }); }
  return out;
}
async function pintarCupos(c, l, fondo) {
  const W = 1080, H = 1920, x = c.getContext("2d"), lima = fondo === "lima", M = 84; c.width = W; c.height = H; const [logo] = await Promise.all([cargar(lima ? "../assets/logo-horizontal.svg" : "../assets/logo-horizontal-claro.svg"), document.fonts.load("800 40px Archivo"), document.fonts.load("600 40px Archivo")]);
  x.fillStyle = lima ? "#D0FF14" : "#07080A"; x.fillRect(0, 0, W, H);
  if (!lima) { try { const f = await cargar("../assets/medios/noche-v.webp"), k = Math.max(W / f.width, 1000 / f.height); x.drawImage(f, (W - f.width * k) / 2, H - f.height * k * .86, f.width * k, f.height * k); const g = x.createLinearGradient(0, H - 1250, 0, H); g.addColorStop(0, "#07080A"); g.addColorStop(.35, "rgba(7,8,10,.82)"); g.addColorStop(.7, "rgba(7,8,10,.35)"); g.addColorStop(1, "rgba(7,8,10,.88)"); x.fillStyle = g; x.fillRect(0, H - 1250, W, 1250); x.fillStyle = "#07080A"; x.fillRect(0, 0, W, H - 1249); } catch (e) { } }
  const tinta = lima ? "#0A0A0A" : "#fff"; x.drawImage(logo, M, 236, 330, 330 * logo.height / logo.width);
  x.textBaseline = "alphabetic"; x.textAlign = "left"; x.fillStyle = tinta; letra(x, 850, 148); x.fillText("Horas", M, 520); x.fillText("libres", M, 652);
  const alto = Math.min(156, 800 / Math.max(1, l.length)), y0 = 736;
  l.forEach((d, i) => { const y = y0 + i * alto, h = alto - 18; redondo(x, M, y, W - 2 * M, h, 34); x.fillStyle = lima ? "#0A0A0A" : "rgba(8,9,10,.74)"; x.fill(); if (!lima) { x.lineWidth = 2; x.strokeStyle = "rgba(255,255,255,.22)"; x.stroke(); } x.fillStyle = "#fff"; letra(x, 800, 50); x.textBaseline = "middle"; x.fillText(d.n, M + 40, y + h / 2 + 3);
    let px = W - M - 30; d.h.slice().reverse().forEach(t => { letra(x, 800, 42, "semi-expanded"); const w = x.measureText(t).width + 44; px -= w; redondo(x, px, y + h / 2 - 38, w, 76, 38); x.fillStyle = "#D0FF14"; x.fill(); x.fillStyle = "#0A0A0A"; x.fillText(t, px + 22, y + h / 2 + 3); px -= 14; }); });
  x.textBaseline = "alphabetic"; x.fillStyle = tinta; letra(x, 700, 46, "normal"); x.fillText("Vamos a tu casa, con agua y energía.", M, H - 296); letra(x, 800, 46, "semi-expanded"); x.fillText("Separa la tuya: link en la bio", M, H - 230);
}
export function Cupos({ r }) {
  const m = r.mem, cv = useRef(), [fondo, setFondo] = useState(m.fondo || "lima"), [dice, setDice] = useState(""), l = m.l || (m.l = horasLibresSemana());
  useEffect(() => { m.fondo = fondo; if (cv.current && l.length) pintarCupos(cv.current, l, fondo).catch(() => setDice("No pude dibujarla. Revisa tu internet e inténtalo otra vez.")); }, [fondo]);
  if (!l.length) return html`<p class="fp-s">En los próximos 7 días no queda ninguna hora libre 🙌</p>`;
  const texto = `Horas libres de la semana 🚗✨\n\n${l.map(d => `${d.n}: ${d.h.join(" · ")}`).join("\n")}\n\nVamos a tu casa u oficina con agua y energía. Separa tu hora en ${N.webBase().replace(/^https?:\/\//, "")}`;
  return html`<div class="fz fz-cup"><div class="fz-modos" role="group" aria-label="Fondo">${[["lima", "Lima"], ["noche", "De noche"]].map(([k, n]) => html`<button type="button" class=${clases("fp-chip", fondo === k && "usado")} aria-pressed=${fondo === k} onClick=${() => setFondo(k)}>${n}</button>`)}</div>
    <canvas ref=${cv} width="1080" height="1920" role="img" aria-label=${"Historia: " + l.map(d => d.n + " " + d.h.join(", ")).join("; ")}></canvas>
    <div class="fp-acc"><button type="button" class="fp-b p" onClick=${async () => { await copiar(texto); const d = await entregar(cv.current, "autocare-horas-libres.jpg"); setDice(d && d + " El texto ya está copiado: pégalo en tu publicación."); }}><${Icono} n="share" t=${17} />Compartir</button><button type="button" class="fp-b" onClick=${async () => { await copiar(texto); setDice("Texto copiado."); }}><${Icono} n="copy" t=${17} />Solo el texto</button></div>
    ${dice && html`<p class="fp-s" role="status">${dice}</p>`}<p class="fp-nota">Sale de tu agenda de este momento: ${plural(l.length, "día")} con espacio.</p></div>`;
}

// ---------------------------------------------------------------- las últimas semanas, en barras
export function Semanas({ r }) {
  const l = r.mem.l, max = Math.max(1, ...l.map(x => x.v));
  return html`<div class="fz fz-sem" role="img" aria-label=${"Servicios por semana: " + l.map(x => `${x.n}, ${x.v}`).join("; ")}>${l.map((x, i) => html`<div class=${i === l.length - 1 ? "hoy" : ""}><b>${x.v}</b><i style=${{ height: Math.max(3, x.v / max * 72) + "px" }}></i><small>${x.n}</small></div>`)}</div>`;
}
export { jefe };
