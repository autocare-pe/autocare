# AUTOCARE · código de la web y de la app

Aquí está el código de la web para clientes y de la app de gestión (la de FRIDAY).
Todo se publica solo en Cloudflare:

- Web para clientes: https://autocare-pe.pages.dev
- App de gestión: https://autocare-pe.pages.dev/app

## Cómo se publica

1. Claude guarda el cambio aquí, en GitHub.
2. GitHub lo revisa solo: que no haya archivos privados ni llaves (tampoco en el historial), y que el código no tenga errores.
3. Si todo está bien, lo publica en Cloudflare y revisa la web ya publicada. Tarda unos 2 minutos.
4. Si algo falla, no publica nada y la web sigue como estaba.

Para ver cómo fue, entra a la pestaña **Actions**:

- ✅ verde: publicado y revisado.
- ❌ rojo: no se publicó. Avísale a Claude.

## El ecosistema

| Parte | Dónde vive | Para qué |
|---|---|---|
| Web para clientes | Cloudflare (autocare-pe.pages.dev) | Precios, reservas, WhatsApp |
| App de gestión y FRIDAY | Cloudflare (autocare-pe.pages.dev/app) | Agenda, tareas, finanzas, piloto automático |
| Datos y servidor | Google (la hoja y Apps Script) | Guarda todo y manda los avisos |
| IA de FRIDAY | Cloudflare (`functions/api/friday.js`) | Escribe textos, da ideas y entiende frases raras. Gratis, con tope diario; solo para quien entró a la app |
| Avisos | Telegram | Tareas, citas y recordatorios |
| Código | GitHub (aquí) | Historial de cambios y publicación automática |

## Dónde está cada cosa de la web

| Archivo | Qué hace |
|---|---|
| `config.js` | Número de WhatsApp, día de descanso, fechas cerradas (`CERRADO`) y horario que ofrece la web |
| `index.html` | La página y la reserva en 3 pasos. Los precios y los paquetes salen de la app |
| `assets/diseno.css` y `assets/diseno.js` | Cómo se ve y lo que se mueve: el jalador del antes y después, los títulos, la hoja de reserva |
| `assets/agua.css` | Lo que se repite en todas las páginas: la espuma que separa las secciones, las gotas sobre lo lima y lo negro, y el Civic |
| `assets/sellos.css` y `assets/sellos.js` | La tarjeta de sellos: el Civic salta de lavado en lavado hasta el regalo. La usan la web y `cliente.html`. Cuántos sellos y qué se gana sale de la app (Recompensas) |
| `assets/precios.js` | Los precios del día, para que se vean al instante. En línea los entrega `functions/assets/precios.js.js`: guarda en Cloudflare los del servidor y los renueva cada 10 minutos. Los que GitHub deja al publicar son el respaldo |
| `cliente.html` | Mis recompensas: la tarjeta de sellos y el historial de cada cliente |
| `enlaces.html` | La página de enlaces para Instagram, TikTok y los QR |
| `_redirects` | Enlaces cortos para WhatsApp: `/reservar` abre la reserva, `/incluye` abre la tabla «¿Qué incluye cada uno?» y `/precios` va a los precios |
| `reclamos.html`, `privacidad.html`, `terminos.html` | Lo que pide la ley: libro de reclamaciones, datos personales y términos del servicio. El RUC, el nombre legal y el domicilio salen solos de la app (Configuración › Negocio › Datos legales) |
| `assets/casa.js` | Si alguien llega a la copia que publica GitHub, lo pasa a la dirección buena |

Las imágenes: la espuma, las gotas, la moneda, la burbuja, el regalo, los íconos (`i-*.webp`) y FRIDAY (`app/icons/friday-*.webp`) son
dibujos en 3D hechos para AUTOCARE. Los autos son fotos y videos reales; el Civic recortado es la foto de noche, con la placa tapada.

Al cambiar un archivo de `assets/`, sube el número `?v=` donde se carga (y la constante `V` de `diseno.js`): así los celulares bajan el nuevo.

## Precios

Los precios salen de la app. El precio especial del Express (lanzamiento y día de zona) lo pone el servidor y la web lo lee de ahí:
la reserva siempre queda anotada con el precio del servidor, diga lo que diga el navegador.

## Medir anuncios

Si algún día se enciende un píxel en `config.js`, la web pregunta antes de cargarlo. Ese mismo día hay que contarlo en `privacidad.html`.

## Seguridad: 19 puntos que se revisan solos

| Quién | Cuándo | Qué mira |
|---|---|---|
| GitHub (`.github/revisar/revisar.mjs`) | En cada cambio y cada madrugada, antes de publicar | Claves en el código y en todo el historial de Git, archivos privados, mensajes de prueba, piezas de otros autores (que sean las originales y sin fallas conocidas), protecciones del navegador y archivos que sobran. Deja el resultado en `app/revision.json` |
| El servidor de Google | Cada mañana a las 8 | Lee ese informe y prueba lo demás desde afuera: la app, las puertas internas, los formularios, los permisos, la hoja y las copias. Escribe por Telegram solo si algo falla |

Se ve en la app: Configuración › Seguridad › «Revisar ahora».

Las herramientas que publican la web están en `.github/herramientas`: `package-lock.json` guarda la huella de cada pieza y npm no instala otra cosa.
Si se cambia una pieza de `app/vendor/`, hay que anotar su versión y su huella en `PIEZAS`, dentro de `revisar.mjs`.

## Qué NO va aquí

- Claves, llaves o tokens. La llave de Cloudflare está guardada en Settings › Secrets and variables › Actions (nombre CLOUDFLARE), y nadie la ve.
- Costos, proveedores, márgenes o la estrategia del negocio, ni en comentarios: este código lo puede leer cualquiera.
- El plan con datos (`.json`), el código del servidor de Google (`.gs`), respaldos, Excel o calendarios.

La revisión automática frena la publicación si aparece cualquiera de estos archivos.
