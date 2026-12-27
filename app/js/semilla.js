// AUTOCARE · catálogo de arranque: los mismos paquetes, adicionales y planes que muestra la web. Sirve para empezar desde cero o para
// recuperar uno que se borró; nunca cambia los que ya tienes. Los costos, proveedores y equipos no van aquí: este archivo lo puede leer
// cualquiera, y esos datos viven solo en tu hoja de Google.
import * as D from "./datos.js";
import { hoy } from "./util.js";

const SERVICIOS = [
  { id: "99f8dfaf74a5", nombre: "Express", categoria: "lavado", precio: 39, minutos: 45, paquete: true, orden: 1, volver: 15, porTamano: true, descripcion: "Solo por fuera: lavado a mano, aros, vidrios y llantas con protector UV.",
    incluye: "Solo por fuera: el interior no está incluido\nLavado a mano con shampoo con cera carnauba\nAros y llantas lavados con cepillo\nVidrios por fuera\nLlantas y plásticos exteriores con protector UV\nSecado con microfibra",
    pasos: ["Revisión de llegada con fotos", "Prelavado con espuma", "Lavado a mano", "Aros y llantas", "Secado con microfibra", "Protector UV en llantas y plásticos", "Fotos de después"] },
  { id: "4459bc99e0a6", nombre: "Completo", categoria: "lavado", precio: 55, minutos: 120, paquete: true, orden: 2, volver: 15, porTamano: true, descripcion: "Por fuera y por dentro: todo el Express más el interior aspirado y limpio.",
    incluye: "Todo el Express: lavado a mano por fuera, aros, vidrios y protector UV\nAspirado de asientos, alfombras y maletera\nTablero, consola y puertas limpios con APC (limpiador multiuso)\nTablero y puertas con protector UV\nVidrios por dentro",
    pasos: ["Revisión de llegada con fotos", "Todo el Express", "Aspirado de asientos, alfombras y maletera", "Tablero, consola y puertas", "Vidrios por dentro", "Fotos de después"] },
  { id: "61beb3f1d0a3", nombre: "Impecable", categoria: "interior", precio: 70, minutos: 210, paquete: true, destacado: true, orden: 3, volver: 21, porTamano: true, descripcion: "Todo el Completo a detalle, con cera a mano, aros descontaminados y aroma.",
    incluye: "Todo el Completo: por fuera y por dentro\nCera carnauba a mano en toda la pintura: brillo profundo\nAros descontaminados: sale el polvo de freno pegado que el lavado no quita\nDetalle fino: rieles de asiento, pedales, jaladores y tapasol\nCinturones, rejillas de aire, portavasos y marcos de puertas\nAlfombras y maletera lavadas con APC, no solo aspiradas\nAromatizante de perfumería fina",
    pasos: ["Revisión de llegada con fotos", "Todo el Completo", "Aros descontaminados", "Cera carnauba a mano", "Detalle fino del interior", "Alfombras y maletera con APC", "Aroma", "Control de calidad y fotos"] },
  { id: "478afcdc3f6c", nombre: "Exposición AUTOCARE", categoria: "proteccion", precio: 129, minutos: 270, paquete: true, orden: 4, volver: 60, porTamano: true, descripcion: "Para exhibir: todo el Impecable con sellado cerámico de hasta 3 meses, motor y bajos.",
    incluye: "Todo el Impecable: detalle fino, alfombras lavadas, aros descontaminados y aroma\nSellado cerámico en vez de la cera: brillo y protección hasta por 3 meses\nMotor desengrasado y acondicionado\nPasos de rueda y bajos desengrasados (sin elevar el auto)",
    pasos: ["Revisión de llegada con fotos", "Motor y bajos", "Todo el Impecable, sin la cera", "Sellado cerámico", "Control de calidad y fotos"] },
  { nombre: "Interior rápido", categoria: "adicional", precio: 18, minutos: 20, orden: 10, descripcion: "Aspirado, tablero y vidrios por dentro." },
  { nombre: "Aros descontaminados", categoria: "adicional", precio: 35, minutos: 20, orden: 11, porTamano: true, descripcion: "Saca el polvo de freno pegado que el lavado no quita: el producto se pone morado al actuar." },
  { nombre: "Sellado cerámico", categoria: "adicional", precio: 40, minutos: 20, orden: 12, porTamano: true, descripcion: "Sellador con SiO2: protege la pintura hasta por 3 meses." },
  { nombre: "Limpieza de motor", categoria: "adicional", precio: 35, minutos: 30, orden: 13, descripcion: "Motor desengrasado y acondicionado: limpio y sin grasa." },
  { nombre: "Cera carnauba", categoria: "adicional", precio: 15, minutos: 30, orden: 14, porTamano: true, descripcion: "Brillo profundo, aplicada a mano." },
  { nombre: "Aromatizante", categoria: "adicional", precio: 10, minutos: 5, orden: 15, descripcion: "Perfumería fina para la cabina, al terminar." },
  { nombre: "Suciedad fuerte", categoria: "adicional", precio: 25, minutos: 30, orden: 16, porTamano: true, descripcion: "Barro, pelos de mascota o manchas fuertes. Se confirma en el auto antes de empezar." }
];
const PLANES = [
  { nombre: "Plan Quincenal", tipo: "mensual", precio: 65, vigencia: 30, incluye: "2 Express (lavado exterior) al mes en tu día fijo, el de tu zona · prioridad de horario · precio para auto (SUV y camioneta se ajustan)" },
  { nombre: "Club Completo", tipo: "mensual", precio: 99, vigencia: 30, destacado: true, incluye: "2 Completo al mes" }
];

export function yaCargada() { return !!D.ajuste("semillaCargada"); }
export function aplicar() {
  const n = { servicios: 0, planes: 0 }, igual = (a, b) => String(a || "").trim().toLowerCase() === b.toLowerCase();
  const falta = (e, x) => !D.lista(e).some(y => (x.id && y.id === x.id) || igual(y.nombre, x.nombre));
  SERVICIOS.forEach(s => { if (falta("servicios", s)) { D.guardar("servicios", Object.assign({ estado: "activo", web: true }, s, { pasos: (s.pasos || []).map(t => ({ t })) })); n.servicios++; } });
  PLANES.forEach(p => { if (falta("planes", p)) { D.guardar("planes", Object.assign({ activo: true, web: true }, p)); n.planes++; } });
  const neg = D.ajuste("negocio", {}) || {};
  D.fijarAjuste("negocio", Object.assign({ nombre: "AUTOCARE", eslogan: "Lavado y detailing a domicilio", tel: "918091293", distrito: "Arequipa", pagos: "Efectivo, Yape o Plin",
    zonas: "Cayma, Yanahuara, Sachaca, Cercado y Cerro Colorado" }, Object.fromEntries(Object.entries(neg).filter(([, v]) => v !== "" && v !== null && v !== undefined))));
  if (!D.ajuste("horario")) {
    const sem = [["08:00", "18:00"]];
    D.fijarAjuste("horario", { dias: { 0: [["08:00", "14:00"]], 1: [], 2: sem, 3: sem, 4: sem, 5: sem, 6: sem }, intervalo: 30, traslado: 30, maxHoras: 8, anticipacion: 12, diasAdelante: 21, bloqueos: [] });
  }
  if (!D.ajuste("fidelidad")) D.fijarAjuste("fidelidad", { activo: true, manual: true, cada: 8, regalo: 2, bono: 1, premio: "Tu regalo a elegir: un Express gratis o 40% de descuento en la Exposición AUTOCARE" });
  D.fijarAjuste("semillaCargada", { fecha: hoy(), n });
  return n;
}
