/**
 * Curso.gs — Cierre de un curso y preparación del siguiente (26-dic-2026). Solo admin.
 * - Cerrar: lo de un curso cerrado solo lo cambia el admin, para que la memoria entregada no se mueva.
 * - Preparar el siguiente: los grupos siguen siendo los mismos (así el Historial llega hacia atrás), con su horario nuevo
 *   desde el primer día. A todos se les da la baja «Fin de curso» el último día y a quien sigue, un alta nueva el primero.
 */

/** Una monitora no cambia nada de un curso cerrado. El admin sí (el cliente le avisa antes). */
function comprobarCursoAbierto_(monitora, fecha) {
  const cerrado = config_().cerradoHasta;
  if (cerrado && fecha && fecha <= cerrado && !esAdmin_(monitora)) {
    throw errorApp_('Ese curso está cerrado (hasta el ' + fechaNumerica_(cerrado) + '). Si hay que corregir algo, pídeselo a la persona administradora.');
  }
}

function guardarClaveConfig_(clave, valor) {
  const f = leerTabla_(HOJAS.CONFIG).find(function (x) { return x.clave === clave; });
  if (f) { f.valor = valor; actualizarFilas_(HOJAS.CONFIG, [f]); } else anadirFilas_(HOJAS.CONFIG, [{ clave: clave, valor: valor }]);
}

/** Un motivo que pone la app tiene que estar en la lista, o la hoja no deja escribirlo. */
function ponerMotivo_(motivo) {
  if (valoresLista_(LISTA_MOTIVO_BAJA).indexOf(motivo) >= 0) return;
  anadirFilas_(HOJAS.LISTAS, [{ lista: LISTA_MOTIVO_BAJA, valor: motivo }]);
  aplicarValidacionesListas_(libro_());
}

/** cerrar = false lo vuelve a abrir. */
function cerrarCurso_(monitora, cerrar) {
  comprobarAdmin_(monitora);
  return conBloqueo_(function () {
    const cfg = config_();
    if (cerrar && (!cfg.fin || hoy_() <= cfg.fin)) throw errorApp_('El curso se puede cerrar cuando haya terminado.');
    guardarClaveConfig_(CLAVES_CONFIG.CERRADO, cerrar ? textoAFecha_(cfg.fin) : '');
    apuntarCambios_(monitora, [{ accion: CAMBIO.CURSO, fecha: cerrar ? cfg.fin : cfg.cerradoHasta, despues: cerrar ? 'Curso cerrado' : 'Curso abierto otra vez' }]);
    return { cerradoHasta: cerrar ? cfg.fin : '' };
  });
}

// ---------- Preparar el curso siguiente ----------

/** «2026-2027» → «2027-2028». */
function cursoSiguiente_(curso) {
  return String(curso || '').replace(/\d{4}|\d{2}(?!\d)/g, function (n) { return String(Number(n) + 1); });
}

function unAnioDespues_(fecha) {
  const f = (Number(fecha.substring(0, 4)) + 1) + fecha.substring(4);
  return esFechaValida_(f) ? f : fecha.substring(0, 4) * 1 + 1 + '-02-28';
}

/** Último día de cada grupo en el curso que acaba: el fin de curso o su última lista, si es posterior. */
function ultimoDiaCurso_(fin) {
  const ultimas = {};
  leerTabla_(HOJAS.SESIONES).forEach(function (s) { if (s.fecha > fin && s.fecha > (ultimas[s.grupo_id] || '')) ultimas[s.grupo_id] = s.fecha; });
  return function (grupoId) { return ultimas[grupoId] || fin; };
}

/** Inscripciones que siguen vivas al acabar el curso, por grupo. Las que ya empiezan después no se tocan. */
function inscripcionesAlFinal_(ultimoDia) {
  const porGrupo = {};
  leerTabla_(HOJAS.INSCRIPCIONES).forEach(function (i) {
    const u = ultimoDia(i.grupo_id);
    if (i.fecha_alta <= u && (!i.fecha_baja || i.fecha_baja > u)) (porGrupo[i.grupo_id] = porGrupo[i.grupo_id] || []).push(i);
  });
  return porGrupo;
}

/** Lo que enseña la pantalla: el curso que viene ya propuesto y cada grupo activo con su gente. */
function datosRenovar_(monitora) {
  comprobarAdmin_(monitora);
  const cfg = config_();
  const puede = !!cfg.fin && hoy_() > cfg.fin;
  const r = { puede: puede, fin: cfg.fin, curso: cfg.curso, propuesta: null, grupos: [] };
  if (!puede) return r;
  r.propuesta = { curso: cursoSiguiente_(cfg.curso), inicio: cfg.inicio ? unAnioDespues_(cfg.inicio) : '', fin: unAnioDespues_(cfg.fin) };
  const talleres = talleresPorId_();
  const usuarios = usuariosPorId_();
  const porGrupo = inscripcionesAlFinal_(ultimoDiaCurso_(cfg.fin));
  const tipos = tiposEstado_();
  const ultimas = {};
  asistenciaQueCuenta_().forEach(function (a) {
    if (!tipos[a.estado] || tipos[a.estado].tipo !== TIPO_ESTADO.PRESENTE) return;
    const k = a.grupo_id + '|' + normalizarId_(a.usuario_id);
    if (a.fecha > (ultimas[k] || '')) ultimas[k] = a.fecha;
  });
  r.grupos = leerTabla_(HOJAS.GRUPOS).filter(function (g) { return g.grupo_id && g.activo !== NO; }).map(function (g) {
    return {
      grupo_id: g.grupo_id, nombre: g.nombre || g.grupo_id, taller: nombreTaller_(g, talleres),
      dias: diasDeGrupo_(g).join(','), hora: g.hora, monitoras: g.monitoras,
      usuarios: (porGrupo[g.grupo_id] || []).map(function (i) {
        const id = normalizarId_(i.usuario_id);
        return { usuario_id: id, nombre: (usuarios[id] || {}).nombre || '(ID ' + id + ')', ultima: ultimas[g.grupo_id + '|' + id] || '' };
      }).sort(compararNombres_)
    };
  }).sort(function (a, b) { return (a.taller + a.nombre).localeCompare(b.taller + b.nombre, 'es'); });
  return r;
}

/**
 * Empieza el curso siguiente. datos: { curso, inicio, fin, grupos: [{ grupo_id, sigue, dias: ['L'], hora, monitoras,
 * usuarios: [los que siguen], vistos: [los que se veían] }] }. Van todos los grupos activos. Se hace una copia de
 * seguridad antes: esto no tiene «Deshacer». El curso que acaba queda cerrado.
 */
function renovarCurso_(monitora, datos) {
  comprobarAdmin_(monitora);
  datos = datos || {};
  const curso = String(datos.curso || '').trim();
  if (!curso) throw errorApp_('Escribe los años del curso nuevo.');
  comprobarFecha_(datos.inicio, 'de inicio de curso');
  comprobarFecha_(datos.fin, 'de fin de curso');
  const cfgAntes = config_();
  if (!cfgAntes.fin || hoy_() <= cfgAntes.fin) throw errorApp_('El curso siguiente se prepara cuando haya terminado este.');
  if (datos.inicio <= cfgAntes.fin) throw errorApp_('El curso nuevo tiene que empezar después del ' + fechaNumerica_(cfgAntes.fin) + '.');
  if (datos.fin <= datos.inicio) throw errorApp_('El fin de curso no puede ser anterior al inicio.');
  const t2 = trimestrePorDefecto_(datos.inicio, 'TRIMESTRE2');
  const t3 = trimestrePorDefecto_(datos.inicio, 'TRIMESTRE3');
  if (!(datos.inicio < t2 && t2 < t3 && t3 <= datos.fin)) throw errorApp_('Revisa las fechas: el curso nuevo tiene que durar al menos hasta el tercer trimestre (' + fechaNumerica_(t3) + ').');
  const elegidos = {};
  (Array.isArray(datos.grupos) ? datos.grupos : []).forEach(function (g) {
    if (!g || !g.grupo_id) return;
    const actual = grupoPorId_(g.grupo_id);
    elegidos[g.grupo_id] = { g: g, v: g.sigue && actual ? validarGrupo_(monitora, { nombre: actual.nombre, dias: g.dias, hora: g.hora, monitoras: g.monitoras }) : null };
  });
  if (!Object.keys(elegidos).some(function (k) { return elegidos[k].v; })) throw errorApp_('Elige al menos un grupo que siga.');

  try { hacerCopia_(); } catch (e) {
    console.error('Copia antes de renovar: ' + e);
    throw errorApp_('No se ha podido hacer la copia de seguridad de antes, así que no se ha cambiado nada. Inténtalo más tarde.');
  }

  return conBloqueo_(function () {
    const cfg = config_();
    if (cfg.fin !== cfgAntes.fin) throw errorApp_('Alguien ha cambiado el curso mientras tanto. Vuelve a abrir la pantalla.');
    const ultimoDia = ultimoDiaCurso_(cfg.fin);
    const porGrupo = inscripcionesAlFinal_(ultimoDia);
    const activos = leerTabla_(HOJAS.GRUPOS).filter(function (g) { return g.grupo_id && g.activo !== NO; });
    const bajas = [];
    const altas = [];
    const res = { siguen: 0, noSiguen: 0, personas: 0, personasNo: 0 };
    const usuarios = usuariosPorId_();
    activos.forEach(function (g) {
      const e = elegidos[g.grupo_id];
      const suyas = porGrupo[g.grupo_id] || [];
      const vistos = e && Array.isArray(e.g.vistos) ? e.g.vistos.map(normalizarId_) : [];
      if (!e || suyas.length !== vistos.length || suyas.some(function (i) { return vistos.indexOf(normalizarId_(i.usuario_id)) < 0; })) {
        throw errorApp_('Los grupos o sus inscritos han cambiado mientras los revisabas. Vuelve a abrir la pantalla: lo que habías elegido se conserva.');
      }
      if (datos.inicio <= ultimoDia(g.grupo_id)) throw errorApp_('«' + (g.nombre || g.grupo_id) + '» tiene una lista del ' + fechaNumerica_(ultimoDia(g.grupo_id)) + ': el curso nuevo tiene que empezar después.');
      const siguen = {};
      if (e.v) (e.g.usuarios || []).forEach(function (id) { siguen[normalizarId_(id)] = true; });
      suyas.forEach(function (i) {
        const id = normalizarId_(i.usuario_id);
        i.fecha_baja = ultimoDia(g.grupo_id);
        i.motivo_baja = MOTIVO_FIN_CURSO;
        bajas.push(i);
        if (!siguen[id] || !usuarios[id] || usuarios[id].nombre === NOMBRE_BORRADO) { res.personasNo++; return; }
        res.personas++;
        // Si ya tenía otra inscripción para el curso nuevo, no se repite.
        if (haySolape_(id, g.grupo_id, datos.inicio, i.inscripcion_id)) return;
        altas.push({ inscripcion_id: nuevoId_(), usuario_id: id, grupo_id: g.grupo_id, fecha_alta: datos.inicio, fecha_baja: '', motivo_baja: '' });
      });
      if (e.v) {
        const campos = { dias: e.v.dias.join(','), hora: e.v.hora, monitoras: e.v.correos.join(','), curso: curso };
        if (!mismoHorario_(g, campos)) campos.horarios_antes = cambiarHorario_(g, campos.dias, campos.hora, datos.inicio);
        Object.assign(g, campos);
        res.siguen++;
      } else {
        g.activo = NO;
        res.noSiguen++;
      }
    });
    ponerMotivo_(MOTIVO_FIN_CURSO);
    completarCabeceras_(hoja_(HOJAS.GRUPOS), HOJAS.GRUPOS);
    actualizarFilas_(HOJAS.INSCRIPCIONES, bajas);
    anadirFilas_(HOJAS.INSCRIPCIONES, altas);
    actualizarFilas_(HOJAS.GRUPOS, activos);
    guardarClaveConfig_(CLAVES_CONFIG.CURSO, curso);
    guardarClaveConfig_(CLAVES_CONFIG.INICIO, textoAFecha_(datos.inicio));
    guardarClaveConfig_(CLAVES_CONFIG.FIN, textoAFecha_(datos.fin));
    guardarClaveConfig_(CLAVES_CONFIG.TRIMESTRE2, textoAFecha_(t2));
    guardarClaveConfig_(CLAVES_CONFIG.TRIMESTRE3, textoAFecha_(t3));
    guardarClaveConfig_(CLAVES_CONFIG.CERRADO, textoAFecha_(cfg.fin));
    apuntarCambios_(monitora, [{ accion: CAMBIO.CURSO, fecha: datos.inicio, antes: 'Curso: ' + cfg.curso,
      despues: 'Curso: ' + curso + ' (' + res.siguen + ' grupos y ' + res.personas + ' inscripciones siguen)' }]);
    return res;
  });
}
