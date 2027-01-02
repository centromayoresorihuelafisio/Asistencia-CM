/**
 * Servicio.gs — Reglas de negocio (sección 6 de CLAUDE.md).
 * No toca las hojas directamente: usa siempre Repo.gs.
 */

// ---------- Normalización ----------

function normalizarId_(id) {
  return celdaATexto_(id).replace(/\s+/g, '').toUpperCase();
}

/**
 * Nombre de un usuario tal como se guarda: mayúsculas, sin tildes ni diéresis (se conserva la Ñ), sin símbolos
 * ni números (cada uno pasa a ser un espacio: «GARCÍA-LÓPEZ, Mª» → «GARCIA LOPEZ M») y sin espacios sobrantes.
 */
function normalizarNombre_(nombre) {
  return celdaATexto_(nombre).toUpperCase()
    .normalize('NFD').replace(/Ñ/g, 'Ñ')   // la Ñ se separa en N + tilde: se vuelve a juntar
    .replace(/[̀-ͯ]/g, '')             // quita el resto de tildes y diéresis
    .replace(/[^A-ZÑ]+/g, ' ')                   // cualquier otra cosa (símbolos, números) pasa a ser un espacio
    .replace(/\s+/g, ' ').trim();
}

/**
 * Teléfono tal como se guarda: sin espacios, puntos, guiones ni paréntesis («611-22.33 44» → «611223344»).
 * La «/» se deja, para no juntar dos números de una misma celda. La app lo enseña como «611 22 33 44».
 */
function normalizarTelefono_(telefono) {
  return celdaATexto_(telefono).replace(/[\s.\-()]+/g, '');
}

/** Para buscar: mayúsculas y sin tildes. */
function sinTildes_(texto) {
  return String(texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
}

// ---------- Nombres parecidos (posibles duplicados) ----------

/** Palabras de un nombre para comparar: sin tildes ni signos y sin «DE», «LA»… */
function palabrasNombre_(nombre) {
  return sinTildes_(nombre).replace(/[^A-Z0-9]+/g, ' ').trim().split(' ')
    .filter(function (p) { return p && NOMBRE_PALABRAS_IGNORADAS.indexOf(p) < 0; });
}

/** Distancia de edición entre dos palabras (letras que hay que cambiar, quitar o poner). */
function distanciaPalabras_(a, b) {
  let anterior = [];
  for (let j = 0; j <= b.length; j++) anterior.push(j);
  for (let i = 1; i <= a.length; i++) {
    const actual = [i];
    for (let j = 1; j <= b.length; j++) {
      actual.push(Math.min(anterior[j] + 1, actual[j - 1] + 1, anterior[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
    }
    anterior = actual;
  }
  return anterior[b.length];
}

function palabrasParecidas_(a, b) {
  if (a === b) return true;
  return Math.min(a.length, b.length) >= NOMBRE_LONGITUD_ERRATA && Math.abs(a.length - b.length) <= 1 &&
    distanciaPalabras_(a, b) <= 1;
}

/**
 * Dos nombres se parecen si todas las palabras del más corto (al menos dos) están en el otro,
 * en cualquier orden y admitiendo una errata por palabra. Así se detectan el orden cambiado
 * («MARIA GARCIA LOPEZ»), la falta de un apellido («GARCIA MARIA») y las tildes o erratas.
 */
function nombresParecidos_(pa, pb) {
  const corto = pa.length <= pb.length ? pa : pb;
  const largo = corto === pa ? pb : pa;
  if (corto.length < 2) return false;
  const usadas = [];
  return corto.every(function (p) {
    for (let k = 0; k < largo.length; k++) {
      if (!usadas[k] && palabrasParecidas_(p, largo[k])) { usadas[k] = true; return true; }
    }
    return false;
  });
}

/** Índice de nombres por palabra, para no comparar cada nombre con todos los demás. */
function nuevoIndiceNombres_() {
  return {};
}

function anadirAIndiceNombres_(indice, usuario) {
  if (usuario.nombre === NOMBRE_BORRADO) return;
  const palabras = palabrasNombre_(usuario.nombre);
  const entrada = { usuario_id: normalizarId_(usuario.usuario_id), nombre: usuario.nombre, activo: usuario.activo !== NO, palabras: palabras };
  palabras.forEach(function (p) {
    const lista = indice[p] = indice[p] || [];
    if (lista[lista.length - 1] !== entrada) lista.push(entrada);
  });
}

/**
 * Usuarios del índice con un nombre parecido y otro ID. Solo compara con los que comparten
 * al menos una palabra exacta. Devuelve [{ usuario_id, nombre, activo }].
 */
function parecidosEnIndice_(indice, usuarioId, nombre) {
  const palabras = palabrasNombre_(nombre);
  const id = normalizarId_(usuarioId);
  const vistos = {};
  const parecidos = [];
  palabras.forEach(function (p) {
    (indice[p] || []).forEach(function (e) {
      if (vistos[e.usuario_id] || e.usuario_id === id) return;
      vistos[e.usuario_id] = true;
      if (nombresParecidos_(palabras, e.palabras)) parecidos.push({ usuario_id: e.usuario_id, nombre: e.nombre, activo: e.activo });
    });
  });
  return parecidos.sort(compararNombres_);
}

/** Usuarios ya guardados con un nombre parecido a este y otro ID (como mucho MAX_PARECIDOS). */
function usuariosParecidos_(usuarioId, nombre) {
  const indice = nuevoIndiceNombres_();
  leerTabla_(HOJAS.USUARIOS).forEach(function (u) { if (u.usuario_id) anadirAIndiceNombres_(indice, u); });
  return parecidosEnIndice_(indice, usuarioId, nombre).slice(0, MAX_PARECIDOS);
}

function textoParecidos_(parecidos) {
  return parecidos.map(function (p) { return '«' + p.nombre + '» (ID ' + p.usuario_id + ')'; }).join(', ');
}

function comprobarFecha_(texto, queFecha) {
  if (!esFechaValida_(texto)) throw errorApp_('La fecha ' + queFecha + ' no es válida.');
}

function compararNombres_(a, b) {
  return a.nombre.localeCompare(b.nombre, 'es');
}

// ---------- Catálogos ----------

/**
 * Primer día por defecto de un trimestre (cual: 'TRIMESTRE2' o 'TRIMESTRE3'): el primer MM-dd de
 * TRIMESTRES_POR_DEFECTO posterior al inicio de curso. Sin inicio de curso, ''.
 */
function trimestrePorDefecto_(inicio, cual) {
  if (!esFechaValida_(inicio)) return '';
  const mesDia = TRIMESTRES_POR_DEFECTO[cual];
  const anio = Number(inicio.substring(0, 4));
  const mismoAnio = anio + '-' + mesDia;
  return mismoAnio > inicio ? mismoAnio : (anio + 1) + '-' + mesDia;
}

function config_() {
  const o = {};
  leerTabla_(HOJAS.CONFIG).forEach(function (f) { o[f.clave] = f.valor; });
  const inicio = esFechaValida_(o[CLAVES_CONFIG.INICIO]) ? o[CLAVES_CONFIG.INICIO] : '';
  return {
    curso: o[CLAVES_CONFIG.CURSO] || '',
    inicio: inicio,
    fin: esFechaValida_(o[CLAVES_CONFIG.FIN]) ? o[CLAVES_CONFIG.FIN] : '',
    cerradoHasta: esFechaValida_(o[CLAVES_CONFIG.CERRADO]) ? o[CLAVES_CONFIG.CERRADO] : '',   // Curso.gs
    trimestre2: esFechaValida_(o[CLAVES_CONFIG.TRIMESTRE2]) ? o[CLAVES_CONFIG.TRIMESTRE2] : trimestrePorDefecto_(inicio, 'TRIMESTRE2'),
    trimestre3: esFechaValida_(o[CLAVES_CONFIG.TRIMESTRE3]) ? o[CLAVES_CONFIG.TRIMESTRE3] : trimestrePorDefecto_(inicio, 'TRIMESTRE3'),
    diasPendientes: parseInt(o[CLAVES_CONFIG.DIAS_PENDIENTES], 10) || DIAS_PENDIENTES_POR_DEFECTO,
    faltasAviso: parseInt(o[CLAVES_CONFIG.FALTAS_AVISO], 10) || FALTAS_AVISO_POR_DEFECTO
  };
}

function estados_() {
  return leerTabla_(HOJAS.ESTADOS)
    .filter(function (e) { return e.codigo && e.activo !== NO; })
    .map(estadoParaCliente_);
}

/**
 * Cómo cuenta un estado de la hoja Estados. Usar siempre esto y no e.tipo: en las hojas anteriores al 20-dic-2026
 * «Justificada» está escrita como «ausente», y desde entonces va aparte.
 */
function tipoEstado_(e) {
  return e.codigo === ESTADO_JUSTIFICADA && e.tipo === TIPO_ESTADO.AUSENTE ? TIPO_ESTADO.JUSTIFICADO : e.tipo;
}

function estadoParaCliente_(e) {
  return {
    codigo: e.codigo,
    etiqueta: e.etiqueta || e.codigo,
    tipo: tipoEstado_(e),
    color: e.color,
    letra: e.letra || String(e.etiqueta || e.codigo).charAt(0).toUpperCase(),
    activo: e.activo !== NO
  };
}

function valoresLista_(lista) {
  return leerTabla_(HOJAS.LISTAS)
    .filter(function (l) { return l.lista === lista && l.valor; })
    .map(function (l) { return l.valor; });
}

function talleresPorId_() {
  const mapa = {};
  leerTabla_(HOJAS.TALLERES).forEach(function (t) { mapa[t.taller_id] = t; });
  return mapa;
}

function grupoPorId_(grupoId) {
  return leerTabla_(HOJAS.GRUPOS).find(function (g) { return g.grupo_id === grupoId; }) || null;
}

function usuariosPorId_() {
  const mapa = {};
  leerTabla_(HOJAS.USUARIOS).forEach(function (u) { mapa[normalizarId_(u.usuario_id)] = u; });
  return mapa;
}

function gruposAccesibles_(monitora) {
  return leerTabla_(HOJAS.GRUPOS).filter(function (g) {
    return g.grupo_id && g.activo !== NO && puedeGrupo_(monitora, g);
  });
}

function diasDeGrupo_(grupo) {
  return String(grupo.dias || '').toUpperCase().split(/[,;\s]+/).filter(Boolean);
}

function nombreTaller_(grupo, talleres) {
  const t = talleres[grupo.taller_id];
  return t ? (t.nombre || t.taller_id) : (grupo.taller_id || '');
}

/** Horarios anteriores de un grupo, del más antiguo al más reciente: [{ dias: 'L,X', hora, hasta }]. */
function horariosAntes_(grupo) {
  return String(grupo.horarios_antes || '').split(';').map(function (t) {
    const p = t.trim().split('|');
    return { dias: (p[0] || '').trim(), hora: (p[1] || '').trim(), hasta: (p[2] || '').trim() };
  }).filter(function (h) { return h.dias && esFechaValida_(h.hasta); })
    .sort(function (a, b) { return a.hasta < b.hasta ? -1 : 1; });
}

/** Horario que valía en una fecha (19-dic-2026): { dias, hora }. */
function horarioEn_(grupo, fecha) {
  return horariosAntes_(grupo).find(function (h) { return fecha <= h.hasta; }) || grupo;
}

/**
 * Horarios anteriores que quedan al poner uno nuevo desde una fecha (texto para horarios_antes). Lo que hubiera
 * previsto a partir de esa fecha se sustituye. desde = DESDE_SIEMPRE corrige el horario entero, también hacia atrás.
 */
function cambiarHorario_(grupo, dias, hora, desde) {
  if (desde === DESDE_SIEMPRE) return '';
  const hasta = sumarDias_(desde, -1);
  const quedan = [];
  let anterior = '';   // último día del tramo anterior
  horariosAntes_(grupo).concat([{ dias: grupo.dias, hora: grupo.hora, hasta: '' }]).forEach(function (h) {
    if (anterior && anterior >= hasta) return;   // empieza en la fecha nueva o después
    quedan.push({ dias: h.dias, hora: h.hora, hasta: h.hasta && h.hasta < hasta ? h.hasta : hasta });
    anterior = h.hasta || hasta;
  });
  const ultimo = quedan[quedan.length - 1];
  if (ultimo && mismoHorario_(ultimo, { dias: dias, hora: hora })) quedan.pop();   // se vuelve al que había
  return quedan.map(function (h) { return [h.dias, h.hora, h.hasta].join('|'); }).join('; ');
}

function mismoHorario_(a, b) {
  return ordenarDias_(diasDeGrupo_(a)).join() === ordenarDias_(diasDeGrupo_(b)).join() && claveHora_(a.hora) === claveHora_(b.hora);
}

/** Resumen de un grupo para el cliente (sin datos personales), con su horario de esa fecha (por defecto, hoy). */
function grupoParaCliente_(grupo, talleres, fecha) {
  const h = horarioEn_(grupo, fecha || hoy_());
  return {
    grupo_id: grupo.grupo_id,
    nombre: grupo.nombre || grupo.grupo_id,
    taller_id: grupo.taller_id,
    taller: nombreTaller_(grupo, talleres),
    dias: diasDeGrupo_(h).join(','),
    hora: h.hora,
    plazas: plazasDe_(grupo)
  };
}

// ---------- Reglas de fechas ----------

/** Día especial (sin clase) que afecta a ese grupo en esa fecha, o null. */
function diaEspecial_(grupoId, fecha) {
  const d = leerTabla_(HOJAS.DIAS_ESPECIALES).find(function (x) {
    return x.fecha === fecha && (!x.grupo_id || x.grupo_id === grupoId);
  });
  return d ? { tipo: d.tipo, descripcion: d.descripcion } : null;
}

function tocaClase_(grupo, fecha) {
  return diasDeGrupo_(horarioEn_(grupo, fecha)).indexOf(letraDia_(fecha)) >= 0;
}

/** Regla 2: sesión esperada. */
function sesionEsperada_(grupo, fecha, cfg) {
  if (!tocaClase_(grupo, fecha)) return false;
  if (cfg.inicio && fecha < cfg.inicio) return false;
  if (cfg.fin && fecha > cfg.fin) return false;
  return !diaEspecial_(grupo.grupo_id, fecha);
}

/** Regla 1: inscripciones de un grupo vigentes en una fecha. */
function inscritosEn_(grupoId, fecha) {
  return leerTabla_(HOJAS.INSCRIPCIONES).filter(function (i) {
    return i.grupo_id === grupoId && i.fecha_alta && i.fecha_alta <= fecha && (!i.fecha_baja || fecha <= i.fecha_baja);
  });
}

/** Regla 7: ¿se solapa una inscripción nueva [alta, sin fin) con otra del mismo usuario y grupo? */
function haySolape_(usuarioId, grupoId, alta, exceptoId) {
  return leerTabla_(HOJAS.INSCRIPCIONES).some(function (i) {
    return normalizarId_(i.usuario_id) === usuarioId && i.grupo_id === grupoId && i.inscripcion_id !== exceptoId &&
      (!i.fecha_baja || i.fecha_baja >= alta);
  });
}

function sesionesPorClave_() {
  const mapa = {};
  leerTabla_(HOJAS.SESIONES).forEach(function (s) { mapa[s.fecha + '|' + s.grupo_id] = s; });
  return mapa;
}

// ---------- Casos de uso ----------

function datosIniciales_(monitora) {
  const talleres = talleresPorId_();
  const cfg = config_();
  return {
    monitora: monitora,
    hoy: hoy_(),
    curso: cfg.curso,
    inicioCurso: cfg.inicio,
    finCurso: cfg.fin,
    cerradoHasta: cfg.cerradoHasta,
    trimestre2: cfg.trimestre2,
    trimestre3: cfg.trimestre3,
    estados: estados_(),
    estadoPorDefecto: ESTADO_POR_DEFECTO,
    motivosBaja: valoresLista_(LISTA_MOTIVO_BAJA).filter(function (m) { return MOTIVOS_RESERVADOS.indexOf(m) < 0; }),
    obsRapidas: valoresLista_(LISTA_OBS_RAPIDA),
    talleres: iconosTalleres_(),
    grupos: gruposAccesibles_(monitora).map(function (g) { return grupoParaCliente_(g, talleres); })
      .sort(function (a, b) { return (a.taller + a.nombre).localeCompare(b.taller + b.nombre, 'es'); })
  };
}

/** Orden de Inicio: por hora («9:30» antes que «10:00»; sin hora, al final) y después por nombre. */
function claveHora_(hora) {
  const m = String(hora || '').trim().match(/^(\d{1,2})[:.h]?(\d{2})?/);
  return m ? ('0' + m[1]).slice(-2) + ':' + (m[2] || '00') : '~';
}
function compararPorHora_(a, b) {
  return (claveHora_(a.hora) + ' ' + a.nombre).localeCompare(claveHora_(b.hora) + ' ' + b.nombre, 'es');
}

function datosInicio_(monitora, fecha) {
  comprobarFecha_(fecha, 'elegida');
  const cfg = config_();
  const hoy = hoy_();
  const talleres = talleresPorId_();
  const grupos = gruposAccesibles_(monitora);
  const sesiones = sesionesPorClave_();

  // Regla 3: pendientes de los últimos días, sin contar hoy. Un grupo sin nadie inscrito ese día no genera
  // pendiente (4-nov-2026): no hay lista que pasar.
  const pendientes = [];
  let desde = sumarDias_(hoy, -cfg.diasPendientes);
  if (cfg.inicio && desde < cfg.inicio) desde = cfg.inicio;
  // A una sustituta no le salen las listas de antes de empezar.
  const desdeSuyo = {};
  if (!esAdmin_(monitora)) {
    grupos.forEach(function (g) {
      const s = correosDeGrupo_(g).indexOf(monitora.email) < 0 && sustitucionDeHoy_(monitora, g.grupo_id);
      if (s) desdeSuyo[g.grupo_id] = s.desde;
    });
  }
  for (let f = desde; f < hoy; f = sumarDias_(f, 1)) {
    grupos.forEach(function (g) {
      if (f < (desdeSuyo[g.grupo_id] || '')) return;
      if (sesionEsperada_(g, f, cfg) && !sesiones[f + '|' + g.grupo_id] && inscritosEn_(g.grupo_id, f).length) {
        const c = grupoParaCliente_(g, talleres, f);
        c.fecha = f;
        pendientes.push(c);
      }
    });
  }

  const delDia = grupos.filter(function (g) { return tocaClase_(g, fecha) || sesiones[fecha + '|' + g.grupo_id]; })
    .map(function (g) {
      const c = grupoParaCliente_(g, talleres, fecha);
      const s = sesiones[fecha + '|' + g.grupo_id];
      c.inscritos = inscritosEn_(g.grupo_id, fecha).length;
      c.estadoSesion = s ? s.estado : 'pendiente';
      c.diaEspecial = diaEspecial_(g.grupo_id, fecha);
      return c;
    })
    // Por hora (4-nov-2026, Inicio como la agenda del día); los que no tienen hora, al final.
    .sort(compararPorHora_);
  // Pendientes por día (del más antiguo al más reciente, como antes) y, dentro de cada día, por hora.
  pendientes.sort(function (a, b) { return a.fecha !== b.fecha ? (a.fecha < b.fecha ? -1 : 1) : compararPorHora_(a, b); });

  // El grupo de la última lista pasada, para abrir el Historial sin clase hoy.
  const suyos = {};
  grupos.forEach(function (g) { suyos[g.grupo_id] = true; });
  let ultima = null;
  Object.keys(sesiones).forEach(function (k) {
    const s = sesiones[k];
    if (s.estado === ESTADO_SESION.REALIZADA && suyos[s.grupo_id] && (!ultima || s.fecha > ultima.fecha)) ultima = s;
  });

  return { fecha: fecha, hoy: hoy, pendientes: pendientes, grupos: delDia, ultimaLista: ultima ? ultima.grupo_id : '', proxima: fecha === hoy ? proximaClase_(grupos, hoy, cfg, talleres) : null };
}

/** La primera clase después de hoy (con alguien inscrito, sin días libres y dentro del curso), hasta un mes, o null. */
function proximaClase_(grupos, hoy, cfg, talleres) {
  const hasta = sumarDias_(hoy, 31);
  for (let f = sumarDias_(hoy, 1); f <= hasta && !(cfg.fin && f > cfg.fin); f = sumarDias_(f, 1)) {
    const g = grupos.filter(function (x) { return sesionEsperada_(x, f, cfg) && inscritosEn_(x.grupo_id, f).length; })
      .map(function (x) { return grupoParaCliente_(x, talleres, f); }).sort(compararPorHora_)[0];
    if (g) return { fecha: f, nombre: g.nombre, hora: g.hora };
  }
  return null;
}

function datosSesion_(monitora, grupoId, fecha) {
  comprobarFecha_(fecha, 'de la clase');
  const grupo = grupoPorId_(grupoId);
  comprobarAccesoGrupo_(monitora, grupo);
  if (fecha > hoy_()) throw errorApp_('No se puede pasar lista de un día que todavía no ha llegado.');

  const usuarios = usuariosPorId_();
  const sesion = sesionesPorClave_()[fecha + '|' + grupoId] || null;
  const cfg = config_();
  const avisoFaltas = cfg.faltasAviso;
  const trimestre = inicioTrimestre_(cfg, fecha);   // las faltas empiezan de cero con cada trimestre
  const canceladas = sesionesCanceladas_();
  const tipos = {};
  leerTabla_(HOJAS.ESTADOS).forEach(function (e) { tipos[e.codigo] = tipoEstado_(e); });
  const guardados = {};
  let version = sesion ? sesion.timestamp : '';   // último cambio de la lista: al guardar se compara (cambioDeOtra_)
  const anteriores = {};   // usuario_id → registros de este grupo en el trimestre, anteriores a la fecha (sin los de sesiones canceladas)
  leerTabla_(HOJAS.ASISTENCIA).forEach(function (a) {
    if (a.grupo_id !== grupoId) return;
    const id = normalizarId_(a.usuario_id);
    if (a.fecha === fecha) {
      // Si la sesión está cancelada, se muestran las marcas que se conservan, por si se vuelve a guardar.
      if (sesion) guardados[id] = a;
      if (sesion && a.timestamp > version) version = a.timestamp;
    } else if (trimestre && a.fecha < fecha && a.fecha >= trimestre && !canceladas[a.fecha + '|' + grupoId]) {
      (anteriores[id] = anteriores[id] || []).push({ fecha: a.fecha, tipo: tipos[a.estado] });
    }
  });

  // En una sesión hecha, quien no tiene marca está «sin marcar» (9-nov-2026: pendiente solo para él, por ejemplo una
  // casilla vacía de un Excel importado o un alta con fecha anterior). En una sesión nueva o cancelada, el de por defecto.
  const sinMarca = sesion && sesion.estado === ESTADO_SESION.REALIZADA ? ESTADO_SIN_MARCAR : ESTADO_POR_DEFECTO;
  const lista = inscritosEn_(grupoId, fecha).map(function (i) {
    const id = normalizarId_(i.usuario_id);
    const u = usuarios[id] || {};
    const g = guardados[id];
    const faltas = contarFaltas_(anteriores[id] || []);
    return {
      usuario_id: id,
      nombre: u.nombre || ('(ID ' + id + ' sin ficha)'),
      telefono: u.telefono || '',
      estado: g ? g.estado : sinMarca,
      observaciones: g ? g.observaciones : '',
      inscripcion_id: i.inscripcion_id,
      fecha_baja: i.fecha_baja,
      solo_dia: i.motivo_baja === MOTIVO_SOLO_DIA,
      faltas: faltas >= avisoFaltas ? faltas : 0
    };
  }).sort(compararNombres_);

  return {
    grupo: grupoParaCliente_(grupo, talleresPorId_(), fecha),
    fecha: fecha,
    version: version,
    sesion: sesion ? { estado: sesion.estado, nota: sesion.nota, registrada_por: sesion.registrada_por, timestamp: sesion.timestamp } : null,
    diaEspecial: diaEspecial_(grupoId, fecha),
    usuarios: lista
  };
}

/**
 * Primer día del trimestre del curso en el que cae la fecha (fechas de Ajustes › Curso). '' si es anterior al curso:
 * de los cursos pasados no se guardan los trimestres, así que ahí no se avisa.
 */
function inicioTrimestre_(cfg, fecha) {
  if (!cfg.inicio || fecha < cfg.inicio) return '';
  return fecha >= cfg.trimestre3 ? cfg.trimestre3 : fecha >= cfg.trimestre2 ? cfg.trimestre2 : cfg.inicio;
}

/** Cuántas faltas hay en los registros, seguidas o no. Las justificadas y los neutros (evento, excursión…) no suman. */
function contarFaltas_(registros) {
  return registros.filter(function (r) { return r.tipo === TIPO_ESTADO.AUSENTE; }).length;
}

/**
 * «Faltas» de Inicio (30-nov-2026; antes «A vigilar»): usuarios inscritos hoy en los grupos activos de la monitora con
 * tantas faltas en este trimestre como el aviso (Ajustes › Curso) o más, seguidas o no (27-dic-2026), con las mismas
 * reglas que el pase (contarFaltas_, sin las sesiones canceladas). Uno por usuario y grupo, de más faltas a menos.
 */
function usuariosAVigilar_(monitora) {
  const hoy = hoy_();
  const cfg = config_();
  const aviso = cfg.faltasAviso;
  const trimestre = inicioTrimestre_(cfg, hoy);
  const talleres = talleresPorId_();
  const grupos = {};
  gruposAccesibles_(monitora).forEach(function (g) { grupos[g.grupo_id] = g; });
  const inscritos = {};   // grupo_id + '\n' + usuario_id → true
  leerTabla_(HOJAS.INSCRIPCIONES).forEach(function (i) {
    if (grupos[i.grupo_id] && i.fecha_alta && i.fecha_alta <= hoy && (!i.fecha_baja || hoy <= i.fecha_baja)) {
      inscritos[i.grupo_id + '\n' + normalizarId_(i.usuario_id)] = true;
    }
  });
  const canceladas = sesionesCanceladas_();
  const tipos = {};
  leerTabla_(HOJAS.ESTADOS).forEach(function (e) { tipos[e.codigo] = tipoEstado_(e); });
  const registros = {};
  leerTabla_(HOJAS.ASISTENCIA).forEach(function (a) {
    const clave = a.grupo_id + '\n' + normalizarId_(a.usuario_id);
    if (!inscritos[clave] || !trimestre || !a.fecha || a.fecha > hoy || a.fecha < trimestre || canceladas[a.fecha + '|' + a.grupo_id]) return;
    (registros[clave] = registros[clave] || []).push({ fecha: a.fecha, tipo: tipos[a.estado] });
  });
  const usuarios = usuariosPorId_();
  const lista = [];
  const hablados = habladosHasta_();
  Object.keys(registros).forEach(function (clave) {
    const faltas = contarFaltas_(registros[clave]);
    if (faltas < aviso) return;
    // «Ya he hablado»: vuelve a salir cuando falta otra vez después.
    if (hablados[clave] && !registros[clave].some(function (x) { return x.tipo === TIPO_ESTADO.AUSENTE && x.fecha > hablados[clave]; })) return;
    const partes = clave.split('\n');
    const g = grupoParaCliente_(grupos[partes[0]], talleres);
    const u = usuarios[partes[1]] || {};
    lista.push({
      usuario_id: partes[1],
      nombre: u.nombre || ('(ID ' + partes[1] + ' sin ficha)'),
      telefono: u.telefono || '',
      grupo_id: g.grupo_id,
      grupo: g.nombre,
      taller: g.taller,
      faltas: faltas
    });
  });
  lista.sort(function (a, b) { return b.faltas - a.faltas || compararNombres_(a, b); });
  return { aviso: aviso, usuarios: lista, motivos: SEGUIMIENTO_MOTIVOS };
}

/**
 * ¿Ha cambiado esta lista otra persona después de abrirla (19-dic-2026)? visto = version de api_sesion al abrirla
 * ('' si no había lista). Devuelve { nombre, cuando } o null. Mira también las filas de Asistencia porque el
 * Historial cambia casillas sin tocar la de Sesiones. Los cambios propios no cuentan (un reenvío, por ejemplo).
 */
function cambioDeOtra_(sesion, filas, visto, email) {
  if (!sesion) return null;
  const ultimo = [sesion].concat(filas).filter(function (f) {
    return f.timestamp > visto && f.registrada_por && String(f.registrada_por).toLowerCase() !== email;
  }).sort(function (a, b) { return a.timestamp < b.timestamp ? 1 : -1; })[0];
  if (!ultimo) return null;
  return { nombre: nombreDeCorreo_(ultimo.registrada_por), cuando: ultimo.timestamp };
}

/** Nombre de la monitora de ese correo; si ya no está, lo de antes de la arroba. */
function nombreDeCorreo_(email) {
  const quien = filaMonitora_(String(email || '').toLowerCase());
  return (quien && quien.nombre) || String(email || '').split('@')[0];
}

/**
 * Regla 4: guardar la sesión. payload.visto: version que tenía la lista al abrirla; si otra persona la ha cambiado
 * después y no dice lo mismo, no se escribe nada y se devuelve { conflicto }, salvo con payload.forzar.
 */
function guardarSesion_(monitora, payload) {
  if (!payload || typeof payload !== 'object') throw errorApp_('No se han recibido datos para guardar.');
  const grupoId = String(payload.grupo_id || '');
  const fecha = String(payload.fecha || '');
  comprobarFecha_(fecha, 'de la clase');
  if (fecha > hoy_()) throw errorApp_('No se puede guardar la lista de un día que todavía no ha llegado.');
  comprobarCursoAbierto_(monitora, fecha);
  if (!Array.isArray(payload.registros)) throw errorApp_('La lista recibida no es válida.');

  return conBloqueo_(function () {
    const grupo = grupoPorId_(grupoId);
    comprobarAccesoGrupo_(monitora, grupo);

    const codigos = estados_().map(function (e) { return e.codigo; });
    const recibidos = {};
    payload.registros.forEach(function (r) {
      const id = normalizarId_(r && r.usuario_id);
      if (!id) throw errorApp_('Hay un usuario sin ID en la lista.');
      if (recibidos[id]) throw errorApp_('El usuario con ID ' + id + ' aparece dos veces en la lista.');
      const estado = String(r.estado || '');
      // Estado vacío = «sin marcar»: cuenta como de la lista, pero no se guarda ninguna fila (y se quita la que hubiera).
      if (estado !== ESTADO_SIN_MARCAR && codigos.indexOf(estado) < 0) throw errorApp_('El estado «' + estado + '» no existe en la hoja Estados.');
      recibidos[id] = { estado: estado, observaciones: String(r.observaciones || '').trim() };
    });

    const inscritos = inscritosEn_(grupoId, fecha).map(function (i) { return normalizarId_(i.usuario_id); });
    const cuadra = inscritos.length === Object.keys(recibidos).length &&
      inscritos.every(function (id) { return recibidos[id]; });
    if (!cuadra) {
      throw errorApp_('La lista de usuarios del grupo ha cambiado (alguien ha dado un alta o una baja). Vuelve a abrir el pase de lista; tus marcas se conservan en el borrador.');
    }

    const filasDia = leerTabla_(HOJAS.ASISTENCIA).filter(function (a) { return a.fecha === fecha && a.grupo_id === grupoId; });
    const nota = String(payload.nota || '').trim();
    if (typeof payload.visto === 'string' && !payload.forzar) {
      const sesion = sesionesPorClave_()[fecha + '|' + grupoId];
      const conflicto = cambioDeOtra_(sesion, filasDia, payload.visto, emailRegistro_(monitora).toLowerCase());
      if (conflicto) {
        const marcas = {};
        filasDia.forEach(function (a) { marcas[normalizarId_(a.usuario_id)] = a; });
        const igual = sesion.estado === ESTADO_SESION.REALIZADA && String(sesion.nota || '').trim() === nota &&
          Object.keys(recibidos).every(function (id) {
            const a = marcas[id] || { estado: ESTADO_SIN_MARCAR, observaciones: '' };
            return a.estado === recibidos[id].estado && a.observaciones === recibidos[id].observaciones;
          });
        return igual ? { guardados: 0 } : { conflicto: conflicto };
      }
    }

    const talleres = talleresPorId_();
    const taller = nombreTaller_(grupo, talleres);
    const nombreGrupo = grupo.nombre || grupo.grupo_id;
    const ahora = marcaDeTiempo_();

    const existentes = {};
    const sobrantes = [];
    filasDia.forEach(function (a) {
      const id = normalizarId_(a.usuario_id);
      if (!recibidos[id]) return;   // ya no está en el grupo ese día (una baja con fecha anterior): su marca se conserva
      if (recibidos[id].estado !== ESTADO_SIN_MARCAR && !existentes[id]) existentes[id] = a;
      else sobrantes.push(a._fila);
    });

    const actualizar = [];
    const nuevas = [];
    Object.keys(recibidos).forEach(function (id) {
      if (recibidos[id].estado === ESTADO_SIN_MARCAR) return;
      const fila = {
        clave: fecha + '|' + grupoId + '|' + id,
        fecha: fecha,
        grupo_id: grupoId,
        usuario_id: id,
        estado: recibidos[id].estado,
        taller: taller,
        grupo: nombreGrupo,
        mes: fecha.substring(0, 7),
        observaciones: recibidos[id].observaciones,
        registrada_por: emailRegistro_(monitora),
        timestamp: ahora
      };
      if (existentes[id]) { fila._fila = existentes[id]._fila; actualizar.push(fila); } else nuevas.push(fila);
    });
    actualizarFilas_(HOJAS.ASISTENCIA, actualizar);
    anadirFilas_(HOJAS.ASISTENCIA, nuevas);
    // Se borra al final: las filas sobrantes están por encima de las añadidas y no se descolocan.
    borrarFilas_(HOJAS.ASISTENCIA, sobrantes);

    const yaEstaba = (sesionesPorClave_()[fecha + '|' + grupoId] || {}).estado === ESTADO_SESION.REALIZADA;
    guardarFilaSesion_(grupoId, fecha, ESTADO_SESION.REALIZADA, nota, emailRegistro_(monitora), ahora);
    // Al registro, solo lo que corrige una lista que ya estaba hecha.
    if (yaEstaba) {
      const antes = {};
      filasDia.forEach(function (a) { antes[normalizarId_(a.usuario_id)] = a; });
      apuntarCambios_(monitora, Object.keys(recibidos).map(function (id) {
        return cambioDeMarca_(grupoId, fecha, id, antes[id], recibidos[id]);
      }).filter(Boolean));
    }
    return { guardados: actualizar.length + nuevas.length };
  });
}

/** Fila de Asistencia de un usuario en una sesión (guardar el pase, el Historial y la importación la escriben igual). */
function filaAsistencia_(grupo, taller, fecha, usuarioId, estado, observaciones, email, ahora) {
  return {
    clave: fecha + '|' + grupo.grupo_id + '|' + usuarioId,
    fecha: fecha,
    grupo_id: grupo.grupo_id,
    usuario_id: usuarioId,
    estado: estado,
    taller: taller,
    grupo: grupo.nombre || grupo.grupo_id,
    mes: fecha.substring(0, 7),
    observaciones: observaciones || '',
    registrada_por: email,
    timestamp: ahora
  };
}

/**
 * Historial editable (9-nov-2026): guarda de una vez las casillas cambiadas en la cuadrícula de un grupo.
 * cambios: [{ fecha, usuario_id, estado }], estado vacío = «sin marcar» (quita la fila). Cada usuario tiene que
 * estar inscrito ese día. Un día sin sesión pasa a ser una sesión hecha (los demás inscritos quedan sin marcar);
 * un día sin clase (cancelada) no se cambia desde aquí: se abre su pase.
 * Las observaciones que hubiera se conservan.
 * antes (26-dic-2026, opcional en cada cambio): el estado que se veía. Si otra persona la ha cambiado desde entonces, esa
 * casilla no se toca y va en conflictos: [{ fecha, usuario_id, nombre }] (nombre, el de quien la cambió).
 */
function guardarCeldas_(monitora, grupoId, cambios) {
  if (!Array.isArray(cambios) || !cambios.length) throw errorApp_('No hay cambios que guardar.');
  if (cambios.length > MAX_CAMBIOS_HISTORIAL) throw errorApp_('Demasiados cambios de una vez. Guárdalos en varias veces.');
  const hoy = hoy_();
  const codigos = {};
  estados_().forEach(function (e) { codigos[e.codigo] = true; });
  const porClave = {};
  cambios.forEach(function (c) {
    const fecha = String(c && c.fecha || '');
    const id = normalizarId_(c && c.usuario_id);
    const estado = String(c && c.estado || '');
    comprobarFecha_(fecha, 'de la clase');
    if (fecha > hoy) throw errorApp_('No se puede pasar lista de un día que todavía no ha llegado.');
    comprobarCursoAbierto_(monitora, fecha);
    if (!id) throw errorApp_('Hay un cambio sin usuario.');
    if (estado !== ESTADO_SIN_MARCAR && !codigos[estado]) throw errorApp_('El estado «' + estado + '» no existe en la hoja Estados.');
    porClave[fecha + '|' + id] = { fecha: fecha, usuario_id: id, estado: estado,   // si se repite, manda el último
      antes: c && typeof c.antes === 'string' ? c.antes : null };
  });

  return conBloqueo_(function () {
    const grupo = grupoPorId_(grupoId);
    comprobarAccesoGrupo_(monitora, grupo);
    const sesiones = sesionesPorClave_();
    const inscripciones = leerTabla_(HOJAS.INSCRIPCIONES).filter(function (i) { return i.grupo_id === grupoId; });
    const inscrito = function (id, fecha) {
      return inscripciones.some(function (i) {
        return normalizarId_(i.usuario_id) === id && i.fecha_alta && i.fecha_alta <= fecha && (!i.fecha_baja || fecha <= i.fecha_baja);
      });
    };
    const fechas = {};
    Object.keys(porClave).forEach(function (k) {
      const c = porClave[k];
      const s = sesiones[c.fecha + '|' + grupoId];
      if (s && s.estado === ESTADO_SESION.CANCELADA) {
        throw errorApp_('El ' + fechaLegible_(c.fecha) + ' no hubo clase. Abre su pase de lista para cambiarlo.');
      }
      if (!inscrito(c.usuario_id, c.fecha)) throw errorApp_('El usuario con ID ' + c.usuario_id + ' no estaba en el grupo el ' + fechaLegible_(c.fecha) + '.');
      fechas[c.fecha] = true;
    });

    const taller = nombreTaller_(grupo, talleresPorId_());
    const email = emailRegistro_(monitora);
    const ahora = marcaDeTiempo_();
    const conflictos = [];
    leerTabla_(HOJAS.ASISTENCIA).forEach(function (a) {
      if (a.grupo_id !== grupoId || !fechas[a.fecha]) return;
      const k = a.fecha + '|' + normalizarId_(a.usuario_id);
      const c = porClave[k];
      if (!c || c.antes === null || a.estado === c.antes || a.estado === c.estado) return;
      if (!a.registrada_por || String(a.registrada_por).toLowerCase() === email.toLowerCase()) return;
      conflictos.push({ fecha: c.fecha, usuario_id: c.usuario_id, nombre: nombreDeCorreo_(a.registrada_por) });
      delete porClave[k];
    });
    const actualizar = [];
    const borrar = [];
    const vistos = {};
    const corregidas = [];   // para el registro de cambios
    const quedan = {};   // fecha → filas de Asistencia que le quedan tras los cambios
    leerTabla_(HOJAS.ASISTENCIA).forEach(function (a) {
      if (a.grupo_id !== grupoId || !fechas[a.fecha]) return;
      const k = a.fecha + '|' + normalizarId_(a.usuario_id);
      const c = porClave[k];
      if (!c || (!vistos[k] && c.estado !== ESTADO_SIN_MARCAR)) quedan[a.fecha] = (quedan[a.fecha] || 0) + 1;
      if (!c) return;
      if (!vistos[k]) corregidas.push(cambioDeMarca_(grupoId, a.fecha, c.usuario_id, a, { estado: c.estado, observaciones: a.observaciones }));
      if (vistos[k] || c.estado === ESTADO_SIN_MARCAR) { borrar.push(a._fila); return; }   // sobrante o «sin marcar»
      vistos[k] = true;
      const fila = filaAsistencia_(grupo, taller, a.fecha, c.usuario_id, c.estado, a.observaciones, email, ahora);
      fila._fila = a._fila;
      actualizar.push(fila);
    });
    const nuevas = [];
    Object.keys(porClave).forEach(function (k) {
      const c = porClave[k];
      if (vistos[k] || c.estado === ESTADO_SIN_MARCAR) return;
      nuevas.push(filaAsistencia_(grupo, taller, c.fecha, c.usuario_id, c.estado, '', email, ahora));
      if (sesiones[c.fecha + '|' + grupoId]) corregidas.push(cambioDeMarca_(grupoId, c.fecha, c.usuario_id, null, c));
      quedan[c.fecha] = (quedan[c.fecha] || 0) + 1;
    });
    actualizarFilas_(HOJAS.ASISTENCIA, actualizar);
    anadirFilas_(HOJAS.ASISTENCIA, nuevas);
    borrarFilas_(HOJAS.ASISTENCIA, borrar);   // al final: están por encima de las añadidas

    // Un día que no tenía sesión y queda con alguna marca pasa a ser una sesión hecha. Un día hecho que se queda sin
    // ninguna marca (y sin nota) vuelve a estar sin pasar lista: se quita su fila de Sesiones (9-nov-2026; si no,
    // contaría como clase hecha sin asistencia). Los días sin clase no llegan aquí.
    const sesionesNuevas = Object.keys(fechas).filter(function (f) { return !sesiones[f + '|' + grupoId] && quedan[f]; }).map(function (f) {
      return { fecha: f, grupo_id: grupoId, estado: ESTADO_SESION.REALIZADA, nota: '', registrada_por: email, timestamp: ahora };
    });
    const sesionesVacias = Object.keys(fechas).map(function (f) { return sesiones[f + '|' + grupoId]; }).filter(function (s) {
      return s && s.estado === ESTADO_SESION.REALIZADA && !quedan[s.fecha] && !String(s.nota || '').trim();
    }).map(function (s) { return s._fila; });
    borrarFilas_(HOJAS.SESIONES, sesionesVacias);
    anadirFilas_(HOJAS.SESIONES, sesionesNuevas);
    apuntarCambios_(monitora, corregidas.filter(Boolean));
    return { guardados: Object.keys(porClave).length, sesionesNuevas: sesionesNuevas.length, sesionesQuitadas: sesionesVacias.length, conflictos: conflictos };
  });
}

/** «21 de octubre», para los mensajes de error. */
function fechaLegible_(fecha) {
  const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const p = String(fecha).split('-').map(Number);
  return p[2] + ' de ' + meses[p[1] - 1];
}

function guardarFilaSesion_(grupoId, fecha, estado, nota, email, ahora) {
  const existente = leerTabla_(HOJAS.SESIONES).find(function (s) { return s.fecha === fecha && s.grupo_id === grupoId; });
  const fila = { fecha: fecha, grupo_id: grupoId, estado: estado, nota: nota, registrada_por: email, timestamp: ahora };
  if (existente) {
    fila._fila = existente._fila;
    actualizarFilas_(HOJAS.SESIONES, [fila]);
  } else {
    anadirFilas_(HOJAS.SESIONES, [fila]);
  }
}

/**
 * Regla 5: cancelar la sesión. Desde el 4-nov-2026 no se borra nada: las filas de Asistencia de esa sesión se
 * conservan (por si se canceló por error) y dejan de contar porque la sesión está cancelada (asistenciaQueCuenta_).
 * opciones (26-dic-2026): { visto, forzar } como en guardarSesion_: si otra persona ha pasado la lista después de verla,
 * no se cancela y devuelve { conflicto }. notaAntes: la nota que tenía, para devolverla con «Deshacer».
 */
function cancelarSesion_(monitora, grupoId, fecha, nota, opciones) {
  comprobarFecha_(fecha, 'de la clase');
  if (fecha > hoy_()) throw errorApp_('Ese día todavía no ha llegado. Si no va a haber clase, apúntalo en Gestión › Días libres.');
  comprobarCursoAbierto_(monitora, fecha);
  return conBloqueo_(function () {
    const grupo = grupoPorId_(grupoId);
    comprobarAccesoGrupo_(monitora, grupo);
    const sesion = sesionesPorClave_()[fecha + '|' + grupoId];
    if (opciones && typeof opciones.visto === 'string' && !opciones.forzar && sesion && sesion.estado === ESTADO_SESION.REALIZADA) {
      const filasDia = leerTabla_(HOJAS.ASISTENCIA).filter(function (a) { return a.fecha === fecha && a.grupo_id === grupoId; });
      const conflicto = cambioDeOtra_(sesion, filasDia, opciones.visto, emailRegistro_(monitora).toLowerCase());
      if (conflicto) return { conflicto: conflicto };
    }
    guardarFilaSesion_(grupoId, fecha, ESTADO_SESION.CANCELADA, String(nota || '').trim(), emailRegistro_(monitora), marcaDeTiempo_());
    apuntarCambios_(monitora, [{ accion: CAMBIO.SIN_CLASE, grupo_id: grupoId, fecha: fecha,
      antes: sesion ? (sesion.estado === ESTADO_SESION.REALIZADA ? 'Hecha' : 'Sin clase') : 'Sin pasar lista', despues: 'Sin clase' }]);
    return { cancelada: true, notaAntes: sesion && sesion.estado === ESTADO_SESION.REALIZADA ? sesion.nota : '' };
  });
}

/**
 * «No hubo clase» en varias listas atrasadas a la vez. Solo las que no tienen sesión: la que otra persona haya pasado
 * o marcado mientras tanto no se toca (saltadas). Los permisos y el curso cerrado se miran en todas antes de escribir.
 */
function cancelarSesiones_(monitora, lista, nota) {
  comprobarListaDeClases_(monitora, lista);
  return conBloqueo_(function () {
    lista.forEach(function (x) { comprobarAccesoGrupo_(monitora, grupoPorId_(x.grupo_id)); });
    const vistas = sesionesPorClave_();
    const email = emailRegistro_(monitora);
    const ahora = marcaDeTiempo_();
    const texto = String(nota || '').trim();
    const canceladas = [];
    const filas = [];
    let saltadas = 0;
    lista.forEach(function (x) {
      const clave = x.fecha + '|' + x.grupo_id;
      if (vistas[clave]) { saltadas++; return; }
      vistas[clave] = true;
      filas.push({ fecha: x.fecha, grupo_id: x.grupo_id, estado: ESTADO_SESION.CANCELADA, nota: texto, registrada_por: email, timestamp: ahora });
      canceladas.push({ grupo_id: x.grupo_id, fecha: x.fecha });
    });
    if (filas.length) {
      anadirFilas_(HOJAS.SESIONES, filas);
      apuntarCambios_(monitora, canceladas.map(function (x) {
        return { accion: CAMBIO.SIN_CLASE, grupo_id: x.grupo_id, fecha: x.fecha, antes: 'Sin pasar lista', despues: 'Sin clase' };
      }));
    }
    return { canceladas: canceladas, saltadas: saltadas };
  });
}

/** «Deshacer» de cancelarSesiones_: vuelven a estar sin pasar las que sigan sin clase y sin marcas. */
function deshacerCancelarVarias_(monitora, lista) {
  comprobarListaDeClases_(monitora, lista);
  return conBloqueo_(function () {
    lista.forEach(function (x) { comprobarAccesoGrupo_(monitora, grupoPorId_(x.grupo_id)); });
    const pedidas = {};
    lista.forEach(function (x) { pedidas[x.fecha + '|' + x.grupo_id] = true; });
    const conMarcas = {};
    leerTabla_(HOJAS.ASISTENCIA).forEach(function (a) { conMarcas[a.fecha + '|' + a.grupo_id] = true; });
    const quitar = leerTabla_(HOJAS.SESIONES).filter(function (s) {
      const clave = s.fecha + '|' + s.grupo_id;
      return pedidas[clave] && !conMarcas[clave] && s.estado === ESTADO_SESION.CANCELADA;
    });
    if (quitar.length) {
      apuntarCambios_(monitora, quitar.map(function (s) {
        return { accion: CAMBIO.CON_CLASE, grupo_id: s.grupo_id, fecha: s.fecha, antes: 'Sin clase', despues: 'Sin pasar lista' };
      }));
      borrarFilas_(HOJAS.SESIONES, quitar.map(function (s) { return s._fila; }));
    }
    return { quitadas: quitar.length };
  });
}

function comprobarListaDeClases_(monitora, lista) {
  if (!Array.isArray(lista) || !lista.length || lista.length > 200) throw errorApp_('Marca entre 1 y 200 listas.');
  const hoy = hoy_();
  lista.forEach(function (x) {
    comprobarFecha_(x && x.fecha, 'de la clase');
    if (x.fecha > hoy) throw errorApp_('Ese día todavía no ha llegado. Si no va a haber clase, apúntalo en Gestión › Días libres.');
    comprobarCursoAbierto_(monitora, x.fecha);
  });
}

/** Claves fecha|grupo_id de las sesiones canceladas. */
function sesionesCanceladas_() {
  const canceladas = {};
  leerTabla_(HOJAS.SESIONES).forEach(function (s) {
    if (s.estado === ESTADO_SESION.CANCELADA) canceladas[s.fecha + '|' + s.grupo_id] = true;
  });
  return canceladas;
}

/**
 * Filas de Asistencia que cuentan: todas salvo las de sesiones canceladas (regla 5). Historial, informe, ficha
 * del usuario y faltas del trimestre leen siempre de aquí.
 */
function asistenciaQueCuenta_() {
  const canceladas = sesionesCanceladas_();
  return leerTabla_(HOJAS.ASISTENCIA).filter(function (a) { return !canceladas[a.fecha + '|' + a.grupo_id]; });
}

function datosGrupo_(monitora, grupoId) {
  const grupo = grupoPorId_(grupoId);
  comprobarAccesoGrupo_(monitora, grupo);
  const hoy = hoy_();
  const usuarios = usuariosPorId_();
  const talleres = talleresPorId_();
  const cfg = config_();

  const inscritos = leerTabla_(HOJAS.INSCRIPCIONES)
    .filter(function (i) { return i.grupo_id === grupoId && (!i.fecha_baja || i.fecha_baja >= hoy); })
    .map(function (i) {
      const id = normalizarId_(i.usuario_id);
      const u = usuarios[id] || {};
      return {
        inscripcion_id: i.inscripcion_id,
        usuario_id: id,
        nombre: u.nombre || ('(ID ' + id + ' sin ficha)'),
        telefono: u.telefono || '',
        fecha_alta: i.fecha_alta,
        fecha_baja: i.fecha_baja,
        solo_dia: i.motivo_baja === MOTIVO_SOLO_DIA
      };
    }).sort(compararNombres_);

  const destinos = leerTabla_(HOJAS.GRUPOS)
    .filter(function (g) { return g.grupo_id && g.grupo_id !== grupoId && g.activo !== NO && (!cfg.curso || !g.curso || g.curso === cfg.curso); })
    .map(function (g) { return grupoParaCliente_(g, talleres); })
    .sort(function (a, b) { return (a.taller + a.nombre).localeCompare(b.taller + b.nombre, 'es'); });

  return { grupo: grupoParaCliente_(grupo, talleres), inscritos: inscritos, destinos: destinos,
    ocupadas: ocupadas_(grupoId, hoy), espera: esperaParaCliente_(monitora, grupoId, usuarios) };
}

/**
 * Todos los usuarios (ID y nombre, sin teléfonos) para buscar en el móvil al dar de alta sin esperar al servidor.
 */
function usuariosParaAlta_(monitora) {
  return leerTabla_(HOJAS.USUARIOS)
    .filter(function (u) { return normalizarId_(u.usuario_id) && u.nombre !== NOMBRE_BORRADO; })
    .map(function (u) { return { usuario_id: normalizarId_(u.usuario_id), nombre: u.nombre }; })
    .sort(compararNombres_);
}

/**
 * Regla 6 y 7: crea el usuario si no existe e inscribe en el grupo.
 * datos.solo_dia (26-dic-2026): solo esa fecha (alta y baja el mismo día, «Solo un día»). datos.avisar: si el grupo está
 * lleno, no inscribe y devuelve { lleno: { plazas, ocupadas } } para preguntar.
 */
function altaUsuario_(monitora, grupoId, datos) {
  datos = datos || {};
  const id = normalizarId_(datos.usuario_id);
  const fechaAlta = String(datos.fecha_alta || hoy_());
  const soloDia = !!datos.solo_dia;
  if (!id) throw errorApp_('Falta el ID del usuario.');
  comprobarFecha_(fechaAlta, 'de alta');
  comprobarCursoAbierto_(monitora, fechaAlta);

  return conBloqueo_(function () {
    const grupo = grupoPorId_(grupoId);
    comprobarAccesoGrupo_(monitora, grupo);

    if (soloDia ? inscritosEn_(grupoId, fechaAlta).some(function (i) { return normalizarId_(i.usuario_id) === id; }) : haySolape_(id, grupoId, fechaAlta, null)) {
      throw errorApp_(((usuariosPorId_()[id] || {}).nombre || id) + ': ya está en el grupo en esas fechas.');
    }
    const lleno = datos.avisar && !soloDia ? siSeLlena_(grupo, fechaAlta, 1) : null;
    if (lleno) return { lleno: lleno };
    const u = usuarioParaAlta_(monitora, id, datos);
    if (u.parecidos) return u;
    if (soloDia) ponerMotivo_(MOTIVO_SOLO_DIA);
    const inscripcionId = nuevoId_();
    anadirFilas_(HOJAS.INSCRIPCIONES, [{
      inscripcion_id: inscripcionId, usuario_id: id, grupo_id: grupoId,
      fecha_alta: fechaAlta, fecha_baja: soloDia ? fechaAlta : '', motivo_baja: soloDia ? MOTIVO_SOLO_DIA : ''
    }]);
    if (!soloDia) cerrarEspera_(grupoId, [id], 'Inscrito');
    apuntarCambios_(monitora, [{ accion: CAMBIO.ALTA, usuario_id: id, grupo_id: grupoId, fecha: fechaAlta, despues: soloDia ? MOTIVO_SOLO_DIA : '' }]);
    // inscripcion_id: para poder deshacer la inscripción desde el aviso («Deshacer», deshacerAlta_).
    return { creado: u.creado, nombre: u.nombre, inscripcion_id: inscripcionId };
  });
}

/**
 * El usuario de un alta o de la lista de espera, creándolo si no existe. Dentro de un bloqueo. Devuelve { creado, nombre }
 * o { parecidos } si es nuevo y se parece a otro (no se crea hasta que la monitora lo confirme).
 */
function usuarioParaAlta_(monitora, id, datos) {
  const existente = usuariosPorId_()[id];
  // Quien pidió borrar sus datos y vuelve: se escriben otra vez.
  const vuelve = !!existente && existente.nombre === NOMBRE_BORRADO;
  const nombre = existente && !vuelve ? existente.nombre : normalizarNombre_(datos.nombre);
  if (!nombre && vuelve) throw errorApp_('Los datos del ID ' + id + ' se borraron. Escribe su nombre para volver a inscribirle.');
  if (!nombre) throw errorApp_('No existe ningún usuario con el ID ' + id + '. Escribe su nombre para crearlo.');
  if (!existente) {
    const parecidos = datos.crear_aunque_parecido ? [] : usuariosParecidos_(id, nombre);
    if (parecidos.length) return { parecidos: parecidos };
    anadirFilas_(HOJAS.USUARIOS, [{ usuario_id: id, nombre: nombre, telefono: normalizarTelefono_(datos.telefono), activo: SI }]);
    apuntarCambios_(monitora, [{ accion: CAMBIO.USUARIO_NUEVO, usuario_id: id }]);
  } else if (existente.activo === NO || vuelve) {
    existente.activo = SI;
    if (vuelve) Object.assign(existente, { nombre: nombre, telefono: normalizarTelefono_(datos.telefono) });
    actualizarFilas_(HOJAS.USUARIOS, [existente]);
  }
  return { creado: !existente, nombre: nombre };
}

function inscripcionPorId_(inscripcionId) {
  return leerTabla_(HOJAS.INSCRIPCIONES).find(function (i) { return i.inscripcion_id === inscripcionId; }) || null;
}

/**
 * Marcas de un usuario en un grupo después de ese último día y que ninguna otra inscripción suya cubre (26-dic-2026):
 * { cuantas, ultima } o null. No se borran nunca: siguen contando, pero conviene saberlo antes de dar la baja.
 * asistencia: filas ya filtradas (asistenciaQueCuenta_), para no volver a leerlas con cada usuario.
 */
function marcasPosteriores_(insc, ultimoDia, asistencia) {
  const id = normalizarId_(insc.usuario_id);
  const suyas = (asistencia || asistenciaQueCuenta_()).filter(function (a) {
    return a.fecha > ultimoDia && a.grupo_id === insc.grupo_id && normalizarId_(a.usuario_id) === id;
  });
  if (!suyas.length) return null;
  const otras = leerTabla_(HOJAS.INSCRIPCIONES).filter(function (i) {
    return i.grupo_id === insc.grupo_id && i.inscripcion_id !== insc.inscripcion_id && normalizarId_(i.usuario_id) === id;
  });
  const fechas = suyas.filter(function (a) {
    return !otras.some(function (i) { return i.fecha_alta <= a.fecha && (!i.fecha_baja || a.fecha <= i.fecha_baja); });
  }).map(function (a) { return a.fecha; }).sort();
  return fechas.length ? { cuantas: fechas.length, ultima: fechas[fechas.length - 1] } : null;
}

/** opciones.avisar: si hay marcas después de la baja, no la da y devuelve { posteriores } para preguntar. */
function baja_(monitora, inscripcionId, fechaBaja, motivo, opciones) {
  comprobarFecha_(fechaBaja, 'de baja');
  comprobarCursoAbierto_(monitora, fechaBaja);
  if (valoresLista_(LISTA_MOTIVO_BAJA).indexOf(motivo) < 0 || MOTIVOS_RESERVADOS.indexOf(motivo) >= 0) {
    throw errorApp_('Elige un motivo de baja de la lista.');
  }
  return conBloqueo_(function () {
    const insc = inscripcionPorId_(inscripcionId);
    if (!insc) throw errorApp_('No se encuentra esa inscripción. Vuelve a abrir el grupo.');
    comprobarAccesoGrupo_(monitora, grupoPorId_(insc.grupo_id));
    if (insc.fecha_baja) throw errorApp_('Este usuario ya tiene una baja en este grupo.');
    if (fechaBaja < insc.fecha_alta) throw errorApp_('La fecha de baja no puede ser anterior a la de alta.');
    const posteriores = opciones && opciones.avisar ? marcasPosteriores_(insc, fechaBaja) : null;
    if (posteriores) return { posteriores: posteriores };
    insc.fecha_baja = fechaBaja;
    insc.motivo_baja = motivo;
    actualizarFilas_(HOJAS.INSCRIPCIONES, [insc]);
    apuntarCambios_(monitora, [{ accion: CAMBIO.BAJA, usuario_id: normalizarId_(insc.usuario_id), grupo_id: insc.grupo_id, fecha: fechaBaja, despues: motivo }]);
    return { ok: true };
  });
}

// ---------- Deshacer (4-nov-2026) ----------
// El aviso de abajo ofrece «Deshacer» durante unos segundos tras una baja, una inscripción o un «No hubo clase»
// desde Inicio. Cada función deja la hoja como estaba antes de esa acción y se niega si, mientras tanto, algo ha
// pasado a depender de ella (así nunca se pierde información).

/** Deshace una baja: quita la fecha_baja y el motivo. No sirve para un cambio de grupo. */
function deshacerBaja_(monitora, inscripcionId) {
  return conBloqueo_(function () {
    const insc = inscripcionPorId_(inscripcionId);
    if (!insc) throw errorApp_('No se encuentra esa inscripción. Vuelve a abrir el grupo.');
    comprobarAccesoGrupo_(monitora, grupoPorId_(insc.grupo_id));
    if (!insc.fecha_baja) throw errorApp_('Este usuario ya no tiene la baja en este grupo.');
    comprobarCursoAbierto_(monitora, insc.fecha_baja);
    if (insc.motivo_baja === MOTIVO_CAMBIO_GRUPO) throw errorApp_('Un cambio de grupo no se puede deshacer desde aquí.');
    // Quitarle la baja a quien vino un solo día es «Se queda en el grupo»: cuenta como alta desde ese día.
    const seQueda = insc.motivo_baja === MOTIVO_SOLO_DIA;
    // Si después de la baja se ha vuelto a inscribir en el mismo grupo, quitar la baja solaparía las dos (regla 7).
    if (haySolape_(normalizarId_(insc.usuario_id), insc.grupo_id, insc.fecha_alta, insc.inscripcion_id)) {
      throw errorApp_('No se puede deshacer: este usuario ya tiene otra inscripción en el grupo.');
    }
    const bajaAntes = insc.fecha_baja;
    insc.fecha_baja = '';
    insc.motivo_baja = '';
    actualizarFilas_(HOJAS.INSCRIPCIONES, [insc]);
    apuntarCambios_(monitora, [{ accion: seQueda ? CAMBIO.ALTA : CAMBIO.DESHACER_BAJA, usuario_id: normalizarId_(insc.usuario_id), grupo_id: insc.grupo_id, fecha: bajaAntes }]);
    return { ok: true };
  });
}

/**
 * Deshace una inscripción recién hecha: borra su fila de Inscripciones. Es la única vez que se borra una
 * inscripción, y solo si no tiene baja ni ningún registro de Asistencia en el grupo desde su fecha de alta
 * (o sea, si nada depende de ella). Si el usuario se creó al inscribirlo, se queda creado.
 */
function deshacerAlta_(monitora, inscripcionId) {
  return conBloqueo_(function () {
    const insc = inscripcionPorId_(inscripcionId);
    if (!insc) throw errorApp_('No se encuentra esa inscripción. Vuelve a abrir el grupo.');
    comprobarAccesoGrupo_(monitora, grupoPorId_(insc.grupo_id));
    if (insc.fecha_baja && insc.motivo_baja !== MOTIVO_SOLO_DIA) throw errorApp_('No se puede deshacer: la inscripción ya tiene una baja.');
    comprobarCursoAbierto_(monitora, insc.fecha_alta);
    const id = normalizarId_(insc.usuario_id);
    const conAsistencia = leerTabla_(HOJAS.ASISTENCIA).some(function (a) {
      return a.grupo_id === insc.grupo_id && normalizarId_(a.usuario_id) === id && a.fecha >= insc.fecha_alta &&
        (!insc.fecha_baja || a.fecha <= insc.fecha_baja);
    });
    if (conAsistencia) throw errorApp_('No se puede deshacer: ya se ha pasado lista con este usuario en el grupo.');
    borrarFilas_(HOJAS.INSCRIPCIONES, [insc._fila]);
    if (insc.motivo_baja !== MOTIVO_SOLO_DIA) reabrirEspera_(insc.grupo_id, id);
    apuntarCambios_(monitora, [{ accion: CAMBIO.DESHACER_ALTA, usuario_id: id, grupo_id: insc.grupo_id, fecha: insc.fecha_alta }]);
    return { ok: true };
  });
}

/**
 * Deshace un «No hubo clase»: si la sesión tiene marcas guardadas, vuelve a ser «realizada» (regla 5: se
 * conservaron), con la nota que tenía (notaAntes de cancelarSesion_); si no tiene ninguna, se quita su fila de Sesiones y
 * vuelve a estar pendiente.
 */
function deshacerCancelar_(monitora, grupoId, fecha, nota) {
  comprobarFecha_(fecha, 'de la clase');
  comprobarCursoAbierto_(monitora, fecha);
  return conBloqueo_(function () {
    const grupo = grupoPorId_(grupoId);
    comprobarAccesoGrupo_(monitora, grupo);
    const sesion = leerTabla_(HOJAS.SESIONES).find(function (s) { return s.fecha === fecha && s.grupo_id === grupoId; });
    if (!sesion || sesion.estado !== ESTADO_SESION.CANCELADA) throw errorApp_('Esta clase ya no está marcada sin clase.');
    const conMarcas = leerTabla_(HOJAS.ASISTENCIA).some(function (a) { return a.fecha === fecha && a.grupo_id === grupoId; });
    if (conMarcas) {
      guardarFilaSesion_(grupoId, fecha, ESTADO_SESION.REALIZADA, String(nota || '').trim(), emailRegistro_(monitora), marcaDeTiempo_());
    } else {
      borrarFilas_(HOJAS.SESIONES, [sesion._fila]);
    }
    apuntarCambios_(monitora, [{ accion: CAMBIO.CON_CLASE, grupo_id: grupoId, fecha: fecha, antes: 'Sin clase', despues: conMarcas ? 'Hecha' : 'Sin pasar lista' }]);
    return { estado: conMarcas ? ESTADO_SESION.REALIZADA : '' };
  });
}

/** Regla 8: cambio de grupo. opciones.avisar, como en baja_. */
function cambiarGrupo_(monitora, inscripcionId, grupoDestino, fecha, opciones) {
  comprobarFecha_(fecha, 'del cambio');
  comprobarCursoAbierto_(monitora, sumarDias_(fecha, -1));
  return conBloqueo_(function () {
    const insc = inscripcionPorId_(inscripcionId);
    if (!insc) throw errorApp_('No se encuentra esa inscripción. Vuelve a abrir el grupo.');
    comprobarAccesoGrupo_(monitora, grupoPorId_(insc.grupo_id));
    if (insc.fecha_baja) throw errorApp_('Este usuario ya tiene una baja en este grupo.');
    const destino = grupoPorId_(grupoDestino);
    if (!destino || destino.activo === NO) throw errorApp_('El grupo de destino no existe o no está activo.');
    if (destino.grupo_id === insc.grupo_id) throw errorApp_('El grupo de destino es el mismo que el de origen.');

    const ultimoDia = sumarDias_(fecha, -1);
    if (ultimoDia < insc.fecha_alta) throw errorApp_('La fecha del cambio tiene que ser posterior a la fecha de alta en el grupo actual.');
    const id = normalizarId_(insc.usuario_id);
    if (haySolape_(id, destino.grupo_id, fecha, null)) throw errorApp_('Este usuario ya está inscrito en el grupo de destino.');
    const posteriores = opciones && opciones.avisar ? marcasPosteriores_(insc, ultimoDia) : null;
    if (posteriores) return { posteriores: posteriores };
    const lleno = opciones && opciones.avisar ? siSeLlena_(destino, fecha, 1) : null;
    if (lleno) return { lleno: lleno };

    insc.fecha_baja = ultimoDia;
    insc.motivo_baja = MOTIVO_CAMBIO_GRUPO;
    actualizarFilas_(HOJAS.INSCRIPCIONES, [insc]);
    anadirFilas_(HOJAS.INSCRIPCIONES, [{
      inscripcion_id: nuevoId_(), usuario_id: id, grupo_id: destino.grupo_id,
      fecha_alta: fecha, fecha_baja: '', motivo_baja: ''
    }]);
    cerrarEspera_(destino.grupo_id, [id], 'Inscrito');
    apuntarCambios_(monitora, [cambioDeGrupo_(id, insc.grupo_id, destino.grupo_id, fecha)]);
    return { ok: true };
  });
}

/** Un cambio de grupo para el registro, con los nombres de los dos grupos. */
function cambioDeGrupo_(usuarioId, origenId, destinoId, fecha) {
  const nombre = function (gid) { const g = grupoPorId_(gid); return (g && g.nombre) || gid; };
  return { accion: CAMBIO.CAMBIO_GRUPO, usuario_id: usuarioId, grupo_id: destinoId, fecha: fecha, antes: nombre(origenId), despues: nombre(destinoId) };
}
