// =====================================================================
//  REGISTRO QR - LECTURA DEL EXCEL DE INVITADOS
//  Lee la primera hoja, reconoce las columnas y normaliza los datos.
//  La validación completa la hace la base de datos (importar_invitados).
// =====================================================================

// Columnas obligatorias y los nombres que se aceptan para cada una
// (se comparan sin tildes, sin mayúsculas y sin espacios extra)
const COLUMNAS_EXCEL = {
  empleado:     ["empleado"],
  dni:          ["dni"],
  legajo:       ["legajo"],
  mail:         ["mail", "email", "e-mail", "correo", "correo electronico"],
  acompanante:  ["vendra con acompanante"],
  acomp_nombre: ["nombre y apellido del acompanante"],
  acomp_dni:    ["dni del acompanante"]
};

const NOMBRE_VISIBLE_COLUMNA = {
  empleado: "Empleado",
  dni: "DNI",
  legajo: "Legajo",
  mail: "Mail",
  acompanante: "Vendrá con acompañante",
  acomp_nombre: "Nombre y apellido del acompañante",
  acomp_dni: "DNI del acompañante"
};

function normalizarTexto(valor) {
  return String(valor ?? "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function valorCelda(valor) {
  if (valor === null || valor === undefined) return "";
  return String(valor).trim();
}

// Quita puntos, espacios y guiones: "30.456.789" -> "30456789"
// Las letras se dejan, para que la validación las marque como error.
function normalizarDni(valor) {
  return valorCelda(valor).replace(/[.\s-]/g, "");
}

// "Sí", "si", "SI" -> "si" · "No", "no", vacío -> "no" · otra cosa se deja tal cual
function normalizarSiNo(valor) {
  const t = normalizarTexto(valor);
  if (t === "" || t === "no") return "no";
  if (t === "si") return "si";
  return valorCelda(valor);
}

// Recibe la hoja como matriz (fila por fila) y devuelve las filas listas para importar
function interpretarHoja(matriz) {
  const resultado = { filas: [], erroresArchivo: [], columnasExtra: [] };

  if (!matriz.length) {
    resultado.erroresArchivo.push("La hoja está vacía.");
    return resultado;
  }

  // ---------- Encabezados ----------
  const encabezados = matriz[0].map(valorCelda);
  const indice = {};
  const extras = [];

  encabezados.forEach((titulo, i) => {
    if (!titulo) return;
    const normal = normalizarTexto(titulo);
    const clave = Object.keys(COLUMNAS_EXCEL).find(c => COLUMNAS_EXCEL[c].includes(normal));
    if (clave && indice[clave] === undefined) {
      indice[clave] = i;
    } else if (!clave) {
      extras.push({ titulo, i });
    }
  });

  const faltantes = Object.keys(COLUMNAS_EXCEL).filter(c => indice[c] === undefined);
  if (faltantes.length) {
    resultado.erroresArchivo.push(
      "Faltan columnas obligatorias: " + faltantes.map(c => "«" + NOMBRE_VISIBLE_COLUMNA[c] + "»").join(", ") +
      ". Revisá que la primera fila tenga los títulos de la plantilla."
    );
    return resultado;
  }
  resultado.columnasExtra = extras.map(x => x.titulo);

  // ---------- Filas ----------
  for (let r = 1; r < matriz.length; r++) {
    const celdas = matriz[r] || [];
    if (celdas.every(c => valorCelda(c) === "")) continue; // fila vacía

    const extra = {};
    extras.forEach(x => { extra[x.titulo] = valorCelda(celdas[x.i]); });

    resultado.filas.push({
      fila:         r + 1, // número de fila como se ve en Excel
      empleado:     valorCelda(celdas[indice.empleado]).replace(/\s+/g, " "),
      dni:          normalizarDni(celdas[indice.dni]),
      legajo:       valorCelda(celdas[indice.legajo]),
      mail:         valorCelda(celdas[indice.mail]).replace(/\s+/g, "").toLowerCase(),
      acompanante:  normalizarSiNo(celdas[indice.acompanante]),
      acomp_nombre: valorCelda(celdas[indice.acomp_nombre]).replace(/\s+/g, " "),
      acomp_dni:    normalizarDni(celdas[indice.acomp_dni]),
      extra
    });
  }

  if (!resultado.filas.length) {
    resultado.erroresArchivo.push("El Excel no tiene filas con datos debajo de los títulos.");
  }
  return resultado;
}

// Lee un archivo elegido por el usuario (usa la librería SheetJS)
async function leerExcel(archivo) {
  const datos = await archivo.arrayBuffer();
  const libro = XLSX.read(datos, { type: "array" });
  const nombreHoja = libro.SheetNames[0];
  const hoja = libro.Sheets[nombreHoja];
  const matriz = XLSX.utils.sheet_to_json(hoja, { header: 1, raw: true, defval: "", blankrows: true });
  const resultado = interpretarHoja(matriz);
  resultado.hoja = nombreHoja;
  return resultado;
}

// Para poder probar este archivo fuera del navegador
if (typeof module !== "undefined") module.exports = { interpretarHoja };
