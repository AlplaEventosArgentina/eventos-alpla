// =====================================================================
//  EVENTOS ALPLA ARGENTINA - FUNCIONES COMUNES A TODAS LAS PANTALLAS
// =====================================================================

const sb = supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY);

const NOMBRES_ROL = {
  recepcion: "Recepción",
  administracion: "Administración",
  superusuario: "Superusuario"
};

// Menú principal: qué roles ven cada sección.
// Las secciones de las próximas etapas se agregan acá.
const MENU = [
  { pagina: "inicio.html",   texto: "Inicio",   roles: ["recepcion", "administracion", "superusuario"] },
  { pagina: "escanear.html", texto: "Escanear", roles: ["recepcion", "administracion", "superusuario"] },
  { pagina: "invitados.html", texto: "Invitados", roles: ["recepcion", "administracion", "superusuario"] },
  { pagina: "eventos.html",  texto: "Eventos",  roles: ["administracion", "superusuario"] },
  { pagina: "envios.html",   texto: "Envíos",   roles: ["administracion", "superusuario"] },
  { pagina: "solicitudes.html", texto: "Solicitudes", roles: ["administracion", "superusuario"] },
  { pagina: "usuarios.html", texto: "Usuarios", roles: ["superusuario"] }
];

// ---------------------------------------------------------------------
// Usuarios: "puerta1" se guarda como "puerta1@registroqr.local"
// ---------------------------------------------------------------------
function aEmail(usuario) {
  const u = usuario.trim().toLowerCase();
  return u.includes("@") ? u : u + "@" + CONFIG.DOMINIO_USUARIOS;
}

function usuarioVisible(email) {
  const sufijo = "@" + CONFIG.DOMINIO_USUARIOS;
  return email && email.endsWith(sufijo) ? email.slice(0, -sufijo.length) : (email || "");
}

// ---------------------------------------------------------------------
// Sesión y permisos
// Esto ordena la navegación; la seguridad real está en la base (RLS).
// ---------------------------------------------------------------------
async function requerirSesion(rolesPermitidos) {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) {
    location.replace("index.html");
    return null;
  }

  const { data: perfil, error } = await sb
    .from("perfiles")
    .select("id, nombre, rol, activo")
    .eq("id", session.user.id)
    .maybeSingle();

  if (error || !perfil || !perfil.activo) {
    await sb.auth.signOut();
    location.replace("index.html?motivo=sin-acceso");
    return null;
  }

  if (rolesPermitidos && !rolesPermitidos.includes(perfil.rol)) {
    location.replace("inicio.html");
    return null;
  }

  perfil.email = session.user.email;
  pintarEncabezado(perfil);
  return perfil;
}

async function cerrarSesion() {
  await sb.auth.signOut();
  location.replace("index.html");
}

// ---------------------------------------------------------------------
// Encabezado con menú según el rol
// ---------------------------------------------------------------------
function pintarEncabezado(perfil) {
  const contenedor = document.getElementById("encabezado");
  if (!contenedor) return;

  const actual = location.pathname.split("/").pop() || "inicio.html";
  const enlaces = MENU
    .filter(item => item.roles.includes(perfil.rol))
    .map(item => {
      const clase = item.pagina === actual ? ' class="actual" aria-current="page"' : "";
      return `<a href="${item.pagina}"${clase} data-pagina="${item.pagina}">${item.texto}</a>`;
    })
    .join("");

  contenedor.className = "encabezado";
  contenedor.innerHTML = `
    <a class="marca" href="inicio.html">Eventos ALPLA Argentina</a>
    <button type="button" class="boton-menu" id="botonMenu" aria-label="Abrir menú" aria-expanded="false" aria-controls="menuPrincipal">
      <svg class="icono-abrir" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
      <svg class="icono-cerrar" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
    </button>
    <nav class="menu" id="menuPrincipal" aria-label="Secciones">${enlaces}</nav>
    <div class="sesion">
      <span>${escaparHtml(perfil.nombre)} <span class="rol">· ${NOMBRES_ROL[perfil.rol]}</span></span>
      <a href="mi-cuenta.html">Mi cuenta</a>
      <button type="button" id="botonSalir">Salir</button>
    </div>`;

  document.getElementById("botonSalir").addEventListener("click", cerrarSesion);
  activarMenuHamburguesa(contenedor);

  // El superusuario ve cuántas solicitudes tiene pendientes
  if (perfil.rol === "superusuario") {
    actualizarContadorSolicitudes();
    setInterval(() => { if (!document.hidden) actualizarContadorSolicitudes(); }, 60000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) actualizarContadorSolicitudes(); });
  }
}

async function actualizarContadorSolicitudes() {
  const { count, error } = await sb.from("solicitudes").select("id", { count: "exact", head: true }).eq("estado", "pendiente");
  const enlace = document.querySelector('.menu a[data-pagina="solicitudes.html"]');
  if (error || !enlace) return;
  enlace.innerHTML = "Solicitudes" + (count ? ` <span class="globo" aria-label="${count} pendientes">${count}</span>` : "");
}

// ---------------------------------------------------------------------
// Diálogo para confirmar una acción con un comentario opcional
// Devuelve el texto escrito ("" si no escribió nada) o null si canceló.
// ---------------------------------------------------------------------
function pedirComentario({ titulo, detalle = "", etiqueta = "Comentario (opcional)", boton = "Confirmar", peligro = false }) {
  return new Promise((resolver) => {
    const dialogo = document.createElement("dialog");
    dialogo.innerHTML = `
      <form method="dialog">
        <h2>${escaparHtml(titulo)}</h2>
        ${detalle ? `<p>${escaparHtml(detalle)}</p>` : ""}
        <div class="campo">
          <label for="comentarioDialogo">${escaparHtml(etiqueta)}</label>
          <textarea id="comentarioDialogo" rows="3" maxlength="500"></textarea>
        </div>
        <div class="acciones">
          <button class="boton${peligro ? " peligro" : ""}" value="ok">${escaparHtml(boton)}</button>
          <button class="boton secundario" value="cancelar" formnovalidate>Cancelar</button>
        </div>
      </form>`;
    document.body.appendChild(dialogo);
    dialogo.addEventListener("close", () => {
      const texto = dialogo.querySelector("textarea").value.trim();
      resolver(dialogo.returnValue === "ok" ? texto : null);
      dialogo.remove();
    });
    dialogo.showModal();
  });
}

// Crea una solicitud para el superusuario y devuelve { ok, mensaje }
async function crearSolicitud(tipo, eventoId, datos, motivo) {
  const { data, error } = await sb.rpc("crear_solicitud", {
    p_tipo: tipo, p_evento_id: eventoId || null, p_datos: datos || {}, p_motivo: motivo || null
  });
  if (error) return { ok: false, mensaje: error.message };
  if (!data.ok) return { ok: false, mensaje: data.mensaje };
  return { ok: true, mensaje: "Solicitud enviada al superusuario: " + data.descripcion + ". Podés seguirla en Solicitudes." };
}

// ---------------------------------------------------------------------
// Menú hamburguesa (solo se ve en pantallas angostas; ver estilos.css)
// ---------------------------------------------------------------------
function activarMenuHamburguesa(contenedor) {
  const boton = document.getElementById("botonMenu");

  const abrir = (abierto) => {
    contenedor.classList.toggle("abierto", abierto);
    boton.setAttribute("aria-expanded", abierto ? "true" : "false");
    boton.setAttribute("aria-label", abierto ? "Cerrar menú" : "Abrir menú");
  };

  boton.addEventListener("click", (e) => {
    e.stopPropagation();
    abrir(!contenedor.classList.contains("abierto"));
  });

  // Se cierra al elegir una sección, al tocar fuera o con la tecla Escape
  contenedor.querySelectorAll(".menu a").forEach(a => a.addEventListener("click", () => abrir(false)));
  document.addEventListener("click", (e) => {
    if (contenedor.classList.contains("abierto") && !contenedor.contains(e.target)) abrir(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && contenedor.classList.contains("abierto")) { abrir(false); boton.focus(); }
  });
}

// ---------------------------------------------------------------------
// Llamada a funciones del servidor (Edge Functions de Supabase)
// Devuelve los datos o lanza un Error con el mensaje del servidor.
// ---------------------------------------------------------------------
async function llamarFuncion(nombre, cuerpo) {
  const { data, error } = await sb.functions.invoke(nombre, { body: cuerpo });

  if (error) {
    let mensaje = "No se pudo completar la operación.";
    try {
      const detalle = await error.context.json();
      if (detalle && detalle.error) mensaje = detalle.error;
    } catch (e) {
      // El servidor no devolvió un detalle legible
    }
    throw new Error(mensaje);
  }
  return data;
}

// ---------------------------------------------------------------------
// Utilidades de pantalla
// ---------------------------------------------------------------------
function mostrarMensaje(idElemento, texto, tipo) {
  const el = document.getElementById(idElemento);
  if (!el) return;
  el.textContent = texto;
  el.className = "mensaje " + (tipo || "ok");
}

function ocultarMensaje(idElemento) {
  const el = document.getElementById(idElemento);
  if (el) el.className = "mensaje oculto";
}

function escaparHtml(texto) {
  return String(texto ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatearFecha(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" });
}

// ---------------------------------------------------------------------
// Trae todas las filas de una consulta, por tandas de 1000
// (Supabase devuelve como máximo 1000 filas por pedido)
// armarConsulta: función que recibe nada y devuelve la consulta sin .range()
// ---------------------------------------------------------------------
async function traerTodo(armarConsulta) {
  const tanda = 1000;
  const filas = [];
  for (let desde = 0; ; desde += tanda) {
    const { data, error } = await armarConsulta().range(desde, desde + tanda - 1);
    if (error) throw error;
    filas.push(...data);
    if (data.length < tanda) break;
  }
  return filas;
}

// Nombre de archivo seguro con la fecha de hoy: "Invitados - Fiesta 2026 - 2026-11-03"
function nombreArchivoConFecha(base) {
  const hoy = new Date();
  const fecha = hoy.getFullYear() + "-" + String(hoy.getMonth() + 1).padStart(2, "0") + "-" + String(hoy.getDate()).padStart(2, "0");
  return (base + " - " + fecha).replace(/[\\/:*?"<>|]/g, "");
}

// ---------------------------------------------------------------------
// Eventos activos (puede haber más de uno a la vez)
// ---------------------------------------------------------------------
async function cargarEventosActivos() {
  const { data, error } = await sb.from("eventos")
    .select("id, nombre, fecha, lugar")
    .eq("estado", "activo")
    .order("fecha").order("nombre");
  if (error) throw error;
  return data;
}

function textoEvento(ev) {
  return ev.nombre + " (" + new Date(ev.fecha + "T00:00:00").toLocaleDateString("es-AR") + ")";
}

// Llena un <select> con los eventos activos y elige el último usado en este
// dispositivo (o el primero). Devuelve el evento elegido.
function armarSelectorEvento(select, eventos, claveRecordar) {
  let recordado = null;
  try { recordado = claveRecordar ? localStorage.getItem(claveRecordar) : null; } catch (e) {}
  select.innerHTML = eventos.map(ev => `<option value="${ev.id}">${escaparHtml(textoEvento(ev))}</option>`).join("");
  const elegido = eventos.find(ev => ev.id === recordado) || eventos[0];
  select.value = elegido.id;
  return elegido;
}

function recordarEvento(claveRecordar, id) {
  try { if (claveRecordar) localStorage.setItem(claveRecordar, id); } catch (e) {}
}

// ---------------------------------------------------------------------
// Normaliza el texto leído de un QR.
// Los lectores USB "tipean" como teclado y, según el idioma de Windows,
// algunos caracteres salen cambiados (por ejemplo, los guiones como
// apóstrofos). Los códigos de la app son 32 letras a-f y números: si el
// texto tiene exactamente esos 32, se reconstruye el código con sus guiones.
// ---------------------------------------------------------------------
function normalizarCodigoQR(texto) {
  const crudo = String(texto || "").trim();
  // 8-4-4-4-12 caracteres, con un separador cualquiera (o ninguno) entre bloques
  const m = crudo.match(/^([0-9a-f]{8})[^0-9a-f]?([0-9a-f]{4})[^0-9a-f]?([0-9a-f]{4})[^0-9a-f]?([0-9a-f]{4})[^0-9a-f]?([0-9a-f]{12})$/i);
  return m ? m.slice(1).join("-").toLowerCase() : crudo;
}

if (typeof module !== "undefined") module.exports = { normalizarCodigoQR };
