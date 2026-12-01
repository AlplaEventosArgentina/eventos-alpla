// =====================================================================
//  REGISTRO QR - DIBUJO DE CÓDIGOS QR EN EL NAVEGADOR
//  Usa la librería qrcode-generator (se carga aparte en cada página).
// =====================================================================

// Devuelve una imagen PNG (data URL) del código, con margen blanco
function imagenQR(texto, tamano = 360) {
  const qr = qrcode(0, "M");
  qr.addData(String(texto));
  qr.make();

  const modulos = qr.getModuleCount();
  const margen = 4;
  const total = modulos + margen * 2;
  const escala = Math.max(1, Math.floor(tamano / total));
  const lado = total * escala;

  const lienzo = document.createElement("canvas");
  lienzo.width = lado;
  lienzo.height = lado;
  const ctx = lienzo.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, lado, lado);
  ctx.fillStyle = "#000000";
  for (let fila = 0; fila < modulos; fila++) {
    for (let col = 0; col < modulos; col++) {
      if (qr.isDark(fila, col)) {
        ctx.fillRect((col + margen) * escala, (fila + margen) * escala, escala, escala);
      }
    }
  }
  return lienzo.toDataURL("image/png");
}

// "Pérez, Juan Carlos" -> "Juan Carlos Pérez"
function nombreNatural(nombre) {
  const partes = String(nombre || "").split(",");
  return partes.length === 2 ? partes[1].trim() + " " + partes[0].trim() : String(nombre || "").trim();
}
