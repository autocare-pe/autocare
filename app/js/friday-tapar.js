// AUTOCARE · FRIDAY: lo que se tapa antes de preguntarle a la IA de internet. Nombres, teléfonos, placas, documentos, correos y
// direcciones se cambian por fichas como [PERSONA1]; cuando vuelve la respuesta, se llenan otra vez aquí, en tu equipo.
// Ley 29733: los datos de un cliente no salen a un servicio que no los necesita.
import * as D from "./datos.js";
import { norm, nombreDe } from "./util.js";
import { nombreEn } from "./friday-agente.js";

const lista = t => new Set(t.split(/\s+/));
// Con mayúscula, pero no son de nadie: se quedan, porque sin ellas la respuesta pierde sentido
const CONOCIDAS = lista(`friday autocare instagram tiktok facebook whatsapp google maps yape plin telegram canva youtube gmail reels stories sunat igv ruc suv pickup van
  express completo impecable exposicion iron blood shine wax aromas fancy all power
  arequipa cayma yanahuara cerro colorado sachaca cercado bustamante rivero jose luis hunter paucarpata socabaya mariano melgar miraflores selva alegre characato sabandia tiabaya uchumayo mollebaya mejia peru peruano peruana misti chachani lima cusco puno tacna camana mollendo
  navidad nuevo semana santa valentin fiestas patrias madre padre halloween cyber black corso aniversario verano invierno otoño primavera lunes martes miercoles jueves viernes sabado domingo enero febrero marzo abril mayo junio julio agosto septiembre setiembre octubre noviembre diciembre
  toyota kia hyundai nissan honda suzuki chevrolet ford volkswagen mazda mitsubishi renault duster jeep subaru bmw audi mercedes benz lexus volvo peugeot citroen jac jetour chery geely great wall haval mg byd changan foton hilux yaris corolla rav sportage rio picanto tucson accent elantra creta sentra versa frontier navara civic crv pilot swift vitara jimny ranger amarok`);
const COMUNES = lista(`el la los las un una unos unas al del y o a de en con por para que como cuanto cuando donde quien cual si no ya me te se le les nos lo mi mis tu tus su sus es esta estan era fue son ser hay va van viene vino vienen dice dijo dicen quiere queria quieren pide pidio pregunta pregunto tiene tenia tengo necesita puede pago paga debe llamo llamar escribio escribir reclama reclamo hizo hace hacer este ese eso esto muy mas menos bien mal hoy ayer mañana manana tarde noche dia auto carro camioneta moto servicio lavado cita precio descuento cliente clienta amigo amiga vecino vecina señor señora hola gracias porque pero sin sobre hasta desde entre todo toda nada algo otro otra`);
const NOMBRES = lista(`juan luis carlos jorge miguel pedro manuel victor cesar david percy walter raul fernando alberto oscar ricardo eduardo roberto daniel marco marcos antonio mario hector ruben edwin wilber fredy freddy alex alexander ronald christian cristian diego andres gabriel sergio renzo gustavo javier hugo rolando enrique rafael alfredo guillermo pablo ivan henry edgar elmer elvis jhon john jhonatan jonathan kevin bryan brayan anthony piero gonzalo rodrigo sebastian mateo matias joaquin adrian santiago thiago nicolas martin felipe ernesto arturo armando orlando wilson william willy tomas vicente ramiro saul abel aldo bruno erick erik fabian fabrizio italo jaime joel leonardo moises omar paolo ramon samuel
  maria ana carmen juana julia elena patricia silvia sandra monica jessica yessica diana claudia karina karen lucia luciana sofia valeria valentina camila gabriela andrea daniela fernanda alejandra carla karla pamela paola vanessa veronica natalia nadia melissa mariana lorena liliana katherine katy jimena ximena isabel irene ines ingrid giovanna fiorella fabiola fabiana evelyn estefania erika elizabeth doris cristina cecilia cinthia brenda beatriz angela angelica antonella amelia alicia adriana margarita martha marta miriam nancy nelly norma olga raquel rocio ruth sara sonia susana teresa tatiana vilma yolanda zoila yeni jenny gina delia edith esther graciela hilda janet juliana lidia lourdes magaly marisol maritza noemi rebeca renata roxana stephanie viviana wendy yanet`);
// También son palabras de todos los días: solo cuentan como nombre si la frase lo deja claro
const DUDOSOS = lista("rosa luz flor pilar victoria blanca violeta soledad angel jesus milagros rosario franco cruz gloria mercedes consuelo dolores esperanza paz julio");
const APELLIDOS = lista(`quispe mamani flores garcia rodriguez huaman condori ramos lopez gonzales gonzalez sanchez perez diaz rojas vargas castillo torres chavez ramirez mendoza gutierrez choque apaza paredes salas valdivia medina zegarra delgado linares salazar herrera silva castro fernandez vasquez vazquez romero espinoza cardenas nuñez aguilar alvarez benavides caceres calderon campos carpio cornejo tejada malaga vizcarra begazo zuñiga ojeda giron martinez hernandez reyes morales ortiz rivera suarez guzman vega leon palomino ticona huanca ccama cutipa turpo pinto postigo`);
const escapa = x => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), PROPIO = "918091293";   // el WhatsApp del negocio es público

/** Devuelve { t: la frase tapada, llenar: pone los datos de vuelta en la respuesta } */
export function tapar(frase) {
  const fichas = {}; let t = String(frase || ""), k = 0;
  const tapa = (txt, tipo) => {
    txt = String(txt || "").trim(); if (!txt || /[[\]]/.test(txt)) return;
    const f = Object.keys(fichas).find(x => fichas[x] === txt) || `[${tipo}${++k}]`; fichas[f] = txt;
    t = t.replace(new RegExp("(^|[^\\p{L}\\d[])" + escapa(txt) + "(?![\\p{L}\\d\\]])", "gu"), (m, a) => a + f);
  };
  const todos = (re, tipo, salvo) => (t.match(re) || []).forEach(x => { if (!salvo || !salvo(x)) tapa(x, tipo); });
  const nuestro = x => x.replace(/\D/g, "").endsWith(PROPIO);
  todos(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "CORREO");
  todos(/https?:\/\/[^\s,;]+/g, "ENLACE", x => x.includes("autocare-pe.pages.dev"));
  todos(/(?:\+?51[\s-]?)?\b9(?:[\s-]?\d){8}\b/g, "TEL", nuestro);
  todos(/\b\d(?:[\s-]?\d){6,18}\b/g, "NUM", nuestro);
  todos(/\b[A-Za-z]\d[A-Za-z0-9][- ]?\d{3}\b/g, "PLACA"); todos(/\b[A-Z]{3}[- ]?\d{3}\b/g, "PLACA"); todos(/\b[a-z]{3}-\d{3}\b/g, "PLACA");
  todos(/\b(?:calle|av\.?|avda\.?|avenida|jr\.?|jir[oó]n|urb\.?|urbanizaci[oó]n|pasaje|psje\.?|residencial|condominio|asoc\.?|asociaci[oó]n|coop\.?|cooperativa|mz\.?|lote|dpto\.?)\s+[^,.;:?!\n\][]{1,60}/gi, "DIRECCION", x => /^calle\s+(y|o|con|es|está|para)\b/i.test(x));
  // 1. los clientes que ya tienes, escritos como sea
  const partes = new Set(); D.lista("clientes").forEach(c => [nombreDe(c), c.nombre, c.apellido].filter(x => x && x.length > 2 && !DUDOSOS.has(norm(x)) && !CONOCIDAS.has(norm(x))).forEach(x => partes.add(x)));
  Array.from(partes).sort((a, b) => b.length - a.length).forEach(x => { const re = new RegExp("(^|[^\\p{L}[])(" + escapa(x) + ")(?![\\p{L}\\]])", "iu"); for (let i = 0; i < 9; i++) { const m = t.match(re); if (!m) break; tapa(m[2], "PERSONA"); } });
  // 2. los que se reconocen por cómo se escriben: palabra por palabra
  const P = []; t.replace(/\[[A-Z]+\d+\]|[\p{L}]+|[^\p{L}[]+|\[/gu, x => { P.push(x); return x; });
  const letra = x => /^\p{L}{2,}$/u.test(x || ""), alta = x => /^\p{Lu}\p{Ll}+$/u.test(x || ""), libre = x => letra(x) && !COMUNES.has(norm(x)) && !CONOCIDAS.has(norm(x)), halla = [];
  for (let i = 0; i < P.length; i++) {
    const w = P[i], n = norm(w); if (!letra(w)) continue;
    const antes = P[i - 1] || "", previa = norm(P[i - 2] || ""), primera = i === 0 || /[.!?¿¡\n:«"]\s*$/.test(antes), sigue = norm(P[i + 2] || "");
    const titulo = /^(señor|señora|señorita|sr|sra|srta|don|doña|doctor|doctora|dr|dra|ing|ingeniero|familia|senor|senora|senorita|dona)$/.test(previa) && /^[\s.]+$/.test(antes);
    const es = (titulo && libre(w)) || NOMBRES.has(n) && !(primera && n === "marco" && !alta(w)) || (DUDOSOS.has(n) && alta(w) && (!primera || /^(quiere|dice|dijo|pide|pregunta|me|no|vino|viene|tiene|esta|necesita|va|fue|llamo|escribio|reclama|se|ya)$/.test(sigue)) && !(n === "mercedes" && /^benz$/.test(sigue))) || (alta(w) && !primera && libre(w)) || (APELLIDOS.has(n) && (alta(w) && !primera));
    if (!es) continue;
    let fin = i; while (/^\s+$/.test(P[fin + 1] || "") && letra(P[fin + 2]) && !CONOCIDAS.has(norm(P[fin + 2])) && (alta(P[fin + 2]) || APELLIDOS.has(norm(P[fin + 2])) || NOMBRES.has(norm(P[fin + 2]))) && fin - i < 6) fin += 2;
    halla.push(P.slice(i, fin + 1).join("")); i = fin;
  }
  const otro = nombreEn(String(frase || "").split("\n").pop()); if (otro && libre(otro.split(/\s+/)[0])) { const m = t.match(new RegExp("(^|[^\\p{L}[])(" + escapa(otro) + ")(?![\\p{L}\\]])", "iu")), w = m && m[2].split(/\s+/)[0]; if (m && (alta(w) || !DUDOSOS.has(norm(w)))) halla.push(m[2]); }
  halla.sort((a, b) => b.length - a.length).forEach(x => tapa(x, "PERSONA"));
  return { t, llenar: x => Object.keys(fichas).reduce((a, f) => a.replace(new RegExp(escapa(f), "gi"), () => fichas[f]), String(x || "")) };
}
