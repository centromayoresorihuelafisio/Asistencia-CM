/**
 * Seguimiento.gs — Lo que rodea a las listas (26-dic-2026): «Ya he hablado» con quien falta, plazas y lista de espera de
 * cada grupo, y sustituciones con fechas. Cada cosa tiene su hoja, que se crea sola la primera vez que hace falta.
 * De ninguna se borran filas: se cierran con su fecha de fin o se anulan.
 */

/** Filas de una hoja que puede no existir todavía. */
function leerSiExiste_(nombre) {
  if (!memoria_[nombre] && !existeHoja_(nombre)) memoria_[nombre] = [];
  return leerTabla_(nombre);
}

function crearHojaSiFalta_(nombre) {
  if (!existeHoja_(nombre)) prepararHoja_(libro_(), nombre);
}

// ---------- «Ya he hablado» ----------

/**
 * Apunta que se ha hablado con alguien que falta: sale de «Faltas» hasta que falte otra vez después de hoy y de la
 * fecha hasta (si la hay). datos: { motivo (SEGUIMIENTO_MOTIVOS), hasta, nota }.
 */
function apuntarHablado_(monitora, usuarioId, grupoId, datos) {
  datos = datos || {};
  const id = normalizarId_(usuarioId);
  if (SEGUIMIENTO_MOTIVOS.indexOf(datos.motivo) < 0) throw errorApp_('Elige qué ha dicho.');
  const hasta = String(datos.hasta || '');
  if (hasta) {
    comprobarFecha_(hasta, 'de vuelta');
    if (hasta < hoy_()) throw errorApp_('La fecha de vuelta no puede ser anterior a hoy.');
  }
  const nota = String(datos.nota || '').replace(/\s+/g, ' ').trim();
  if (nota.length > MAX_NOTA_SEGUIMIENTO) throw errorApp_('La nota es demasiado larga (como mucho ' + MAX_NOTA_SEGUIMIENTO + ' letras).');
  return conBloqueo_(function () {
    comprobarAccesoGrupo_(monitora, grupoPorId_(grupoId));
    if (!leerTabla_(HOJAS.INSCRIPCIONES).some(function (i) { return i.grupo_id === grupoId && normalizarId_(i.usuario_id) === id; })) {
      throw errorApp_('Este usuario no está en ese grupo.');
    }
    crearHojaSiFalta_(HOJAS.SEGUIMIENTO);
    anadirFilas_(HOJAS.SEGUIMIENTO, [{ cuando: ahoraTexto_(), quien: emailRegistro_(monitora), usuario_id: id, grupo_id: grupoId,
      motivo: datos.motivo, nota: nota, hasta: hasta }]);
    return { ok: true };
  });
}

/** grupo_id + '\n' + usuario_id → día hasta el que no se avisa (el de la última conversación o su fecha de vuelta). */
function habladosHasta_() {
  const mapa = {};
  leerSiExiste_(HOJAS.SEGUIMIENTO).forEach(function (s) {
    const dia = String(s.cuando).substring(0, 10);
    mapa[s.grupo_id + '\n' + normalizarId_(s.usuario_id)] = s.hasta > dia ? s.hasta : dia;   // manda la última
  });
  return mapa;
}

/** Conversaciones de un usuario en los grupos visibles, la última primero. */
function seguimientoDe_(usuarioId, visible) {
  return leerSiExiste_(HOJAS.SEGUIMIENTO).filter(function (s) { return normalizarId_(s.usuario_id) === usuarioId && visible(s.grupo_id); })
    .map(function (s) { return { cuando: s.cuando, quien: nombreDeCorreo_(s.quien), motivo: s.motivo, nota: s.nota, hasta: s.hasta }; }).reverse();
}

// ---------- Plazas y lista de espera ----------

function plazasDe_(grupo) { return parseInt(grupo.plazas, 10) || 0; }

/** Plazas ocupadas desde una fecha: quien sigue ese día o entra después. Quien viene un solo día no ocupa plaza. */
function ocupadas_(grupoId, fecha) {
  const personas = {};
  leerTabla_(HOJAS.INSCRIPCIONES).forEach(function (i) {
    if (i.grupo_id === grupoId && i.fecha_alta && (!i.fecha_baja || i.fecha_baja >= fecha) && i.motivo_baja !== MOTIVO_SOLO_DIA) {
      personas[normalizarId_(i.usuario_id)] = true;
    }
  });
  return Object.keys(personas).length;
}

/** { plazas, ocupadas } si con esos nuevos se pasa de las plazas del grupo; si no, null. */
function siSeLlena_(grupo, fecha, nuevos) {
  const plazas = plazasDe_(grupo);
  if (!plazas || !nuevos) return null;
  const o = ocupadas_(grupo.grupo_id, fecha);
  return o + nuevos > plazas ? { plazas: plazas, ocupadas: o } : null;
}

/** Quien espera en un grupo, por orden de llegada (sin las esperas cerradas). */
function esperaDe_(grupoId) {
  return leerSiExiste_(HOJAS.ESPERA).filter(function (e) { return e.grupo_id === grupoId && !e.fecha_fin; });
}

/** ficha: si la monitora puede abrir la ficha de esa persona (comprobarUsuarioDeMonitora_). */
function esperaParaCliente_(monitora, grupoId, usuarios) {
  const suyos = usuariosDeMonitora_(monitora);
  return esperaDe_(grupoId).map(function (e) {
    const id = normalizarId_(e.usuario_id);
    const u = usuarios[id] || {};
    return { espera_id: e.espera_id, usuario_id: id, nombre: u.nombre || '(ID ' + id + ')', telefono: u.telefono || '', fecha: e.fecha, ficha: !suyos || !!suyos[id] };
  });
}

/** Cierra las esperas de esos usuarios en un grupo (en todos, sin grupo). Dentro de un bloqueo. */
function cerrarEspera_(grupoId, ids, motivo) {
  const suyas = leerSiExiste_(HOJAS.ESPERA).filter(function (e) {
    return !e.fecha_fin && (!grupoId || e.grupo_id === grupoId) && ids.indexOf(normalizarId_(e.usuario_id)) >= 0;
  });
  suyas.forEach(function (e) { e.fecha_fin = hoy_(); e.motivo_fin = motivo; });
  actualizarFilas_(HOJAS.ESPERA, suyas);
}

/** Al deshacer un alta de hoy, quien estaba esperando recupera su puesto. Dentro de un bloqueo. */
function reabrirEspera_(grupoId, id) {
  const suyas = leerSiExiste_(HOJAS.ESPERA).filter(function (e) {
    return e.grupo_id === grupoId && normalizarId_(e.usuario_id) === id && e.motivo_fin === 'Inscrito' && e.fecha_fin === hoy_();
  }).slice(-1);
  suyas.forEach(function (e) { e.fecha_fin = ''; e.motivo_fin = ''; });
  actualizarFilas_(HOJAS.ESPERA, suyas);
}

/** Apunta a alguien al final de la lista de espera; si no existe, lo crea (como un alta). datos: los de altaUsuario_. */
function apuntarEspera_(monitora, grupoId, datos) {
  datos = datos || {};
  const id = normalizarId_(datos.usuario_id);
  if (!id) throw errorApp_('Falta el ID del usuario.');
  return conBloqueo_(function () {
    comprobarAccesoGrupo_(monitora, grupoPorId_(grupoId));
    if (haySolape_(id, grupoId, hoy_(), null)) throw errorApp_('Ya está en el grupo.');
    if (esperaDe_(grupoId).some(function (e) { return normalizarId_(e.usuario_id) === id; })) throw errorApp_('Ya está en la lista de espera.');
    const u = usuarioParaAlta_(monitora, id, datos);
    if (u.parecidos) return u;
    crearHojaSiFalta_(HOJAS.ESPERA);
    anadirFilas_(HOJAS.ESPERA, [{ espera_id: nuevoId_(), grupo_id: grupoId, usuario_id: id, fecha: hoy_(), quien: emailRegistro_(monitora), fecha_fin: '', motivo_fin: '' }]);
    apuntarCambios_(monitora, [{ accion: CAMBIO.ESPERA, usuario_id: id, grupo_id: grupoId, despues: 'Apuntado' }]);
    return { creado: u.creado, nombre: u.nombre, puesto: esperaDe_(grupoId).length };
  });
}

function quitarEspera_(monitora, esperaId) {
  return conBloqueo_(function () {
    const e = leerSiExiste_(HOJAS.ESPERA).find(function (x) { return x.espera_id === esperaId && !x.fecha_fin; });
    if (!e) throw errorApp_('Ya no está en la lista de espera.');
    comprobarAccesoGrupo_(monitora, grupoPorId_(e.grupo_id));
    e.fecha_fin = hoy_();
    e.motivo_fin = 'Quitado';
    actualizarFilas_(HOJAS.ESPERA, [e]);
    apuntarCambios_(monitora, [{ accion: CAMBIO.ESPERA, usuario_id: normalizarId_(e.usuario_id), grupo_id: e.grupo_id, despues: 'Quitado' }]);
    return { ok: true };
  });
}

// ---------- Sustituciones ----------

/** La sustitución de esa monitora en ese grupo que vale hoy, o null. La usa puedeGrupo_ (Auth.gs). */
function sustitucionDeHoy_(monitora, grupoId) {
  const hoy = hoy_();
  return leerSiExiste_(HOJAS.SUSTITUCIONES).find(function (s) {
    return s.grupo_id === grupoId && s.anulada !== SI && String(s.email).toLowerCase() === monitora.email && s.desde <= hoy && hoy <= s.hasta;
  }) || null;
}

/** Las que valen hoy o más adelante, para el formulario del grupo (solo admin). */
function sustitucionesParaCliente_(grupoId) {
  const hoy = hoy_();
  return leerSiExiste_(HOJAS.SUSTITUCIONES).filter(function (s) { return s.grupo_id === grupoId && s.anulada !== SI && s.hasta >= hoy; })
    .map(function (s) { return { sustitucion_id: s.sustitucion_id, nombre: nombreDeCorreo_(s.email), desde: s.desde, hasta: s.hasta }; })
    .sort(function (a, b) { return a.desde < b.desde ? -1 : 1; });
}

/** datos: { grupo_id, email, desde, hasta }. Solo admin. */
function guardarSustitucion_(monitora, datos) {
  comprobarAdmin_(monitora);
  datos = datos || {};
  const email = String(datos.email || '').trim().toLowerCase();
  comprobarFecha_(datos.desde, 'del primer día');
  comprobarFecha_(datos.hasta, 'del último día');
  if (datos.hasta < datos.desde) throw errorApp_('El último día no puede ser anterior al primero.');
  if (datos.hasta < hoy_()) throw errorApp_('Esas fechas ya han pasado.');
  return conBloqueo_(function () {
    const grupo = grupoPorId_(datos.grupo_id);
    if (!grupo) throw errorApp_('El grupo no existe.');
    if (!filaMonitora_(email)) throw errorApp_('Elige una monitora con acceso a la app.');
    if (correosDeGrupo_(grupo).indexOf(email) >= 0) throw errorApp_('Ya es monitora de este grupo.');
    if (leerSiExiste_(HOJAS.SUSTITUCIONES).some(function (s) {
      return s.grupo_id === grupo.grupo_id && s.anulada !== SI && String(s.email).toLowerCase() === email && s.desde <= datos.hasta && datos.desde <= s.hasta;
    })) throw errorApp_('Ya tiene una sustitución en este grupo en esas fechas.');
    crearHojaSiFalta_(HOJAS.SUSTITUCIONES);
    anadirFilas_(HOJAS.SUSTITUCIONES, [{ sustitucion_id: nuevoId_(), grupo_id: grupo.grupo_id, email: email, desde: datos.desde, hasta: datos.hasta, anulada: '' }]);
    apuntarCambios_(monitora, [{ accion: CAMBIO.SUSTITUCION, grupo_id: grupo.grupo_id, fecha: datos.desde, despues: nombreDeCorreo_(email) + ', hasta el ' + fechaNumerica_(datos.hasta) }]);
    return { ok: true };
  });
}

function quitarSustitucion_(monitora, id) {
  comprobarAdmin_(monitora);
  return conBloqueo_(function () {
    const s = leerSiExiste_(HOJAS.SUSTITUCIONES).find(function (x) { return x.sustitucion_id === id && x.anulada !== SI; });
    if (!s) throw errorApp_('Esa sustitución ya no está.');
    s.anulada = SI;
    actualizarFilas_(HOJAS.SUSTITUCIONES, [s]);
    apuntarCambios_(monitora, [{ accion: CAMBIO.SUSTITUCION, grupo_id: s.grupo_id, fecha: s.desde, antes: nombreDeCorreo_(s.email) + ', hasta el ' + fechaNumerica_(s.hasta), despues: 'Quitada' }]);
    return { ok: true };
  });
}
