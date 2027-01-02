/**
 * Admin.gs — Pestañas «Gestión» y «Configuración» de la app (separadas el 6-nov-2026).
 * - Gestión, para todas: grupos y talleres, usuarios y días libres. Cada monitora, con lo suyo (sus grupos, los
 *   usuarios de sus grupos y los días libres de sus grupos); el admin, todo.
 * - Configuración, solo admin: curso y trimestres, periodos no lectivos (días libres de todos los grupos), estados,
 *   listas y monitoras con sus claves.
 * Así casi nunca hace falta tocar la hoja de cálculo a mano.
 * Este archivo solo define funciones (nada a nivel superior que dependa de otros archivos).
 */

function comprobarAdmin_(monitora) {
  if (monitora.rol !== ROL.ADMIN) throw errorApp_('Solo la persona administradora puede hacer esto.');
}

/** Texto en mayúsculas, sin tildes y con guiones: «Yoga silla» → «YOGA-SILLA». */
function aIdentificador_(texto) {
  return sinTildes_(texto).replace(/[^A-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').substring(0, 30) || 'GRUPO';
}

/** Identificador que no esté ya en la lista (añade -2, -3… si hace falta). */
function identificadorLibre_(base, existentes) {
  let id = base;
  for (let n = 2; existentes.indexOf(id) >= 0; n++) id = base + '-' + n;
  return id;
}

function ordenarDias_(dias) {
  return ORDEN_DIAS.filter(function (d) { return dias.indexOf(d) >= 0; });
}

function esAdmin_(monitora) {
  return monitora.rol === ROL.ADMIN;
}

/**
 * Usuarios «de» una monitora: los que tienen o han tenido alguna inscripción en uno de sus grupos.
 * Son los únicos de los que ve la ficha y el teléfono y cuyos datos puede cambiar (regla 9). Devuelve un mapa
 * { usuario_id: true }, o null si es admin (lo ve todo).
 */
function usuariosDeMonitora_(monitora) {
  if (esAdmin_(monitora)) return null;
  const suyos = {};
  leerTabla_(HOJAS.GRUPOS).forEach(function (g) { if (g.grupo_id && puedeGrupo_(monitora, g)) suyos[g.grupo_id] = true; });
  const mapa = {};
  leerTabla_(HOJAS.INSCRIPCIONES).forEach(function (i) { if (suyos[i.grupo_id]) mapa[normalizarId_(i.usuario_id)] = true; });
  return mapa;
}

/**
 * Motivo por el que un usuario no se puede marcar como inactivo, o '' (26-dic-2026): si sigue en un grupo activo seguiría
 * saliendo en sus listas, así que antes hay que darle de baja.
 */
function motivoSigueInscrito_(monitora, usuarioId) {
  const hoy = hoy_();
  const grupos = {};
  leerTabla_(HOJAS.GRUPOS).forEach(function (g) { grupos[g.grupo_id] = g; });
  const suyas = leerTabla_(HOJAS.INSCRIPCIONES).filter(function (i) {
    const g = grupos[i.grupo_id];
    return normalizarId_(i.usuario_id) === usuarioId && g && g.activo !== NO && (!i.fecha_baja || i.fecha_baja > hoy);
  });
  if (!suyas.length) return '';
  const visibles = suyas.filter(function (i) { return puedeGrupo_(monitora, grupos[i.grupo_id]); });
  return visibles.length ? 'Sigue inscrito en ' + visibles.map(function (i) { return '«' + (grupos[i.grupo_id].nombre || i.grupo_id) + '»'; }).join(' y ')
    : 'Sigue inscrito en un grupo de otra monitora';
}

function comprobarUsuarioDeMonitora_(monitora, usuarioId) {
  const suyos = usuariosDeMonitora_(monitora);
  if (suyos && !suyos[usuarioId]) throw errorApp_('Este usuario no está en ninguno de tus grupos.');
}

/** Días libres para el cliente, por fecha. */
function diasParaCliente_(filas) {
  return filas
    .filter(function (d) { return esFechaValida_(d.fecha); })
    .map(function (d) { return { fecha: d.fecha, tipo: d.tipo, descripcion: d.descripcion, grupo_id: d.grupo_id || '' }; })
    .sort(function (a, b) { return a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0; });
}

// ---------- Datos de la pestaña Gestión (todas, cada una con lo suyo) ----------

/** Día en que contar inscritos: hoy o, antes de que empiece el curso, su primer día. */
function diaDeInscritos_() {
  const inicio = config_().inicio;
  return inicio && hoy_() < inicio ? inicio : hoy_();
}

function datosGestion_(monitora) {
  const dia = diaDeInscritos_();
  const talleres = talleresPorId_();
  const admin = esAdmin_(monitora);
  const grupos = leerTabla_(HOJAS.GRUPOS).filter(function (g) { return g.grupo_id && puedeGrupo_(monitora, g); });
  const suyos = {};
  grupos.forEach(function (g) { suyos[g.grupo_id] = true; });
  const datos = {
    grupos: grupos.map(function (g) {
      return Object.assign(grupoParaCliente_(g, talleres), {
        // Último horario (puede empezar más adelante) y los anteriores, para el formulario del grupo.
        ultimoHorario: { dias: diasDeGrupo_(g).join(','), hora: g.hora }, horariosAntes: horariosAntes_(g),
        monitoras: g.monitoras, curso: g.curso, activo: g.activo !== NO,
        inscritos: inscritosEn_(g.grupo_id, dia).length,
        enEspera: esperaDe_(g.grupo_id).length,
        sustituciones: admin ? sustitucionesParaCliente_(g.grupo_id) : []
      });
    }).sort(function (a, b) { return (a.taller + a.nombre).localeCompare(b.taller + b.nombre, 'es'); }),
    // Todos los talleres, para elegir al crear o editar un grupo (solo nombres).
    talleres: leerTabla_(HOJAS.TALLERES).filter(function (t) { return t.taller_id; }).map(function (t) {
      return { taller_id: t.taller_id, nombre: t.nombre || t.taller_id, activo: t.activo !== NO };
    }).sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); }),
    listas: { tipo_dia: valoresLista_(LISTA_TIPO_DIA) },
    // Los días libres de sus grupos y los de todos los grupos (grupo vacío), que aquí solo se ven: se cambian en
    // Configuración › Periodos no lectivos.
    diasEspeciales: diasParaCliente_(leerTabla_(HOJAS.DIAS_ESPECIALES).filter(function (d) {
      return !d.grupo_id || admin || suyos[d.grupo_id];
    })),
    totalUsuarios: leerTabla_(HOJAS.USUARIOS).filter(function (u) { return u.usuario_id; }).length,
    correo: monitora.email
  };
  // Para las casillas de monitoras del formulario de grupo, que solo ve el admin.
  if (admin) datos.monitoras = monitorasParaCliente_();
  return datos;
}

// ---------- Datos de la pestaña Configuración (solo admin) ----------

function datosConfiguracion_(monitora) {
  comprobarAdmin_(monitora);
  return {
    estados: leerTabla_(HOJAS.ESTADOS).filter(function (e) { return e.codigo; }).map(estadoParaCliente_),
    config: config_(),
    listas: {
      motivo_baja: valoresLista_(LISTA_MOTIVO_BAJA).filter(function (m) { return MOTIVOS_OCULTOS.indexOf(m) < 0; }),
      tipo_dia: valoresLista_(LISTA_TIPO_DIA),
      obs_rapida: valoresLista_(LISTA_OBS_RAPIDA)
    },
    motivoReservado: MOTIVO_CAMBIO_GRUPO,
    copia: estadoCopias_(),
    urlInstalar: URL_INSTALAR,
    periodos: diasParaCliente_(leerTabla_(HOJAS.DIAS_ESPECIALES).filter(function (d) { return !d.grupo_id; })),
    monitoras: monitorasParaCliente_()
  };
}

// ---------- Grupos y talleres ----------

/** Icono y color elegidos de cada taller (vacíos = automáticos): [{ taller_id, nombre, icono, color }]. */
function iconosTalleres_() {
  return leerTabla_(HOJAS.TALLERES).filter(function (t) { return t.taller_id; }).map(function (t) {
    return { taller_id: t.taller_id, nombre: t.nombre || t.taller_id, icono: t.icono || '', color: t.color || '' };
  });
}

/**
 * Cambia el icono y el color de un taller (26-dic-2026). El admin, el de cualquiera; una monitora, el de los talleres
 * en los que tiene algún grupo suyo (no como sustituta). Devuelve la lista entera, como en api_init.
 */
function guardarIconoTaller_(monitora, tallerId, icono, color) {
  icono = String(icono || '');
  color = String(color || '').toLowerCase();
  if (ICONOS_TALLER.indexOf(icono) < 0 || COLORES_TALLER.indexOf(color) < 0) throw errorApp_('Elige un icono y un color de la lista.');
  return conBloqueo_(function () {
    const t = leerTabla_(HOJAS.TALLERES).find(function (x) { return x.taller_id === String(tallerId || ''); });
    if (!t) throw errorApp_('No se encuentra el taller. Vuelve a abrir la pantalla.');
    const suyo = leerTabla_(HOJAS.GRUPOS).some(function (g) {
      return g.taller_id === t.taller_id && correosDeGrupo_(g).indexOf(monitora.email) >= 0;
    });
    if (!esAdmin_(monitora) && !suyo) throw errorApp_('Solo puedes cambiar el icono de los talleres de tus grupos.');
    completarCabeceras_(hoja_(HOJAS.TALLERES), HOJAS.TALLERES);   // hojas de antes del 26-dic-2026
    actualizarFilas_(HOJAS.TALLERES, [Object.assign(t, { icono: icono, color: color })]);
    return iconosTalleres_();
  });
}

/**
 * Crea o modifica un grupo.
 * datos: { grupo_id (vacío = nuevo), nombre, taller_id, taller_nuevo, dias: ['L','X'], hora, monitoras, activo }
 * Si cambian los días o la hora de un grupo, desde = primer día del horario nuevo (hoy, si no viene) o DESDE_SIEMPRE.
 * Una monitora solo modifica sus grupos y no cambia sus monitoras (se conservan las que tenía); el grupo que crea
 * queda a su nombre. El admin, todo.
 */
function guardarGrupo_(monitora, datos) {
  datos = datos || {};
  const v = validarGrupo_(monitora, datos);
  return conBloqueo_(function () { return escribirGrupo_(monitora, datos, v); });
}

/** Comprueba los datos de un grupo antes de guardarlo. Devuelve { nombre, dias, hora, correos, tallerNuevo }. */
function validarGrupo_(monitora, datos) {
  const admin = esAdmin_(monitora);
  const nombre = String(datos.nombre || '').replace(/\s+/g, ' ').trim();
  if (!nombre) throw errorApp_('Escribe el nombre del grupo.');
  const dias = ordenarDias_((datos.dias || []).map(function (d) { return String(d).toUpperCase(); }));
  if (!dias.length) throw errorApp_('Elige al menos un día de clase.');
  const hora = String(datos.hora || '').trim();
  if (hora && !/^\d{1,2}:\d{2}$/.test(hora)) throw errorApp_('La hora debe tener el formato 10:00.');
  const correos = admin ? String(datos.monitoras || '').toLowerCase().split(/[,;\s]+/).filter(Boolean) : [monitora.email];
  if (admin) {
    if (correos.some(function (c) { return c.indexOf('@') < 0; })) throw errorApp_('Revisa los correos de las monitoras: alguno no es válido.');
    // Cada monitora del grupo tiene que estar en la hoja Monitoras (6-nov-2026): si no, no podría entrar a verlo.
    const conocidas = leerTabla_(HOJAS.MONITORAS).map(function (m) { return String(m.email).toLowerCase(); });
    const desconocida = correos.find(function (c) { return conocidas.indexOf(c) < 0; });
    if (desconocida) throw errorApp_(desconocida + ' no está en Configuración › Monitoras. Dala de alta primero.');
    if (!correos.length) correos.push(monitora.email);
  }
  const tallerNuevo = String(datos.taller_nuevo || '').replace(/\s+/g, ' ').trim();
  if (datos.desde && datos.desde !== DESDE_SIEMPRE) comprobarFecha_(datos.desde, 'del cambio de horario');
  const plazas = String(datos.plazas || '').trim();
  if (plazas && !(/^\d+$/.test(plazas) && Number(plazas) >= 1 && Number(plazas) <= MAX_PLAZAS)) throw errorApp_('Las plazas tienen que ser un número entre 1 y ' + MAX_PLAZAS + ' (o vacío, sin límite).');
  return { nombre: nombre, dias: dias, hora: hora, correos: correos, tallerNuevo: tallerNuevo };
}

/**
 * Escribe un grupo ya validado (validarGrupo_). Se llama siempre dentro de un bloqueo (guardarGrupo_ o la
 * importación, que crea varios grupos en el mismo bloqueo). Devuelve { grupo_id }.
 */
function escribirGrupo_(monitora, datos, v) {
  const admin = esAdmin_(monitora);
  const nombre = v.nombre, dias = v.dias, hora = v.hora, correos = v.correos, tallerNuevo = v.tallerNuevo;
  // Taller: uno existente o uno nuevo (si ya existe con ese nombre, se reutiliza).
  let tallerId = String(datos.taller_id || '');
  const talleres = leerTabla_(HOJAS.TALLERES);
  if (tallerNuevo) {
    const igual = talleres.find(function (t) { return sinTildes_(t.nombre) === sinTildes_(tallerNuevo); });
    if (igual) {
      tallerId = igual.taller_id;
    } else {
      tallerId = identificadorLibre_(aIdentificador_(tallerNuevo), talleres.map(function (t) { return t.taller_id; }));
      anadirFilas_(HOJAS.TALLERES, [{ taller_id: tallerId, nombre: tallerNuevo, activo: SI }]);
    }
  } else if (!talleres.some(function (t) { return t.taller_id === tallerId; })) {
    throw errorApp_('Elige el taller o escribe uno nuevo.');
  }

  const grupos = leerTabla_(HOJAS.GRUPOS);
  const repetido = grupos.find(function (g) {
    return g.grupo_id !== datos.grupo_id && g.taller_id === tallerId && g.activo !== NO &&
      sinTildes_(g.nombre) === sinTildes_(nombre);
  });
  if (repetido) throw errorApp_('Ya hay un grupo activo con ese nombre en este taller.');

  const campos = {
    taller_id: tallerId, nombre: nombre, monitoras: correos.join(','), dias: dias.join(','),
    hora: hora, activo: datos.activo === false ? NO : SI
  };
  // La importación y las apps sin actualizar no las mandan: se quedan como estaban.
  if (datos.plazas !== undefined) {
    campos.plazas = String(datos.plazas || '').trim();
    if (campos.plazas) completarCabeceras_(hoja_(HOJAS.GRUPOS), HOJAS.GRUPOS);   // hojas de antes del 26-dic-2026
  }
  if (datos.grupo_id) {
    const g = grupos.find(function (x) { return x.grupo_id === datos.grupo_id; });
    if (!g) throw errorApp_('No se encuentra el grupo. Vuelve a abrir la pantalla.');
    if (!puedeGrupo_(monitora, g)) throw errorApp_('No tienes acceso a este grupo.');
    if (!admin && correosDeGrupo_(g).indexOf(monitora.email) < 0) throw errorApp_('Estás de sustituta en este grupo: sus datos los cambia su monitora o administración.');
    if (!admin) campos.monitoras = g.monitoras;   // la monitora no cambia las monitoras del grupo
    if (!mismoHorario_(g, campos)) {
      campos.horarios_antes = cambiarHorario_(g, campos.dias, campos.hora, datos.desde || hoy_());
      completarCabeceras_(hoja_(HOJAS.GRUPOS), HOJAS.GRUPOS);   // hojas de antes del 19-dic-2026
    }
    const cambios = cambiosDeCampos_({ accion: CAMBIO.GRUPO, grupo_id: g.grupo_id },
      { nombre: 'Nombre', taller_id: 'Taller', dias: 'Días', hora: 'Hora', monitoras: 'Monitoras', activo: 'Activo', plazas: 'Plazas' }, g, campos);
    Object.assign(g, campos);
    actualizarFilas_(HOJAS.GRUPOS, [g]);
    apuntarCambios_(monitora, cambios);
    return { grupo_id: g.grupo_id };
  }
  const id = identificadorLibre_(aIdentificador_(nombre), grupos.map(function (g) { return g.grupo_id; }));
  anadirFilas_(HOJAS.GRUPOS, [Object.assign({ grupo_id: id, curso: config_().curso }, campos)]);
  apuntarCambios_(monitora, [{ accion: CAMBIO.GRUPO, grupo_id: id, despues: 'Grupo nuevo' }]);
  return { grupo_id: id };
}

// ---------- Usuarios ----------

/**
 * Busca usuarios (máx. 100). Una monitora busca entre todos, pero el teléfono solo lo ve (y solo busca por él) en los
 * usuarios de sus grupos; propio dice si puede abrir su ficha.
 */
function usuariosGestion_(monitora, texto) {
  const suyos = usuariosDeMonitora_(monitora);
  const esSuyo = function (id) { return !suyos || !!suyos[id]; };
  const hoy = diaDeInscritos_();
  const gruposActivos = {};
  const inactivos = {};   // los inscritos en un grupo desactivado no cuentan como «con grupo»
  leerTabla_(HOJAS.GRUPOS).forEach(function (g) { if (g.activo === NO) inactivos[g.grupo_id] = true; });
  leerTabla_(HOJAS.INSCRIPCIONES).forEach(function (i) {
    if (!inactivos[i.grupo_id] && i.fecha_alta <= hoy && (!i.fecha_baja || i.fecha_baja >= hoy)) {
      const id = normalizarId_(i.usuario_id);
      gruposActivos[id] = (gruposActivos[id] || 0) + 1;
    }
  });
  const t = sinTildes_(texto).replace(/\s+/g, ' ').trim();
  const tId = t.replace(/\s+/g, '');
  const todos = leerTabla_(HOJAS.USUARIOS).filter(function (u) { return u.usuario_id; });
  const filtrados = !t ? todos : todos.filter(function (u) {
    return normalizarId_(u.usuario_id).indexOf(tId) === 0 || sinTildes_(u.nombre).indexOf(t) >= 0 ||
      (tId.length >= 3 && String(u.telefono).indexOf(tId) >= 0 && esSuyo(normalizarId_(u.usuario_id)));
  });
  const lista = filtrados.map(function (u) {
    const id = normalizarId_(u.usuario_id);
    const propio = esSuyo(id);
    return { usuario_id: id, nombre: u.nombre, telefono: propio ? u.telefono : '', activo: u.activo !== NO,
      grupos: gruposActivos[id] || 0, propio: propio };
  }).sort(compararNombres_);
  return { total: todos.length, encontrados: lista.length, usuarios: lista.slice(0, 100) };
}

/** Ficha de un usuario. Una monitora, solo de los usuarios de sus grupos, y solo con sus grupos. */
function fichaUsuario_(monitora, usuarioId) {
  const id = normalizarId_(usuarioId);
  if (!usuariosPorId_()[id]) throw errorApp_('No existe ningún usuario con el ID ' + id + '.');
  comprobarUsuarioDeMonitora_(monitora, id);
  return fichasDe_(monitora, [id])[0];
}

/** Las fichas de todos los usuarios activos que puede ver, para que la app las tenga ya al abrirlas (27-dic-2026). */
function todasLasFichas_(monitora) {
  const suyos = usuariosDeMonitora_(monitora);
  const usuarios = usuariosPorId_();
  return fichasDe_(monitora, Object.keys(usuarios).filter(function (id) {
    return id && usuarios[id].activo !== NO && (!suyos || suyos[id]);
  }));
}

/** Fichas de esos usuarios (ya comprobado que los puede ver), recorriendo cada hoja una sola vez. */
function fichasDe_(monitora, ids) {
  const hoy = hoy_();
  const usuarios = usuariosPorId_();
  const talleres = talleresPorId_();
  const grupos = {};
  const visibles = {};
  leerTabla_(HOJAS.GRUPOS).forEach(function (g) {
    grupos[g.grupo_id] = g;
    visibles[g.grupo_id] = puedeGrupo_(monitora, g);
  });
  const admin = esAdmin_(monitora);
  const visible = function (grupoId) { return admin || !!visibles[grupoId]; };
  const tipos = tiposEstado_();
  const cfg = config_();

  const datos = {};
  ids.forEach(function (id) { datos[id] = { inscripciones: [], porGrupo: {}, ultima: null, seguimiento: [] }; });

  leerTabla_(HOJAS.INSCRIPCIONES).forEach(function (i) {
    const f = datos[normalizarId_(i.usuario_id)];
    if (!f || !visible(i.grupo_id)) return;
    const g = grupos[i.grupo_id];
    const h = g ? horarioEn_(g, hoy) : { dias: '', hora: '' };
    f.inscripciones.push({
      dias: h.dias, hora: h.hora,
      inscripcion_id: i.inscripcion_id, grupo_id: i.grupo_id,
      grupo: g ? (g.nombre || g.grupo_id) : i.grupo_id, taller: g ? nombreTaller_(g, talleres) : '',
      fecha_alta: i.fecha_alta, fecha_baja: i.fecha_baja, motivo_baja: i.motivo_baja
    });
  });

  // Resumen de asistencia del curso actual, por grupo.
  asistenciaQueCuenta_().forEach(function (a) {   // sin las de sesiones canceladas (regla 5)
    const f = datos[normalizarId_(a.usuario_id)];
    if (!f || !visible(a.grupo_id)) return;
    // Última vez que vino, de cualquier curso
    if (tipos[a.estado] && tipos[a.estado].tipo === TIPO_ESTADO.PRESENTE && (!f.ultima || a.fecha > f.ultima.fecha)) {
      const g = grupos[a.grupo_id];
      f.ultima = { fecha: a.fecha, grupo: g ? (g.nombre || g.grupo_id) : a.grupo };
    }
    if (cfg.inicio && a.fecha < cfg.inicio) return;
    if (cfg.fin && a.fecha > cfg.fin) return;
    const r = f.porGrupo[a.grupo_id] = f.porGrupo[a.grupo_id] || { grupo: a.grupo, taller: a.taller, presentes: 0, ausentes: 0, justificadas: 0, neutros: 0, ultimasFaltas: [] };
    sumarTipo_(r, tipos, a.estado);
    if (tipos[a.estado] && tipos[a.estado].tipo === TIPO_ESTADO.AUSENTE) r.ultimasFaltas.push(a.fecha);
  });

  leerSiExiste_(HOJAS.SEGUIMIENTO).forEach(function (s) {
    const f = datos[normalizarId_(s.usuario_id)];
    if (f && visible(s.grupo_id)) f.seguimiento.unshift(seguimientoParaCliente_(s));   // lo último, primero
  });

  return ids.map(function (id) {
    const f = datos[id];
    const u = usuarios[id];
    return {
      usuario: { usuario_id: id, nombre: u.nombre, telefono: u.telefono, activo: u.activo !== NO },
      inscripciones: f.inscripciones.sort(function (a, b) { return a.fecha_alta < b.fecha_alta ? 1 : -1; }),
      asistencia: Object.keys(f.porGrupo).map(function (k) {
        const r = f.porGrupo[k];
        const g = grupos[k];
        if (g) { r.grupo = g.nombre || k; r.taller = nombreTaller_(g, talleres); }
        r.porcentaje = porcentaje_(r.presentes, r.ausentes);
        r.ultimasFaltas = r.ultimasFaltas.sort().reverse().slice(0, 5);
        return r;
      }),
      ultima: f.ultima,
      seguimiento: f.seguimiento
    };
  });
}

/**
 * Crea (nuevo = true) o modifica un usuario. El ID no se puede cambiar.
 * Una monitora crea cualquiera, pero solo modifica los usuarios de sus grupos.
 */
function guardarUsuario_(monitora, datos, nuevo) {
  datos = datos || {};
  const id = normalizarId_(datos.usuario_id);
  const nombre = normalizarNombre_(datos.nombre);
  if (!id) throw errorApp_('Falta el ID del usuario.');
  if (!nombre) throw errorApp_('Falta el nombre del usuario.');
  const campos = { nombre: nombre, telefono: normalizarTelefono_(datos.telefono), activo: datos.activo === false ? NO : SI };

  return conBloqueo_(function () {
    const existente = usuariosPorId_()[id];
    if (nuevo) {
      if (existente) throw errorApp_('Ya existe un usuario con el ID ' + id + ': ' + existente.nombre + '.');
      if (!datos.crear_aunque_parecido) {
        const parecidos = usuariosParecidos_(id, nombre);
        if (parecidos.length) return { parecidos: parecidos };
      }
      anadirFilas_(HOJAS.USUARIOS, [Object.assign({ usuario_id: id }, campos)]);
    } else {
      if (!existente) throw errorApp_('No se encuentra el usuario. Vuelve a abrir la pantalla.');
      comprobarUsuarioDeMonitora_(monitora, id);
      const sigue = campos.activo === NO && existente.activo !== NO ? motivoSigueInscrito_(monitora, id) : '';
      if (sigue) throw errorApp_(sigue + '. Para marcarlo como inactivo, dale antes de baja.');
      const cambios = cambiosDeCampos_({ accion: CAMBIO.USUARIO, usuario_id: id }, { nombre: 'Nombre', activo: 'Activo' }, existente, campos);
      if (existente.telefono !== campos.telefono) cambios.push({ accion: CAMBIO.USUARIO, usuario_id: id, despues: 'Teléfono cambiado' });
      Object.assign(existente, campos);
      actualizarFilas_(HOJAS.USUARIOS, [existente]);
      apuntarCambios_(monitora, cambios);
    }
    if (nuevo) apuntarCambios_(monitora, [{ accion: CAMBIO.USUARIO_NUEVO, usuario_id: id }]);
    return { usuario_id: id, nombre: nombre };
  });
}

// ---------- Varios usuarios a la vez (9-nov-2026) ----------

/**
 * Selección múltiple de Gestión › Usuarios. ids: los usuario_id elegidos. accion (ACCION_BLOQUE):
 * - inscribir { grupo_id, fecha_alta }: inscribe en el grupo a quien no esté ya en él en esas fechas (si estaba
 *   inactivo, vuelve a activo, como altaUsuario_). La monitora, solo en sus grupos (a cualquier usuario).
 * - baja { fecha_baja, motivo, grupo_id }: da de baja de sus inscripciones abiertas (sin fecha de baja) que hayan
 *   empezado ese día o antes; de un solo grupo si se elige. La monitora, solo de sus grupos.
 * - cambiar { grupo_id, grupo_destino, fecha } (Lista de Altas y bajas, 9-nov-2026): cambio de grupo (regla 8) de
 *   quien sigue en grupo_id: baja el día anterior con «Cambio de grupo» y alta en el destino desde la fecha.
 * - inactivo / activo: cambia el campo activo. Quien sigue en un grupo no pasa a inactivo (motivoSigueInscrito_). La monitora, solo usuarios de sus grupos.
 * Con datos.avisar, una baja o un cambio que deje marcas después del último día no se hace: { posteriores } (como baja_). Si el grupo se
 * llena, { lleno } (como altaUsuario_).
 * Lo que no se puede hacer con alguno no para a los demás: va en saltados, con el motivo.
 * Devuelve { hechos, saltados: [{ usuario_id, nombre, motivo }] }.
 */
function usuariosEnBloque_(monitora, ids, accion, datos) {
  datos = datos || {};
  const vistos = {};
  const lista = (Array.isArray(ids) ? ids : []).map(normalizarId_).filter(function (id) {
    if (!id || vistos[id]) return false;
    vistos[id] = true;
    return true;
  });
  if (!lista.length) throw errorApp_('Elige al menos un usuario.');
  if (lista.length > MAX_USUARIOS_BLOQUE) throw errorApp_('Como mucho ' + MAX_USUARIOS_BLOQUE + ' usuarios a la vez.');
  const acciones = Object.keys(ACCION_BLOQUE).map(function (k) { return ACCION_BLOQUE[k]; });
  if (acciones.indexOf(accion) < 0) throw errorApp_('Acción no válida.');
  if (accion === ACCION_BLOQUE.INSCRIBIR) {
    if (!datos.grupo_id) throw errorApp_('Elige el grupo.');
    comprobarFecha_(datos.fecha_alta, 'de alta');
    comprobarCursoAbierto_(monitora, datos.fecha_alta);
  }
  if (accion === ACCION_BLOQUE.BAJA) {
    comprobarFecha_(datos.fecha_baja, 'de baja');
    comprobarCursoAbierto_(monitora, datos.fecha_baja);
    if (valoresLista_(LISTA_MOTIVO_BAJA).indexOf(datos.motivo) < 0 || MOTIVOS_RESERVADOS.indexOf(datos.motivo) >= 0) {
      throw errorApp_('Elige un motivo de baja de la lista.');
    }
  }
  if (accion === ACCION_BLOQUE.CAMBIAR) {
    if (!datos.grupo_id || !datos.grupo_destino) throw errorApp_('Elige el grupo nuevo.');
    if (datos.grupo_id === datos.grupo_destino) throw errorApp_('El grupo de destino es el mismo que el de origen.');
    comprobarFecha_(datos.fecha, 'del cambio');
    comprobarCursoAbierto_(monitora, sumarDias_(datos.fecha, -1));
  }

  return conBloqueo_(function () {
    const usuarios = usuariosPorId_();
    const saltados = [];
    const saltar = function (id, motivo) {
      saltados.push({ usuario_id: id, nombre: usuarios[id] ? usuarios[id].nombre : '', motivo: motivo });
    };
    const existentes = lista.filter(function (id) {
      if (usuarios[id]) return true;
      saltar(id, 'No existe');
      return false;
    });
    let hechos = 0;
    // Marcas que quedarían después de esas bajas (marcasPosteriores_), para preguntar antes de escribir nada.
    const posterioresDe = function (inscripciones, ultimoDia) {
      if (!datos.avisar) return null;
      const despues = asistenciaQueCuenta_().filter(function (a) { return a.fecha > ultimoDia; });
      const con = inscripciones.map(function (i) { return marcasPosteriores_(i, ultimoDia, despues); }).filter(Boolean);
      if (!con.length) return null;
      return { usuarios: con.length, cuantas: con.reduce(function (s, p) { return s + p.cuantas; }, 0),
        ultima: con.map(function (p) { return p.ultima; }).sort().pop() };
    };

    if (accion === ACCION_BLOQUE.INSCRIBIR) {
      const grupo = grupoPorId_(datos.grupo_id);
      comprobarAccesoGrupo_(monitora, grupo);
      const nuevas = [];
      const reactivados = [];
      existentes.forEach(function (id) {
        if (usuarios[id].nombre === NOMBRE_BORRADO) { saltar(id, 'Sus datos están borrados'); return; }
        if (haySolape_(id, datos.grupo_id, datos.fecha_alta, null)) { saltar(id, 'Ya está en el grupo en esas fechas'); return; }
        nuevas.push({ inscripcion_id: nuevoId_(), usuario_id: id, grupo_id: datos.grupo_id,
          fecha_alta: datos.fecha_alta, fecha_baja: '', motivo_baja: '' });
        const u = usuarios[id];
        if (u.activo === NO) { u.activo = SI; reactivados.push(u); }
      });
      const lleno = datos.avisar ? siSeLlena_(grupo, datos.fecha_alta, nuevas.length) : null;
      if (lleno) return { lleno: lleno };
      anadirFilas_(HOJAS.INSCRIPCIONES, nuevas);
      cerrarEspera_(datos.grupo_id, nuevas.map(function (i) { return i.usuario_id; }), 'Inscrito');
      actualizarFilas_(HOJAS.USUARIOS, reactivados);
      apuntarCambios_(monitora, nuevas.map(function (i) { return { accion: CAMBIO.ALTA, usuario_id: i.usuario_id, grupo_id: i.grupo_id, fecha: i.fecha_alta }; }));
      hechos = nuevas.length;

    } else if (accion === ACCION_BLOQUE.BAJA) {
      if (datos.grupo_id) comprobarAccesoGrupo_(monitora, grupoPorId_(datos.grupo_id));
      const grupos = {};
      leerTabla_(HOJAS.GRUPOS).forEach(function (g) { grupos[g.grupo_id] = g; });
      const elegidos = {};
      existentes.forEach(function (id) { elegidos[id] = { abiertas: 0, posteriores: 0, conBaja: 0 }; });
      const cambiadas = [];
      leerTabla_(HOJAS.INSCRIPCIONES).forEach(function (i) {
        const r = elegidos[normalizarId_(i.usuario_id)];
        if (!r) return;
        if (datos.grupo_id ? i.grupo_id !== datos.grupo_id : !puedeGrupo_(monitora, grupos[i.grupo_id])) return;
        if (i.fecha_baja) { r.conBaja++; return; }
        if (i.fecha_alta > datos.fecha_baja) { r.posteriores++; return; }
        i.fecha_baja = datos.fecha_baja;
        i.motivo_baja = datos.motivo;
        cambiadas.push(i);
        r.abiertas++;
      });
      const posteriores = posterioresDe(cambiadas, datos.fecha_baja);
      if (posteriores) return { posteriores: posteriores };
      actualizarFilas_(HOJAS.INSCRIPCIONES, cambiadas);
      apuntarCambios_(monitora, cambiadas.map(function (i) {
        return { accion: CAMBIO.BAJA, usuario_id: normalizarId_(i.usuario_id), grupo_id: i.grupo_id, fecha: i.fecha_baja, despues: i.motivo_baja };
      }));
      existentes.forEach(function (id) {
        const r = elegidos[id];
        if (r.abiertas) hechos++;
        else if (r.posteriores) saltar(id, 'Su alta es posterior a esa fecha');
        else if (r.conBaja) saltar(id, 'Ya tenía la baja');
        else saltar(id, datos.grupo_id ? 'No está en ese grupo' : esAdmin_(monitora) ? 'No está en ningún grupo' : 'No está en ninguno de tus grupos');
      });

    } else if (accion === ACCION_BLOQUE.CAMBIAR) {
      comprobarAccesoGrupo_(monitora, grupoPorId_(datos.grupo_id));
      const destino = grupoPorId_(datos.grupo_destino);
      if (!destino || destino.activo === NO) throw errorApp_('El grupo de destino no existe o no está activo.');
      const ultimoDia = sumarDias_(datos.fecha, -1);
      const abiertas = {};
      const conBaja = {};
      leerTabla_(HOJAS.INSCRIPCIONES).forEach(function (i) {
        if (i.grupo_id !== datos.grupo_id) return;
        const id = normalizarId_(i.usuario_id);
        if (i.fecha_baja) conBaja[id] = true;
        else abiertas[id] = i;
      });
      const bajas = [];
      const altas = [];
      existentes.forEach(function (id) {
        const insc = abiertas[id];
        if (!insc) { saltar(id, conBaja[id] ? 'Ya tenía la baja' : 'No está en ese grupo'); return; }
        if (ultimoDia < insc.fecha_alta) { saltar(id, 'Su alta es posterior a esa fecha'); return; }
        if (haySolape_(id, destino.grupo_id, datos.fecha, null)) { saltar(id, 'Ya está en el grupo nuevo'); return; }
        insc.fecha_baja = ultimoDia;
        insc.motivo_baja = MOTIVO_CAMBIO_GRUPO;
        bajas.push(insc);
        altas.push({ inscripcion_id: nuevoId_(), usuario_id: id, grupo_id: destino.grupo_id,
          fecha_alta: datos.fecha, fecha_baja: '', motivo_baja: '' });
      });
      const posteriores = posterioresDe(bajas, ultimoDia);
      if (posteriores) return { posteriores: posteriores };
      const lleno = datos.avisar ? siSeLlena_(destino, datos.fecha, altas.length) : null;
      if (lleno) return { lleno: lleno };
      actualizarFilas_(HOJAS.INSCRIPCIONES, bajas);
      anadirFilas_(HOJAS.INSCRIPCIONES, altas);
      cerrarEspera_(destino.grupo_id, altas.map(function (i) { return i.usuario_id; }), 'Inscrito');
      apuntarCambios_(monitora, altas.map(function (i) { return cambioDeGrupo_(i.usuario_id, datos.grupo_id, destino.grupo_id, datos.fecha); }));
      hechos = altas.length;

    } else {
      const activo = accion === ACCION_BLOQUE.ACTIVO ? SI : NO;
      const suyos = usuariosDeMonitora_(monitora);
      const cambiados = [];
      existentes.forEach(function (id) {
        if (suyos && !suyos[id]) { saltar(id, 'No es de tus grupos'); return; }
        const u = usuarios[id];
        if ((u.activo === NO ? NO : SI) !== activo) {
          const sigue = activo === NO ? motivoSigueInscrito_(monitora, id) : '';
          if (sigue) { saltar(id, sigue); return; }
          u.activo = activo;
          cambiados.push(u);
        }
        hechos++;
      });
      actualizarFilas_(HOJAS.USUARIOS, cambiados);
      apuntarCambios_(monitora, cambiados.map(function (u) {
        return { accion: CAMBIO.USUARIO, usuario_id: normalizarId_(u.usuario_id), antes: 'Activo: ' + (activo === SI ? NO : SI), despues: 'Activo: ' + activo };
      }));
    }
    return { hechos: hechos, saltados: saltados };
  });
}

// ---------- Días libres (hoja Dias especiales) ----------

/**
 * Los días de todos los grupos (grupo vacío: periodos no lectivos, en Configuración) son del admin; los de un
 * grupo, del admin y de las monitoras del grupo.
 */
function comprobarDiaDeMonitora_(monitora, grupoId) {
  if (esAdmin_(monitora)) return;
  if (!grupoId) throw errorApp_('Los días libres de todos los grupos solo los cambia la persona administradora.');
  comprobarAccesoGrupo_(monitora, grupoPorId_(grupoId));
}

/**
 * Apunta un día sin clase o un intervalo (vacaciones).
 * datos: { desde, hasta (opcional), tipo, descripcion, grupo_id (vacío = todos) }
 * En un intervalo solo se apuntan los días en que algún grupo afectado tiene clase.
 */
function guardarDiaEspecial_(monitora, datos) {
  datos = datos || {};
  comprobarDiaDeMonitora_(monitora, String(datos.grupo_id || ''));
  const desde = String(datos.desde || '');
  const hasta = String(datos.hasta || '') || desde;
  comprobarFecha_(desde, 'de inicio');
  comprobarFecha_(hasta, 'de fin');
  comprobarCursoAbierto_(monitora, desde);
  if (hasta < desde) throw errorApp_('La fecha final no puede ser anterior a la inicial.');
  const tipo = String(datos.tipo || '');
  if (valoresLista_(LISTA_TIPO_DIA).indexOf(tipo) < 0) throw errorApp_('Elige el tipo de día.');
  const grupoId = String(datos.grupo_id || '');
  const descripcion = String(datos.descripcion || '').trim();

  return conBloqueo_(function () {
    let afectados;
    if (grupoId) {
      const g = grupoPorId_(grupoId);
      if (!g) throw errorApp_('El grupo elegido no existe.');
      afectados = [g];
    } else {
      afectados = leerTabla_(HOJAS.GRUPOS).filter(function (g) { return g.grupo_id && g.activo !== NO; });
    }
    const fechas = [];
    for (let f = desde; f <= hasta; f = sumarDias_(f, 1)) {
      if (fechas.length >= MAX_DIAS_INTERVALO) throw errorApp_('El intervalo es demasiado largo (máximo ' + MAX_DIAS_INTERVALO + ' días).');
      if (desde === hasta || afectados.some(function (g) { return tocaClase_(g, f); })) fechas.push(f);
    }
    if (!fechas.length) throw errorApp_('En esas fechas no hay ninguna clase de los grupos elegidos.');

    const existentes = {};
    leerTabla_(HOJAS.DIAS_ESPECIALES).forEach(function (d) { existentes[d.fecha + '|' + d.grupo_id] = d; });
    const actualizar = [];
    const nuevas = [];
    fechas.forEach(function (f) {
      const fila = { fecha: f, tipo: tipo, descripcion: descripcion, grupo_id: grupoId };
      const e = existentes[f + '|' + grupoId];
      if (e) { fila._fila = e._fila; actualizar.push(fila); } else nuevas.push(fila);
    });
    actualizarFilas_(HOJAS.DIAS_ESPECIALES, actualizar);
    anadirFilas_(HOJAS.DIAS_ESPECIALES, nuevas);
    apuntarCambios_(monitora, [{ accion: CAMBIO.DIA, grupo_id: grupoId, fecha: desde, despues: tipo + (hasta > desde ? ' hasta el ' + fechaLegible_(hasta) : '') }]);
    return { dias: fechas.length };
  });
}

function borrarDiaEspecial_(monitora, fecha, grupoId) {
  comprobarDiaDeMonitora_(monitora, String(grupoId || ''));
  comprobarFecha_(fecha, 'del día');
  comprobarCursoAbierto_(monitora, fecha);
  return conBloqueo_(function () {
    const filas = leerTabla_(HOJAS.DIAS_ESPECIALES)
      .filter(function (d) { return d.fecha === fecha && String(d.grupo_id || '') === String(grupoId || ''); })
      .map(function (d) { return d._fila; });
    borrarFilas_(HOJAS.DIAS_ESPECIALES, filas);
    if (filas.length) apuntarCambios_(monitora, [{ accion: CAMBIO.DIA, grupo_id: String(grupoId || ''), fecha: fecha, antes: 'Día libre', despues: 'Quitado' }]);
    return { borrados: filas.length };
  });
}

// ---------- Estados de asistencia ----------

/** Crea (nuevo = true) o modifica un estado. datos: { codigo, etiqueta, letra, tipo, color, activo } */
function guardarEstado_(monitora, datos, nuevo) {
  comprobarAdmin_(monitora);
  datos = datos || {};
  const codigo = String(datos.codigo || '').trim().toUpperCase();
  const etiqueta = String(datos.etiqueta || '').trim();
  const letra = String(datos.letra || '').trim().toUpperCase();
  const tipo = String(datos.tipo || '');
  const color = String(datos.color || '').trim();
  if (!/^[A-Z0-9]{1,6}$/.test(codigo)) throw errorApp_('El código debe tener de 1 a 6 letras o números, sin espacios.');
  if (!etiqueta) throw errorApp_('Escribe el nombre del estado.');
  if (!/^[A-Z0-9ÑÁÉÍÓÚ·-]{1,2}$/.test(letra)) throw errorApp_('La letra del historial debe tener 1 o 2 caracteres.');
  if (TIPOS_ESTADO_VALIDOS.indexOf(tipo) < 0) throw errorApp_('Elige cómo cuenta el estado.');
  if (codigo === ESTADO_JUSTIFICADA && tipo === TIPO_ESTADO.AUSENTE) {
    throw errorApp_('«' + etiqueta + '» va siempre aparte de las faltas. Elige otra forma de contar.');
  }
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) throw errorApp_('El color no es válido.');
  const activo = datos.activo === false ? NO : SI;
  if (codigo === ESTADO_POR_DEFECTO && activo === NO) {
    throw errorApp_('Este es el estado con el que empieza cada pase de lista; no se puede desactivar.');
  }

  return conBloqueo_(function () {
    completarCabeceras_(hoja_(HOJAS.ESTADOS), HOJAS.ESTADOS);
    if (tipo === TIPO_ESTADO.JUSTIFICADO) aplicarValidacionTipoEstado_(libro_());
    const campos = { etiqueta: etiqueta, letra: letra, tipo: tipo, color: color, activo: activo };
    const existente = leerTabla_(HOJAS.ESTADOS).find(function (e) { return e.codigo === codigo; });
    if (nuevo) {
      if (existente) throw errorApp_('Ya existe un estado con el código ' + codigo + '.');
      anadirFilas_(HOJAS.ESTADOS, [Object.assign({ codigo: codigo }, campos)]);
    } else {
      if (!existente) throw errorApp_('No se encuentra el estado. Vuelve a abrir la pantalla.');
      const cambios = cambiosDeCampos_({ accion: CAMBIO.ESTADO }, { etiqueta: 'Nombre', tipo: 'Cuenta como', activo: 'Activo' },
        Object.assign({}, existente, { tipo: tipoEstado_(existente) }), campos);
      cambios.forEach(function (c) { c.antes = existente.etiqueta + ' · ' + c.antes; });
      Object.assign(existente, campos);
      actualizarFilas_(HOJAS.ESTADOS, [existente]);
      apuntarCambios_(monitora, cambios);
    }
    if (nuevo) apuntarCambios_(monitora, [{ accion: CAMBIO.ESTADO, despues: 'Estado nuevo: ' + etiqueta }]);
    return { codigo: codigo };
  });
}

// ---------- Curso ----------

/** datos: { curso, inicio, fin, trimestre2, trimestre3, diasPendientes, faltasAviso } */
function guardarConfig_(monitora, datos) {
  comprobarAdmin_(monitora);
  datos = datos || {};
  const curso = String(datos.curso || '').trim();
  if (!curso) throw errorApp_('Escribe los años del curso (por ejemplo 2026-2027).');
  comprobarFecha_(datos.inicio, 'de inicio de curso');
  comprobarFecha_(datos.fin, 'de fin de curso');
  if (datos.fin < datos.inicio) throw errorApp_('El fin de curso no puede ser anterior al inicio.');
  // Inicio del 2.º y del 3.º trimestre (6-nov-2026): dentro del curso y en orden.
  comprobarFecha_(datos.trimestre2, 'de inicio del 2.º trimestre');
  comprobarFecha_(datos.trimestre3, 'de inicio del 3.º trimestre');
  if (!(datos.inicio < datos.trimestre2 && datos.trimestre2 < datos.trimestre3 && datos.trimestre3 <= datos.fin)) {
    throw errorApp_('Los trimestres tienen que empezar dentro del curso y en orden: inicio de curso, 2.º trimestre, 3.º trimestre, fin de curso.');
  }
  const dias = parseInt(datos.diasPendientes, 10);
  if (!(dias >= 1 && dias <= 60)) throw errorApp_('Los días de pendientes deben estar entre 1 y 60.');
  const faltas = parseInt(datos.faltasAviso, 10);
  if (!(faltas >= 2 && faltas <= 20)) throw errorApp_('Las faltas para avisar deben estar entre 2 y 20.');

  const valores = {};
  valores[CLAVES_CONFIG.CURSO] = curso;
  valores[CLAVES_CONFIG.INICIO] = textoAFecha_(datos.inicio);
  valores[CLAVES_CONFIG.FIN] = textoAFecha_(datos.fin);
  valores[CLAVES_CONFIG.TRIMESTRE2] = textoAFecha_(datos.trimestre2);
  valores[CLAVES_CONFIG.TRIMESTRE3] = textoAFecha_(datos.trimestre3);
  valores[CLAVES_CONFIG.DIAS_PENDIENTES] = String(dias);
  valores[CLAVES_CONFIG.FALTAS_AVISO] = String(faltas);

  return conBloqueo_(function () {
    const filas = leerTabla_(HOJAS.CONFIG);
    const cfg = config_();
    // Cambiar solo las fechas dejaría los grupos con la gente y las listas del curso anterior.
    if (cfg.fin && datos.inicio > cfg.fin && leerTabla_(HOJAS.INSCRIPCIONES).some(function (i) { return !i.fecha_baja && i.fecha_alta <= cfg.fin; })) {
      throw errorApp_('Para empezar otro curso usa «Preparar el curso siguiente», más abajo: así se renuevan también los grupos.');
    }
    const cambios = cambiosDeCampos_({ accion: CAMBIO.CURSO }, { curso: 'Curso', inicio: 'Inicio', fin: 'Fin', trimestre2: '2.º trimestre',
      trimestre3: '3.º trimestre', diasPendientes: 'Días de pendientes', faltasAviso: 'Faltas para avisar' }, cfg,
      Object.assign({}, datos, { curso: curso, diasPendientes: dias, faltasAviso: faltas }));
    const actualizar = [];
    const nuevas = [];
    Object.keys(valores).forEach(function (clave) {
      const f = filas.find(function (x) { return x.clave === clave; });
      if (f) { f.valor = valores[clave]; actualizar.push(f); } else nuevas.push({ clave: clave, valor: valores[clave] });
    });
    actualizarFilas_(HOJAS.CONFIG, actualizar);
    anadirFilas_(HOJAS.CONFIG, nuevas);
    apuntarCambios_(monitora, cambios);
    return { ok: true };
  });
}

// ---------- Listas ----------

/** Sustituye todos los valores de una lista editable. */
function guardarLista_(monitora, lista, valores) {
  comprobarAdmin_(monitora);
  if (LISTAS_EDITABLES.indexOf(lista) < 0) throw errorApp_('Esa lista no se puede modificar.');
  const limpios = [];
  (valores || []).forEach(function (v) {
    const t = String(v || '').replace(/\s+/g, ' ').trim();
    if (t && limpios.indexOf(t) < 0) limpios.push(t);
  });
  if (lista === LISTA_MOTIVO_BAJA && limpios.indexOf(MOTIVO_CAMBIO_GRUPO) < 0) limpios.unshift(MOTIVO_CAMBIO_GRUPO);
  // Los que solo pone la app no se enseñan, pero si ya se han usado tienen que seguir en la lista (validación de la hoja).
  if (lista === LISTA_MOTIVO_BAJA) {
    const antes = valoresLista_(lista);
    MOTIVOS_OCULTOS.forEach(function (m) { if (limpios.indexOf(m) < 0 && antes.indexOf(m) >= 0) limpios.push(m); });
  }
  if (!limpios.length) throw errorApp_('La lista no puede quedar vacía.');

  return conBloqueo_(function () {
    const filas = leerTabla_(HOJAS.LISTAS).filter(function (l) { return l.lista === lista; }).map(function (l) { return l._fila; });
    borrarFilas_(HOJAS.LISTAS, filas);
    anadirFilas_(HOJAS.LISTAS, limpios.map(function (v) { return { lista: lista, valor: v }; }));
    aplicarValidacionesListas_(libro_());
    apuntarCambios_(monitora, [{ accion: CAMBIO.LISTA, despues: { motivo_baja: 'Motivos de baja', tipo_dia: 'Tipos de día libre', obs_rapida: 'Observaciones rápidas' }[lista] || lista }]);
    return { valores: limpios };
  });
}

// ---------- Monitoras y su acceso a la app (6-nov-2026; con la cuenta de Google desde el 6-dic-2026) ----------
// La monitora se identifica por su correo de Google (está en Grupos.monitoras) y entra en la app instalable con esa
// cuenta (Auth.gs). Quien intenta entrar sin acceso queda apuntada como solicitud (activa = NO, solicitada = fecha).

/**
 * Monitoras para Gestión y Configuración: { email, nombre, rol, activa, solicitada, ultimoAcceso, propietaria
 * (administradora fija: siempre admin y activa), grupos, sesiones: [{ aparato, creada, ultimo_uso, actual }] }.
 */
function monitorasParaCliente_() {
  const grupos = leerTabla_(HOJAS.GRUPOS).filter(function (g) { return g.grupo_id && g.activo !== NO; });
  const accesos = existeHoja_(HOJAS.ACCESOS) ? leerTabla_(HOJAS.ACCESOS) : [];
  return leerTabla_(HOJAS.MONITORAS).filter(function (m) { return m.email; }).map(function (m) {
    const email = String(m.email).toLowerCase();
    const fija = esAdminFijo_(email);
    return {
      email: email, nombre: m.nombre || '', rol: m.rol === ROL.ADMIN || fija ? ROL.ADMIN : ROL.MONITORA,
      activa: m.activa === SI || fija, solicitada: m.activa === SI ? '' : m.solicitada || '', ultimoAcceso: m.ultimo_acceso || '',
      propietaria: fija,
      grupos: grupos.filter(function (g) { return correosDeGrupo_(g).indexOf(email) >= 0; }).length,
      sesiones: sesionesDe_(email, accesos)
    };
  }).sort(function (a, b) { return (a.nombre || a.email).localeCompare(b.nombre || b.email, 'es'); });
}

/**
 * Crea o modifica una monitora. datos: { email, nombre, rol, activa }.
 * El correo es su identificador (está en Grupos.monitoras): no se cambia después.
 * Desactivarla cierra sus sesiones en todos los aparatos. Al darle acceso (crearla activa, o pasar de desactivada a
 * activa) le llega un correo; devuelve { email, sesionesCerradas, avisada }.
 */
function guardarMonitora_(monitora, datos, nuevo) {
  comprobarAdmin_(monitora);
  datos = datos || {};
  const email = String(datos.email || '').trim().toLowerCase();
  const nombre = String(datos.nombre || '').replace(/\s+/g, ' ').trim();
  if (!/^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+$/.test(email)) throw errorApp_('Escribe un correo como nombre@gmail.com.');
  if (!nombre) throw errorApp_('Escribe el nombre de la monitora.');
  const rol = datos.rol === ROL.ADMIN ? ROL.ADMIN : ROL.MONITORA;
  const activa = datos.activa === false ? NO : SI;
  if (esAdminFijo_(email) && (rol !== ROL.ADMIN || activa === NO)) {
    throw errorApp_('Es una cuenta de administración fija: siempre es administración y está activa.');
  }
  const r = conBloqueo_(function () {
    completarCabeceras_(hoja_(HOJAS.MONITORAS), HOJAS.MONITORAS);
    const existente = leerTabla_(HOJAS.MONITORAS).find(function (m) { return String(m.email).toLowerCase() === email; });
    let cerradas = 0;
    let darAcceso = false;
    let cambios = [{ accion: CAMBIO.MONITORA, despues: 'Nueva: ' + email }];
    if (nuevo) {
      if (existente) throw errorApp_('Ya hay una monitora con el correo ' + email + '.');
      anadirFilas_(HOJAS.MONITORAS, [{ email: email, nombre: nombre, rol: rol, activa: activa, solicitada: '' }]);
      darAcceso = activa === SI;
    } else {
      if (!existente) throw errorApp_('No se encuentra la monitora. Vuelve a abrir la pantalla.');
      darAcceso = activa === SI && existente.activa !== SI;
      cambios = cambiosDeCampos_({ accion: CAMBIO.MONITORA }, { nombre: 'Nombre', rol: 'Rol', activa: 'Activa' }, existente, { nombre: nombre, rol: rol, activa: activa });
      cambios.forEach(function (c) { c.antes = email + ' · ' + c.antes; });
      Object.assign(existente, { nombre: nombre, rol: rol, activa: activa });
      if (activa === SI) existente.solicitada = '';
      actualizarFilas_(HOJAS.MONITORAS, [existente]);
      if (activa === NO) cerradas = cerrarSesiones_(email, '');
    }
    apuntarCambios_(monitora, cambios);
    return { email: email, sesionesCerradas: cerradas, darAcceso: darAcceso };
  });
  const avisada = r.darAcceso && !esAdminFijo_(email) ? avisarAccesoDado_(email, nombre) : false;
  return { email: email, sesionesCerradas: r.sesionesCerradas, avisada: avisada };
}

/** Cierra las sesiones de una monitora en todos sus aparatos (salvo la de quien lo hace). Devuelve { cerradas }. */
function cerrarSesionesMonitora_(monitora, email) {
  comprobarAdmin_(monitora);
  const correo = String(email || '').trim().toLowerCase();
  return conBloqueo_(function () {
    return { cerradas: cerrarSesiones_(correo, sesionEnCurso_ ? sesionEnCurso_.huella : '') };
  });
}
