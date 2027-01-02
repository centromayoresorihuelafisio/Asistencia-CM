/**
 * Api.gs — Funciones que llama el navegador con google.script.run.
 * Todas devuelven { ok: true, data } o { ok: false, error: 'mensaje en español' } y nunca lanzan excepciones.
 * Cada una identifica a la monitora y comprueba sus permisos en el servidor.
 */

function responder_(fn) {
  const monitora = identificarMonitora_();
  if (!monitora) {
    return { ok: false, error: 'No tienes acceso a esta aplicación. Úsala desde la app instalada con tu cuenta de Google.' };
  }
  return sinIdentificar_(function () { return fn(monitora); });
}

/** Como responder_, sin identificar a nadie: para entrar y las demás acciones de la sesión de la PWA (atenderPWA_). */
function sinIdentificar_(fn) {
  try {
    return { ok: true, data: fn() };
  } catch (e) {
    if (e && e.paraUsuario) return e.codigo ? { ok: false, error: e.message, codigo: e.codigo } : { ok: false, error: e.message };
    console.error(e && e.stack ? e.stack : String(e));
    avisarErrorInesperado_(e);
    return { ok: false, error: 'Ha ocurrido un error inesperado. Inténtalo de nuevo y, si se repite, avisa a la persona administradora.' };
  }
}

const PROP_ERROR_AVISADO = 'error_avisado';

/**
 * Correo a CORREO_AVISOS con el primer error inesperado del día (26-dic-2026), para enterarse sin que nadie lo cuente.
 * Solo el fallo y en qué función: lo que vaya entre comillas y los números largos se quitan, por si son datos de alguien.
 */
function avisarErrorInesperado_(e) {
  try {
    const props = PropertiesService.getScriptProperties();
    const hoy = hoy_();
    if (props.getProperty(PROP_ERROR_AVISADO) === hoy) return;
    props.setProperty(PROP_ERROR_AVISADO, hoy);
    const limpio = function (t) { return String(t || '').replace(/"[^"]*"|'[^']*'|«[^»]*»/g, '«…»').replace(/\d{4,}/g, '…').slice(0, 300); };
    const donde = String(e && e.stack || '').split('\n').filter(function (l) { return /^\s*at /.test(l); }).slice(0, 6).map(limpio);
    MailApp.sendEmail({
      to: CORREO_AVISOS,
      subject: 'Asistencia: error inesperado en la app',
      body: 'La app ha tenido hoy un error que no esperaba. A quien la usaba le ha salido «Ha ocurrido un error inesperado».\n\n' +
        limpio(e && e.message || e) + '\n' + donde.join('\n') +
        '\n\nSi hay más errores hoy, no se envía otro correo. El detalle está en el editor de Apps Script › Ejecuciones.'
    });
  } catch (e2) { console.error('Aviso de error: ' + e2); }
}

function api_init() {
  return responder_(function (m) { return datosIniciales_(m); });
}

function api_inicio(fecha) {
  return responder_(function (m) { return datosInicio_(m, fecha); });
}

// «Faltas» de Inicio (30-nov-2026): usuarios de sus grupos con varias faltas en el trimestre
function api_vigilar() {
  return responder_(function (m) { return usuariosAVigilar_(m); });
}

function api_sesion(grupo_id, fecha) {
  return responder_(function (m) { return datosSesion_(m, grupo_id, fecha); });
}

function api_guardarSesion(payload) {
  const r = responder_(function (m) { return guardarSesion_(m, payload); });
  if (r.ok) copiaSiToca_();   // una vez por semana, al guardar una lista (Copias.gs)
  return r;
}

function api_copiaAhora() {
  return responder_(function (monitora) { return copiaAhora_(monitora); });
}

function api_cancelarSesion(grupo_id, fecha, nota, opciones) {
  return responder_(function (m) { return cancelarSesion_(m, grupo_id, fecha, nota, opciones); });
}

function api_cancelarSesiones(lista, nota) {
  return responder_(function (m) { return cancelarSesiones_(m, lista, nota); });
}

function api_deshacerCancelarVarias(lista) {
  return responder_(function (m) { return deshacerCancelarVarias_(m, lista); });
}

function api_grupo(grupo_id) {
  return responder_(function (m) { return datosGrupo_(m, grupo_id); });
}

function api_usuariosAlta() {
  return responder_(function (m) { return usuariosParaAlta_(m); });
}

function api_altaUsuario(grupo_id, datos) {
  return responder_(function (m) { return altaUsuario_(m, grupo_id, datos); });
}

function api_baja(inscripcion_id, fecha_baja, motivo, opciones) {
  return responder_(function (m) { return baja_(m, inscripcion_id, fecha_baja, motivo, opciones); });
}

function api_cambiarGrupo(inscripcion_id, grupo_destino, fecha, opciones) {
  return responder_(function (m) { return cambiarGrupo_(m, inscripcion_id, grupo_destino, fecha, opciones); });
}

// Deshacer desde el aviso de abajo (4-nov-2026)

function api_deshacerBaja(inscripcion_id) {
  return responder_(function (m) { return deshacerBaja_(m, inscripcion_id); });
}

function api_deshacerAlta(inscripcion_id) {
  return responder_(function (m) { return deshacerAlta_(m, inscripcion_id); });
}

function api_deshacerCancelar(grupo_id, fecha, nota) {
  return responder_(function (m) { return deshacerCancelar_(m, grupo_id, fecha, nota); });
}

// ---------- Historial e informe ----------

function api_historial(grupo_id, mes) {
  return responder_(function (m) { return historialGrupo_(m, grupo_id, mes); });
}

// Historial editable (9-nov-2026): casillas cambiadas en la cuadrícula, [{ fecha, usuario_id, estado }]
function api_guardarCeldas(grupo_id, cambios) {
  return responder_(function (m) { return guardarCeldas_(m, grupo_id, cambios); });
}

function api_informe(desde, hasta, taller_id) {
  return responder_(function (m) { return informeParaCliente_(m, desde, hasta, taller_id); });
}

function api_exportarInforme(desde, hasta, taller_id, formato) {
  return responder_(function (m) { return exportarInforme_(m, desde, hasta, taller_id, formato); });
}

function api_enviarInforme(desde, hasta, taller_id, formato, correo) {
  return responder_(function (m) { return enviarInforme_(m, desde, hasta, taller_id, formato, correo); });
}

// ---------- Gestión (todas, cada una con lo suyo) y Configuración (solo admin), 6-nov-2026 ----------

function api_gestion() {
  return responder_(function (m) { return datosGestion_(m); });
}

function api_configuracion() {
  return responder_(function (m) { return datosConfiguracion_(m); });
}

function api_guardarGrupo(datos) {
  return responder_(function (m) { return guardarGrupo_(m, datos); });
}

function api_usuariosGestion(texto) {
  return responder_(function (m) { return usuariosGestion_(m, texto); });
}

function api_usuario(usuario_id) {
  return responder_(function (m) { return fichaUsuario_(m, usuario_id); });
}

function api_fichas() {
  return responder_(function (m) { return todasLasFichas_(m); });
}

function api_guardarUsuario(datos, nuevo) {
  return responder_(function (m) { return guardarUsuario_(m, datos, !!nuevo); });
}

/** 9-nov-2026. Selección múltiple de Gestión › Usuarios: inscribir, dar de baja o marcar inactivos o activos. */
function api_usuariosEnBloque(ids, accion, datos) {
  return responder_(function (m) { return usuariosEnBloque_(m, ids, accion, datos); });
}

/** 26-dic-2026 (Cambios.gs). Borra los datos personales de un usuario y conserva sus cifras. Solo admin. */
function api_borrarDatosUsuario(usuario_id) {
  return responder_(function (m) { return borrarDatosUsuario_(m, usuario_id); });
}

function api_cambios(texto) {
  return responder_(function (m) { return listaCambios_(m, texto); });
}

function api_guardarDiaEspecial(datos) {
  return responder_(function (m) { return guardarDiaEspecial_(m, datos); });
}

function api_borrarDiaEspecial(fecha, grupo_id) {
  return responder_(function (m) { return borrarDiaEspecial_(m, fecha, grupo_id); });
}

function api_guardarEstado(datos, nuevo) {
  return responder_(function (m) { return guardarEstado_(m, datos, !!nuevo); });
}

function api_guardarConfig(datos) {
  return responder_(function (m) { return guardarConfig_(m, datos); });
}

// Cierre de curso y preparación del siguiente (26-dic-2026, Curso.gs). Solo admin.

function api_cerrarCurso(cerrar) {
  return responder_(function (m) { return cerrarCurso_(m, cerrar !== false); });
}

function api_datosRenovar() {
  return responder_(function (m) { return datosRenovar_(m); });
}

function api_renovarCurso(datos) {
  return responder_(function (m) { return renovarCurso_(m, datos); });
}

// Seguimiento, lista de espera y sustituciones (26-dic-2026, Seguimiento.gs)

function api_hablado(usuarioId, grupoId, datos) {
  return responder_(function (m) { return apuntarHablado_(m, usuarioId, grupoId, datos); });
}

function api_apuntarEspera(grupoId, datos) {
  return responder_(function (m) { return apuntarEspera_(m, grupoId, datos); });
}

function api_quitarEspera(esperaId) {
  return responder_(function (m) { return quitarEspera_(m, esperaId); });
}

function api_guardarIconoTaller(tallerId, icono, color) {
  return responder_(function (m) { return guardarIconoTaller_(m, tallerId, icono, color); });
}

function api_guardarSustitucion(datos) {
  return responder_(function (m) { return guardarSustitucion_(m, datos); });
}

function api_quitarSustitucion(id) {
  return responder_(function (m) { return quitarSustitucion_(m, id); });
}

function api_guardarLista(lista, valores) {
  return responder_(function (m) { return guardarLista_(m, lista, valores); });
}

// Importar desde Excel (9-nov-2026, Gestión › Importar desde Excel): libro = { nombre, hojas: [{ nombre, filas }] }

function api_analizarImportacion(libro) {
  return responder_(function (m) { return analizarImportacion_(m, libro); });
}

function api_importarExcel(libro, decisiones) {
  return responder_(function (m) { return importarExcel_(m, libro, decisiones); });
}

// Monitoras y su acceso a la app (6-nov-2026; con la cuenta de Google desde el 6-dic-2026)

function api_guardarMonitora(datos, nuevo) {
  return responder_(function (m) { return guardarMonitora_(m, datos, !!nuevo); });
}

function api_cerrarSesionesMonitora(email) {
  return responder_(function (m) { return cerrarSesionesMonitora_(m, email); });
}

// ---------- App instalable (PWA, 6-nov-2026; con la cuenta de Google desde el 6-dic-2026) ----------
// doPost (Main.gs) recibe { action, args, token }: action es el nombre de la función sin «api_» y args, sus
// argumentos en el mismo orden. Solo se puede llamar a las funciones de esta lista, y solo con una sesión abierta.

function accionesPWA_() {
  return {
    init: api_init, inicio: api_inicio, vigilar: api_vigilar, sesion: api_sesion, guardarSesion: api_guardarSesion,
    cancelarSesion: api_cancelarSesion,
    cancelarSesiones: api_cancelarSesiones, deshacerCancelarVarias: api_deshacerCancelarVarias, grupo: api_grupo, usuariosAlta: api_usuariosAlta,
    altaUsuario: api_altaUsuario, baja: api_baja, cambiarGrupo: api_cambiarGrupo,
    deshacerBaja: api_deshacerBaja, deshacerAlta: api_deshacerAlta, deshacerCancelar: api_deshacerCancelar,
    historial: api_historial, informe: api_informe, exportarInforme: api_exportarInforme,
    enviarInforme: api_enviarInforme, gestion: api_gestion, configuracion: api_configuracion, guardarGrupo: api_guardarGrupo,
    usuariosGestion: api_usuariosGestion, usuario: api_usuario, fichas: api_fichas, guardarUsuario: api_guardarUsuario, usuariosEnBloque: api_usuariosEnBloque,
    guardarDiaEspecial: api_guardarDiaEspecial, borrarDiaEspecial: api_borrarDiaEspecial,
    guardarEstado: api_guardarEstado, guardarConfig: api_guardarConfig, guardarLista: api_guardarLista,
    guardarMonitora: api_guardarMonitora, cerrarSesionesMonitora: api_cerrarSesionesMonitora, copiaAhora: api_copiaAhora,
    hablado: api_hablado, apuntarEspera: api_apuntarEspera, quitarEspera: api_quitarEspera,
    guardarIconoTaller: api_guardarIconoTaller, guardarSustitucion: api_guardarSustitucion, quitarSustitucion: api_quitarSustitucion, cerrarCurso: api_cerrarCurso, datosRenovar: api_datosRenovar, renovarCurso: api_renovarCurso, borrarDatosUsuario: api_borrarDatosUsuario, cambios: api_cambios,
    guardarCeldas: api_guardarCeldas, analizarImportacion: api_analizarImportacion, importarExcel: api_importarExcel
  };
}

/**
 * Atiende una petición de la PWA (el cuerpo del POST, en JSON). Devuelve { ok, data } o { ok: false, error[, codigo] }.
 * - «entrar» (idToken de Google, aparato) no lleva token: abre la sesión y devuelve { token, email, nombre }; a un
 *   correo sin acceso le responde codigo 'sin_acceso' (y se avisa a la administración, Auth.gs).
 * - El resto necesita el token de una sesión abierta (si no, codigo 'sesion'). «salir» la cierra.
 * - «verComo» (email o vacío), solo admin: las peticiones siguientes se atienden como esa monitora.
 */
function atenderPWA_(cuerpo) {
  let peticion;
  try { peticion = JSON.parse(cuerpo || ''); } catch (e) { peticion = null; }
  if (!peticion || typeof peticion !== 'object') return { ok: false, error: 'Petición no válida.' };
  const accion = String(peticion.action || '');
  const args = Array.isArray(peticion.args) ? peticion.args : [];
  if (accion === 'entrar') return sinIdentificar_(function () { return entrarPWA_(args[0], args[1]); });
  const estado = comprobarSesionPWA_(peticion.token);
  if (accion === 'salir') return sinIdentificar_(salirPWA_);
  if (estado === 'mal') {
    return { ok: false, codigo: CODIGO_SESION_PWA, error: 'La sesión se ha cerrado. Vuelve a entrar con tu cuenta de Google.' };
  }
  if (accion === 'verComo') return sinIdentificar_(function () { return verComoPWA_(args[0]); });
  const acciones = accionesPWA_();
  if (!Object.prototype.hasOwnProperty.call(acciones, accion)) return { ok: false, error: 'Acción desconocida: ' + accion + '.' };
  return acciones[accion].apply(null, args);
}
