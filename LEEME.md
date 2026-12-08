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
| Avisos | Telegram | Tareas, citas y recordatorios |
| Código | GitHub (aquí) | Historial de cambios y publicación automática |

## Qué NO va aquí

- Claves, llaves o tokens. La llave de Cloudflare está guardada en Settings › Secrets and variables › Actions (nombre CLOUDFLARE), y nadie la ve.
- El plan con datos (`.json`), el código del servidor de Google (`.gs`), respaldos, Excel o calendarios.

La revisión automática frena la publicación si aparece cualquiera de estos archivos.
