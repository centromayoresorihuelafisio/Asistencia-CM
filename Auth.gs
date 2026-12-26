/**
 * Auth.gs — Identifica a la monitora y calcula sus permisos.
 * Todo el sistema de identificación está aquí: cambiarlo no debe afectar al resto.
 *
 * Modo actual (6-dic-2026): una sola hoja para todas y entrada con la cuenta de Google.
 * - En la app instalable (PWA) cada monitora entra con su cuenta de Google. El servidor comprueba el idToken con
 *   Google una sola vez, al entrar, y abre una sesión en ese aparato (hoja Accesos, solo la huella del token) que
 *   dura hasta que se cierra: «Cerrar sesión», monitora desactivada o «Cerrar sus sesiones» en Ajustes › Monitoras.
 *   La PWA manda el token en cada petición (atenderPWA_ en Api.gs).
 * - Solo entra un correo de la hoja Monitoras con activa = SI. Uno que no está se apunta como solicitud y se avisa
 *   por correo a CORREO_AVISOS; al darle acceso en Ajustes › Monitoras, le llega un correo.
 * - Las administradoras fijas (ADMINS_FIJOS en Config.gs) y la propietaria son siempre admin y activas.
 * - «Ver como» (solo admin, en la PWA): la sesión guarda a qué monitora está mirando (Accesos.ver_como) y cada
 *   petición se atiende como esa monitora, con sus grupos y su rol. Lo que se guarda lleva en registrada_por el
 *   correo de la persona real (emailRegistro_).
 * - El enlace de la web app (doGet, google.script.run) solo lo puede usar quien Google identifique con su correo
 *   (la propietaria o una monitora activa de la hoja). Al resto, doGet le enseña una página con el enlace a la app
 *   instalable y las api_* le dicen que no tiene acceso.
 * La web app se publica para «Cualquier usuario, incluso anónimo» (`access: ANYONE_ANONYMOUS` en appsscript.json),
 * para que la PWA pueda llamar a doPost sin cuenta de Google.
 */

// Monitora de la sesión de esta petición de la PWA (la de «ver como», si la hay) y la sesión misma
// ({ huella, email, ver_como, dia, real }). Cada ejecución de Apps Script es independiente.
let monitoraDeSesion_ = null;
let sesionEnCurso_ = null;

function correoActivo_() {
  return String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
}

function correoPropietario_() {
  return String(Session.getEffectiveUser().getEmail() || '').trim().toLowerCase();
}

function filaMonitora_(email) {
  if (!email || !existeHoja_(HOJAS.MONITORAS)) return null;
  return leerTabla_(HOJAS.MONITORAS).find(function (m) {
    return String(m.email).toLowerCase() === email && m.activa === SI;
  }) || null;
}

function monitoraDeFila_(fila) {
  const email = String(fila.email).toLowerCase();
  return {
    email: email, nombre: fila.nombre || email,
    rol: fila.rol === ROL.ADMIN || esAdminFijo_(email) ? ROL.ADMIN : ROL.MONITORA
  };
}

/** Una administradora fija (o la propietaria) es siempre admin, esté o no en la hoja Monitoras. */
function monitoraAdminFija_(email) {
  const fila = filaMonitora_(email);
  return { email: email, nombre: fila && fila.nombre ? fila.nombre : email, rol: ROL.ADMIN };
}

/**
 * Devuelve { email, nombre, rol } o null si quien llama no tiene acceso.
 * PWA: la monitora de la sesión (o la de «ver como»). Web app y menú de la hoja: quien Google identifique con su correo.
 */
function identificarMonitora_() {
  if (monitoraDeSesion_) return monitoraDeSesion_;
  const email = correoActivo_();
  if (!email) return null;
  if (esAdminFijo_(email)) return monitoraAdminFija_(email);
  const fila = filaMonitora_(email);
  return fila ? monitoraDeFila_(fila) : null;
}

/** Para las funciones del menú de la hoja: lanza un error si quien ejecuta no es admin. */
function soloAdmin_() {
  const m = identificarMonitora_();
  if (!m || m.rol !== ROL.ADMIN) throw errorApp_('Esta acción solo la puede hacer una persona administradora.');
  return m;
}

/** Correo que se apunta en registrada_por: con «ver como», el de la persona real, no el de la monitora que se mira. */
function emailRegistro_(monitora) {
  return monitora.real ? monitora.real.email : monitora.email;
}

function correosDeGrupo_(grupo) {
  return String(grupo.monitoras || '').toLowerCase().split(/[,;\s]+/).filter(Boolean);
}

function puedeGrupo_(monitora, grupo) {
  if (!grupo) return false;
  if (monitora.rol === ROL.ADMIN) return true;
  return correosDeGrupo_(grupo).indexOf(monitora.email) >= 0 || !!sustitucionDeHoy_(monitora, grupo.grupo_id);
}

function comprobarAccesoGrupo_(monitora, grupo) {
  if (!grupo) throw errorApp_('El grupo no existe.');
  if (!puedeGrupo_(monitora, grupo)) throw errorApp_('No tienes acceso a este grupo.');
}

// ---------- Cuentas de Google (6-dic-2026) ----------

/** Las administradoras fijas (ADMINS_FIJOS en Config.gs) y la propietaria: siempre admin y activas. */
function esAdminFijo_(email) {
  const e = String(email || '').trim().toLowerCase();
  return !!e && (ADMINS_FIJOS.indexOf(e) >= 0 || e === correoPropietario_());
}

function ahoraTexto_() {
  return Utilities.formatDate(new Date(), ZONA_HORARIA, 'yyyy-MM-dd HH:mm');
}

/**
 * Comprueba con Google el idToken que manda la PWA al entrar y devuelve { email, nombre }. Solo se llama al entrar
 * (una vez por aparato): después vale el token de sesión propio, así no se gasta UrlFetch en cada petición.
 */
function verificarCuentaGoogle_(idToken) {
  if (!GOOGLE_CLIENT_ID) throw errorApp_('Falta el ID de cliente de Google (GOOGLE_CLIENT_ID en Config.gs).');
  if (!idToken) throw errorApp_('No ha llegado la cuenta de Google. Vuelve a probar.');
  let r;
  try {
    r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken), { muteHttpExceptions: true });
  } catch (e) {
    throw errorApp_('No se ha podido comprobar la cuenta con Google. Inténtalo de nuevo.');
  }
  if (r.getResponseCode() !== 200) throw errorApp_('Google no ha aceptado la cuenta. Vuelve a probar.');
  let d;
  try { d = JSON.parse(r.getContentText()); } catch (e) { d = {}; }
  if (d.aud !== GOOGLE_CLIENT_ID || ['accounts.google.com', 'https://accounts.google.com'].indexOf(d.iss) < 0) {
    throw errorApp_('Esa cuenta de Google no es para esta aplicación.');
  }
  if (String(d.email_verified) !== 'true' || !d.email) throw errorApp_('Tu correo de Google no está verificado.');
  return { email: String(d.email).trim().toLowerCase(), nombre: String(d.name || '').trim() };
}

/** Correo a CORREO_AVISOS: alguien sin acceso ha intentado entrar. Si el correo falla, se sigue. */
function avisarSolicitud_(cuenta) {
  try {
    MailApp.sendEmail({
      to: CORREO_AVISOS,
      subject: 'Asistencia talleres: ' + (cuenta.nombre || cuenta.email) + ' pide acceso',
      body: (cuenta.nombre ? cuenta.nombre + ' (' + cuenta.email + ')' : cuenta.email) + ' ha intentado entrar en la app de asistencia ' +
        'y todavía no tiene acceso.\n\nPara dárselo: en la app, Ajustes › Monitoras › «Piden acceso», tócala, elige qué puede hacer ' +
        'y pulsa «Dar acceso». Le llegará un correo.\n\n' + URL_PWA
    });
  } catch (e) {
    console.warn('No se ha podido enviar el aviso de solicitud: ' + e);
  }
}

/** Correo a una monitora a la que se acaba de dar acceso. Devuelve si se ha enviado. */
function avisarAccesoDado_(email, nombre) {
  try {
    MailApp.sendEmail({
      to: email,
      subject: 'Ya tienes acceso a la app de asistencia',
      body: 'Hola' + (nombre ? ', ' + nombre : '') + ':\n\nYa puedes usar la app de asistencia a los talleres. Ábrela en el móvil con Chrome ' +
        'y entra con tu cuenta de Google (' + email + '):\n\n' + URL_PWA + '\n\nPara tenerla como una app más, en el menú ⋮ de Chrome elige «Instalar app».'
    });
    return true;
  } catch (e) {
    console.warn('No se ha podido enviar el aviso de acceso: ' + e);
    return false;
  }
}

// ---------- Sesiones de la app instalable (hoja Accesos) ----------
// El token (64 caracteres hexadecimales al azar) solo lo tiene el aparato; en la hoja va su huella. Cada sesión se
// guarda además en CacheService (hasta 6 horas) para no leer la hoja en cada petición. Toda forma de cerrar una
// sesión quita también su copia de la caché (cerrarSesiones_).

const CACHE_SESION_S = 21600;
const LARGO_APARATO = 60;

function huellaToken_(token) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(token), Utilities.Charset.UTF_8));
}

function claveCacheSesion_(huella) {
  return 'acceso:' + huella;
}

function guardarSesionEnCache_(s) {
  CacheService.getScriptCache().put(claveCacheSesion_(s.huella),
    JSON.stringify({ huella: s.huella, email: s.email, ver_como: s.ver_como || '', dia: s.dia || '' }), CACHE_SESION_S);
}

/** Abre una sesión para esa monitora en este aparato. Hay que llamarla dentro de conBloqueo_. Devuelve el token. */
function abrirSesion_(email, aparato) {
  const token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  const ahora = ahoraTexto_();
  const s = { huella: huellaToken_(token), email: email, ver_como: '', dia: hoy_() };
  anadirFilas_(HOJAS.ACCESOS, [{
    token_hash: s.huella, email: email, aparato: String(aparato || '').replace(/\s+/g, ' ').trim().slice(0, LARGO_APARATO),
    creada: ahora, ultimo_uso: ahora, ver_como: ''
  }]);
  guardarSesionEnCache_(s);
  return token;
}

/** La sesión del token ({ huella, email, ver_como, dia }), o null si no existe o se ha cerrado. */
function leerSesion_(token) {
  if (!/^[0-9a-f]{64}$/.test(String(token || ''))) return null;
  const huella = huellaToken_(token);
  const guardada = CacheService.getScriptCache().get(claveCacheSesion_(huella));
  if (guardada) return JSON.parse(guardada);
  if (!existeHoja_(HOJAS.ACCESOS)) return null;
  const fila = leerTabla_(HOJAS.ACCESOS).find(function (a) { return a.token_hash === huella; });
  if (!fila) return null;
  const s = { huella: huella, email: String(fila.email).toLowerCase(), ver_como: fila.ver_como || '', dia: String(fila.ultimo_uso || '').slice(0, 10) };
  guardarSesionEnCache_(s);
  return s;
}

/** Cambia campos de la fila de una sesión (dentro de conBloqueo_). Devuelve false si la sesión ya no está. */
function cambiarFilaSesion_(huella, campos) {
  const fila = leerTabla_(HOJAS.ACCESOS).find(function (a) { return a.token_hash === huella; });
  if (!fila) return false;
  Object.assign(fila, campos);
  actualizarFilas_(HOJAS.ACCESOS, [fila]);
  return true;
}

/** Apunta el último uso de la sesión, como mucho una vez al día (para no escribir en cada petición). */
function tocarSesion_(s) {
  const hoy = hoy_();
  if (s.dia === hoy) return;
  try {
    conBloqueo_(function () { cambiarFilaSesion_(s.huella, { ultimo_uso: ahoraTexto_() }); });
    s.dia = hoy;
    guardarSesionEnCache_(s);
  } catch (e) {
    // Si la hoja está ocupada, se apuntará otro día: no impide atender la petición.
  }
}

/** Cierra las sesiones de una monitora, salvo la de la huella «excepto». Hay que llamarla dentro de conBloqueo_. */
function cerrarSesiones_(email, excepto) {
  if (!existeHoja_(HOJAS.ACCESOS)) return 0;
  const correo = String(email || '').toLowerCase();
  const quitar = leerTabla_(HOJAS.ACCESOS).filter(function (a) {
    return String(a.email).toLowerCase() === correo && a.token_hash !== excepto;
  });
  borrarFilas_(HOJAS.ACCESOS, quitar.map(function (a) { return a._fila; }));
  if (quitar.length) CacheService.getScriptCache().removeAll(quitar.map(function (a) { return claveCacheSesion_(a.token_hash); }));
  return quitar.length;
}

/** Sesiones abiertas de una monitora, para Ajustes › Monitoras: { aparato, creada, ultimo_uso, actual }. */
function sesionesDe_(email, accesos) {
  const correo = String(email || '').toLowerCase();
  return accesos.filter(function (a) { return String(a.email).toLowerCase() === correo; }).map(function (a) {
    return {
      aparato: a.aparato || 'Aparato sin nombre', creada: a.creada, ultimo_uso: a.ultimo_uso,
      actual: !!(sesionEnCurso_ && sesionEnCurso_.huella === a.token_hash)
    };
  }).sort(function (a, b) { return String(b.ultimo_uso).localeCompare(String(a.ultimo_uso)); });
}

/**
 * Comprueba el token de una petición de la PWA y, si vale, deja identificada a su monitora para esta petición
 * (o a la de «ver como», con los datos de la persona real en .real). Devuelve 'ok' o 'mal' (sin sesión, cerrada o
 * monitora desactivada).
 */
function comprobarSesionPWA_(token) {
  monitoraDeSesion_ = null;
  sesionEnCurso_ = null;
  const s = leerSesion_(token);
  if (!s) return 'mal';
  const fila = filaMonitora_(s.email);
  if (!fila) return 'mal';
  const real = monitoraDeFila_(fila);
  s.real = real;
  sesionEnCurso_ = s;
  tocarSesion_(s);
  let efectiva = real;
  if (s.ver_como && real.rol === ROL.ADMIN && s.ver_como !== real.email) {
    const otra = filaMonitora_(s.ver_como);
    if (otra) efectiva = Object.assign(monitoraDeFila_(otra), { real: { email: real.email, nombre: real.nombre } });
  }
  monitoraDeSesion_ = efectiva;
  return 'ok';
}

// ---------- Acciones de la sesión (PWA): entrar, salir y «ver como» ----------
// Las llama atenderPWA_ (Api.gs) antes de las api_* de siempre. Lanzan errorApp_ con el mensaje para la pantalla.

/**
 * Entrar con la cuenta de Google (6-dic-2026). Devuelve { token, email, nombre }.
 * - Una administradora fija entra siempre (si no está en Monitoras, se añade como admin).
 * - Un correo que no está en Monitoras o está desactivado no entra: se apunta como solicitud (activa = NO,
 *   solicitada = fecha) y, la primera vez, se avisa por correo a CORREO_AVISOS. Responde con codigo 'sin_acceso'.
 */
function entrarPWA_(idToken, aparato) {
  const cuenta = verificarCuentaGoogle_(idToken);
  const r = conBloqueo_(function () {
    if (!existeHoja_(HOJAS.ACCESOS)) throw errorApp_('Falta la hoja «' + HOJAS.ACCESOS + '». Ejecuta «Configuración inicial» desde el menú de la hoja.');
    completarCabeceras_(hoja_(HOJAS.MONITORAS), HOJAS.MONITORAS);
    let fila = leerTabla_(HOJAS.MONITORAS).find(function (m) { return String(m.email).toLowerCase() === cuenta.email; });
    const fija = esAdminFijo_(cuenta.email);
    if (!fila) {
      fila = { email: cuenta.email, nombre: cuenta.nombre || cuenta.email, rol: fija ? ROL.ADMIN : ROL.MONITORA,
        activa: fija ? SI : NO, solicitada: fija ? '' : ahoraTexto_(), ultimo_acceso: fija ? ahoraTexto_() : '' };
      anadirFilas_(HOJAS.MONITORAS, [fila]);
      if (!fija) return { solicitud: true, avisar: true };
    } else if (fija) {
      Object.assign(fila, { rol: ROL.ADMIN, activa: SI });
    } else if (fila.activa !== SI) {
      if (fila.solicitada) return { solicitud: true };
      fila.solicitada = ahoraTexto_();
      actualizarFilas_(HOJAS.MONITORAS, [fila]);
      return { solicitud: true, avisar: true };
    }
    if (!fila._fila) fila = leerTabla_(HOJAS.MONITORAS).find(function (m) { return String(m.email).toLowerCase() === cuenta.email; });
    if (!fila.nombre && cuenta.nombre) fila.nombre = cuenta.nombre;
    fila.ultimo_acceso = ahoraTexto_();
    actualizarFilas_(HOJAS.MONITORAS, [fila]);
    return { token: abrirSesion_(cuenta.email, aparato), email: cuenta.email, nombre: fila.nombre || cuenta.email };
  });
  if (r.solicitud) {
    if (r.avisar) avisarSolicitud_(cuenta);
    const e = errorApp_('Tu correo ' + cuenta.email + ' todavía no tiene acceso. Ya se ha avisado a la administración: ' +
      'cuando te lo dé, te llegará un correo y podrás entrar.');
    e.codigo = CODIGO_SIN_ACCESO_PWA;
    throw e;
  }
  return r;
}

/** Cierra la sesión de este aparato (si ya no existía, no pasa nada). */
function salirPWA_() {
  const s = sesionEnCurso_;
  if (!s) return { hecho: true };
  conBloqueo_(function () {
    const fila = leerTabla_(HOJAS.ACCESOS).find(function (a) { return a.token_hash === s.huella; });
    if (fila) borrarFilas_(HOJAS.ACCESOS, [fila._fila]);
  });
  CacheService.getScriptCache().remove(claveCacheSesion_(s.huella));
  return { hecho: true };
}

/** «Ver como» (solo admin): email de una monitora activa para ver la app como ella, o vacío para volver a la cuenta propia. */
function verComoPWA_(email) {
  const s = sesionEnCurso_;
  if (s.real.rol !== ROL.ADMIN) throw errorApp_('Solo la persona administradora puede ver la app como otra monitora.');
  const correo = String(email || '').trim().toLowerCase();
  let nombre = '';
  if (correo) {
    if (correo === s.email) throw errorApp_('Esa es tu propia cuenta.');
    const otra = filaMonitora_(correo);
    if (!otra) throw errorApp_('Esa monitora no existe o está desactivada.');
    nombre = otra.nombre || correo;
  }
  conBloqueo_(function () {
    if (!cambiarFilaSesion_(s.huella, { ver_como: correo })) throw errorApp_('La sesión se ha cerrado. Vuelve a entrar.');
  });
  s.ver_como = correo;
  guardarSesionEnCache_(s);
  return { verComo: correo, nombre: nombre };
}
