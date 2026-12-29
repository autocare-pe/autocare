// AUTOCARE · lo que comparten las piezas que dibujan una imagen (horas libres, historia del antes y después, tapar placas)
export const cargar = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
export const letra = (x, peso, tam, ancho = "expanded") => { x.font = `${peso} ${tam}px Archivo, sans-serif`; try { x.fontStretch = ancho; } catch (e) { } };
export const redondo = (x, a, b, w, h, r) => { x.beginPath(); if (x.roundRect) x.roundRect(a, b, w, h, r); else x.rect(a, b, w, h); };
/** La placa de AUTOCARE encima de la placa de verdad */
export function placaAC(x, a, b, w, h) {
  x.save(); redondo(x, a, b, w, h, h * .16); x.fillStyle = "#0A0A0A"; x.fill(); x.lineWidth = Math.max(2, h * .05); x.strokeStyle = "#D0FF14"; redondo(x, a + x.lineWidth, b + x.lineWidth, w - 2 * x.lineWidth, h - 2 * x.lineWidth, h * .12); x.stroke();
  let t = h * .5; letra(x, 800, t); const an = x.measureText("AUTOCARE").width; if (an > w * .84) t *= w * .84 / an; letra(x, 800, t); x.fillStyle = "#D0FF14"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("AUTOCARE", a + w / 2, b + h * .53); x.restore();
}
/** Abre la hoja de compartir del celular; en la laptop, la descarga */
export async function entregar(cv, nombre) {
  const bl = await new Promise(ok => cv.toBlob(ok, "image/jpeg", .93)), file = new File([bl], nombre, { type: "image/jpeg" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return "Lista."; } catch (e) { if (e && e.name === "AbortError") return ""; } }
  const a = document.createElement("a"); a.href = URL.createObjectURL(bl); a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); return "Guardada en tus descargas.";
}
