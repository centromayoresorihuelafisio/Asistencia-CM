/**
 * Cambios.gs — Registro de cambios (26-dic-2026): quién cambió qué, cuándo y qué ponía antes.
 * Una fila por cambio en la hoja Cambios. No se apunta una lista nueva (ya lleva quién la guardó), solo lo que corrige
 * algo que ya estaba. Lo ve el admin en Ajustes › Registro de cambios.
 * Nunca se copian aquí teléfonos ni observaciones: solo que han cambiado.
 */

const MAX_CAMBIOS_VISTOS = 200;

/**
 * Apunta cambios. Se llama siempre dentro de un bloqueo, después de escribir. cambios: [{ accion, usuario_id, grupo_id,
 * fecha, antes, despues }], todo opcional menos accion. Si falla, el cambio ya está guardado: solo se avisa.
 */
function apuntarCambios_(monitora, cambios) {
  if (!cambios.length) return;
  try {
    if (!existeHoja_(HOJAS.CAMBIOS)) prepararHoja_(libro_(), HOJAS.CAMBIOS);
    const cuando = ahoraTexto_();
    const quien = emailRegistro_(monitora);
    anadirFilas_(HOJAS.CAMBIOS, cambios.map(function (c) { return Object.assign({ cuando: cuando, quien: quien }, c); }));
  } catch (e) {
    console.error('Registro de cambios: ' + (e && e.stack || e));
    avisarErrorInesperado_(e);
  }
}

/** Nombre de un estado para el registro («Asistido»); vacío = «Sin marcar». */
function nombreEstado_(codigo) {
  if (!codigo) return 'Sin marcar';
  const e = leerTabla_(HOJAS.ESTADOS).find(function (x) { return x.codigo === codigo; });
  return e ? e.etiqueta || codigo : codigo;
}

/** Cambio de una marca que ya existía: null si no cambia nada. Con el mismo estado, solo pueden ser las observaciones. */
function cambioDeMarca_(grupoId, fecha, usuarioId, antes, despues) {
  const a = antes || { estado: '', observaciones: '' };
  const d = despues || { estado: '', observaciones: '' };
  const c = { accion: CAMBIO.MARCA, grupo_id: grupoId, fecha: fecha, usuario_id: usuarioId };
  if (a.estado !== d.estado) return Object.assign(c, { antes: nombreEstado_(a.estado), despues: nombreEstado_(d.estado) });
  if (String(a.observaciones || '') !== String(d.observaciones || '')) return Object.assign(c, { antes: '', despues: 'Observaciones cambiadas' });
  return null;
}

/** Cambios de los campos de una ficha, un grupo…: [{ accion, antes: 'Nombre: A', despues: 'Nombre: B' }]. */
function cambiosDeCampos_(base, etiquetas, antes, despues) {
  return Object.keys(etiquetas).filter(function (k) {
    return despues[k] !== undefined && String(antes[k] || '') !== String(despues[k] || '');
  }).map(function (k) {
    return Object.assign({}, base, { antes: etiquetas[k] + ': ' + (antes[k] || '—'), despues: etiquetas[k] + ': ' + (despues[k] || '—') });
  });
}

/** Ajustes › Registro de cambios: los últimos que coincidan con el texto (nombre, ID, grupo, monitora, acción o fecha). */
function listaCambios_(monitora, texto) {
  comprobarAdmin_(monitora);
  if (!existeHoja_(HOJAS.CAMBIOS)) return { total: 0, cambios: [] };
  const usuarios = usuariosPorId_();
  const grupos = {};
  leerTabla_(HOJAS.GRUPOS).forEach(function (g) { grupos[g.grupo_id] = g.nombre || g.grupo_id; });
  const nombres = {};
  const t = sinTildes_(texto).trim();
  const lista = leerTabla_(HOJAS.CAMBIOS).map(function (c) {
    if (nombres[c.quien] === undefined) nombres[c.quien] = nombreDeCorreo_(c.quien);
    const u = usuarios[c.usuario_id];
    return { cuando: c.cuando, quien: nombres[c.quien], accion: c.accion, usuario_id: c.usuario_id,
      nombre: u ? u.nombre : '', grupo: c.grupo_id ? grupos[c.grupo_id] || c.grupo_id : '', fecha: c.fecha, antes: c.antes, despues: c.despues };
  }).filter(function (c) {
    return !t || sinTildes_([c.quien, c.accion, c.usuario_id, c.nombre, c.grupo, c.fecha, c.antes, c.despues].join(' ')).indexOf(t) >= 0;
  });
  return { total: lista.length, cambios: lista.slice(-MAX_CAMBIOS_VISTOS).reverse() };
}

// ---------- Borrar los datos personales de alguien ----------

/**
 * Borra los datos personales de un usuario que ya no está en ningún grupo y conserva sus cifras (26-dic-2026): nombre,
 * teléfono, observaciones, motivos de baja y los nombres del registro de cambios. Queda el ID del centro, inactivo, con
 * sus altas, bajas y asistencia. No se puede deshacer (las copias de seguridad lo conservan hasta que se renuevan).
 */
function borrarDatosUsuario_(monitora, usuarioId) {
  comprobarAdmin_(monitora);
  const id = normalizarId_(usuarioId);
  return conBloqueo_(function () {
    const u = usuariosPorId_()[id];
    if (!u) throw errorApp_('No existe ningún usuario con el ID ' + id + '.');
    if (u.nombre === NOMBRE_BORRADO) throw errorApp_('Sus datos ya están borrados.');
    const suyas = leerTabla_(HOJAS.INSCRIPCIONES).filter(function (i) { return normalizarId_(i.usuario_id) === id; });
    if (suyas.some(function (i) { return !i.fecha_baja || i.fecha_baja >= hoy_(); })) {
      throw errorApp_('Todavía está inscrito en algún grupo. Dale de baja antes (con fecha de ayer o anterior).');
    }
    Object.assign(u, { nombre: NOMBRE_BORRADO, telefono: '', activo: NO });
    actualizarFilas_(HOJAS.USUARIOS, [u]);
    // «Cambio de grupo» no dice nada de la persona y los cálculos lo usan; los demás motivos («Motivos de salud»), fuera.
    const conMotivo = suyas.filter(function (i) { return i.motivo_baja && MOTIVOS_RESERVADOS.indexOf(i.motivo_baja) < 0; });
    conMotivo.forEach(function (i) { i.motivo_baja = ''; });
    actualizarFilas_(HOJAS.INSCRIPCIONES, conMotivo);
    const conObs = leerTabla_(HOJAS.ASISTENCIA).filter(function (a) { return a.observaciones && normalizarId_(a.usuario_id) === id; });
    conObs.forEach(function (a) { a.observaciones = ''; });
    actualizarFilas_(HOJAS.ASISTENCIA, conObs);
    cerrarEspera_('', [id], 'Datos borrados');
    const hablado = leerSiExiste_(HOJAS.SEGUIMIENTO).filter(function (s) { return normalizarId_(s.usuario_id) === id; });
    hablado.forEach(function (s) { s.motivo = ''; s.nota = ''; });
    actualizarFilas_(HOJAS.SEGUIMIENTO, hablado);
    if (existeHoja_(HOJAS.CAMBIOS)) {
      const cambios = leerTabla_(HOJAS.CAMBIOS).filter(function (c) {
        return c.usuario_id === id && (c.accion === CAMBIO.USUARIO || c.accion === CAMBIO.BAJA) && (c.antes || c.despues);
      });
      cambios.forEach(function (c) { c.antes = ''; c.despues = ''; });
      actualizarFilas_(HOJAS.CAMBIOS, cambios);
    }
    apuntarCambios_(monitora, [{ accion: CAMBIO.BORRADO, usuario_id: id }]);
    return { usuario_id: id };
  });
}
