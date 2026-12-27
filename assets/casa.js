// La web vive en autocare-pe.pages.dev. GitHub publica por su cuenta otra copia, sin las protecciones de Cloudflare: quien llegue a esa pasa a la buena.
if (/(^|\.)github\.io$/.test(location.hostname)) location.replace("https://autocare-pe.pages.dev" + location.pathname.replace(/^\/[^/]+/, "") + location.search + location.hash);
// Quien prendió las animaciones las ve aunque su equipo tenga «Reducir movimiento» (botón al pie de la página, o Mi cuenta en la app)
try { if (localStorage.getItem("ac_mov") === "1" || localStorage.getItem("autocare.mov") === "completo") document.documentElement.classList.add("con-mov"); } catch (e) { }
