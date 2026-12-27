# AUTOCARE · código de la web y de la app

Aquí está el código de la web para clientes y de la app de gestión (la de FRIDAY).
Todo se publica solo en Cloudflare:

- Web para clientes: https://autocare-pe.pages.dev
- App de gestión: https://autocare-pe.pages.dev/app

## Cómo se publica

1. Claude guarda el cambio aquí, en GitHub.
2. GitHub lo revisa solo: que no haya archivos privados ni llaves, y que el código no tenga errores.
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
| `assets/sellos.css` y `assets/sellos.js` | La tarjeta de sellos: un autito salta de lavado en lavado hasta el regalo. La usan la web y `cliente.html`. Cuántos sellos y qué se gana sale de la app (Recompensas) |
| `assets/precios.js` | Los precios del día. Lo llena solo GitHub al publicar (y cada madrugada), para que se vean al instante |
| `cliente.html` | Mis recompensas: la tarjeta de sellos y el historial de cada cliente |
| `enlaces.html` | La página de enlaces para Instagram, TikTok y los QR |
| `reclamos.html`, `privacidad.html`, `terminos.html` | Lo que pide la ley: libro de reclamaciones, datos personales y términos del servicio. El RUC, el nombre legal y el domicilio salen solos de la app (Configuración › Negocio › Datos legales) |
| `assets/casa.js` | Si alguien llega a la copia que publica GitHub, lo pasa a la dirección buena |

Al cambiar un archivo de `assets/`, sube el número `?v=` donde se carga (y la constante `V` de `diseno.js`): así los celulares bajan el nuevo.

## Precios

Los precios salen de la app. El precio especial del Express (lanzamiento y día de zona) lo pone el servidor y la web lo lee de ahí:
la reserva siempre queda anotada con el precio del servidor, diga lo que diga el navegador.

## Medir anuncios

Si algún día se enciende un píxel en `config.js`, la web pregunta antes de cargarlo. Ese mismo día hay que contarlo en `privacidad.html`.

## Qué NO va aquí

- Claves, llaves o tokens. La llave de Cloudflare está guardada en Settings › Secrets and variables › Actions (nombre CLOUDFLARE), y nadie la ve.
- Costos, proveedores, márgenes o la estrategia del negocio, ni en comentarios: este código lo puede leer cualquiera.
- El plan con datos (`.json`), el código del servidor de Google (`.gs`), respaldos, Excel o calendarios.

La revisión automática frena la publicación si aparece cualquiera de estos archivos.
