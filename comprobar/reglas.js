// Pruebas de las reglas del servidor, con el código real de los .gs y las hojas en memoria de sim/ (19-dic-2026).
// Uso, desde la raíz del repositorio: node comprobar/reglas.js
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const RAIZ = path.join(__dirname, '..');

/** Una app nueva con los datos de prueba; «hoy» es fijo. */
function app(hoy) {
  const c = vm.createContext({ console: { error() {}, log() {} }, URLSearchParams, TextEncoder, btoa, setTimeout, crypto,
    location: { search: '' }, history: {}, addEventListener() {} });
  c.window = c;
  const cargar = f => vm.runInContext(fs.readFileSync(path.join(RAIZ, f), 'utf8'), c, { filename: f });
  cargar('sim/mock.js');
  ['Config', 'Repo', 'Auth', 'Servicio', 'Api', 'Admin', 'Informes', 'Importar', 'Copias', 'Cambios', 'Curso', 'Seguimiento', 'Setup', 'Main'].forEach(n => cargar(n + '.gs'));
  cargar('sim/datos.js');
  let reloj = 0;
  c.poner = (dia) => {
    c.dia = dia;
    c.hoy_ = () => c.dia;
    c.ahoraTexto_ = () => c.dia + ' 12:' + String(reloj++ % 60).padStart(2, '0');
    c.marcaDeTiempo_ = () => new c.Fecha(new Date(c.dia + 'T18:00:00').getTime() + 1000 * reloj++);
  };
  c.Fecha = vm.runInContext('Date', c);
  c.poner(hoy);
  // Cada llamada empieza sin memoria, como una ejecución nueva de Apps Script
  c.como = (email, f, ...args) => {
    vm.runInContext('memoria_ = {}', c);
    c.SIM.correoActivo = email;
    return JSON.parse(JSON.stringify(c[f](...args)));
  };
  c.bien = (email, f, ...args) => { const r = c.como(email, f, ...args); assert.ok(r.ok, f + ': ' + r.error); return r.data; };
  return c;
}
const CARMEN = 'admin@ejemplo.test', LUCIA = 'lucia@ejemplo.test';
const payload = (d, cambios) => Object.assign({ grupo_id: d.grupo.grupo_id, fecha: d.fecha, nota: '', visto: d.version,
  registros: d.usuarios.map(u => ({ usuario_id: u.usuario_id, estado: u.estado, observaciones: u.observaciones })) }, cambios);
const filas = (c, hoja) => c.SIM.libro.getSheetByName(hoja).datos.length - 1;

const pruebas = {
  'Icono y color de un taller: quién puede, qué vale y la hoja sin las columnas nuevas'() {
    const c = app('2026-11-06');
    const poner = (quien, taller, icono, color) => c.como(quien, 'api_guardarIconoTaller', taller, icono, color);
    assert.ok(c.bien(CARMEN, 'api_init').talleres.every(t => t.icono === '' && t.color === ''));
    assert.ok(poner(CARMEN, 'YOGA', 'musica', '#B03A8C').ok);
    const yoga = c.bien(CARMEN, 'api_init').talleres.find(t => t.taller_id === 'YOGA');
    assert.deepStrictEqual([yoga.icono, yoga.color, yoga.nombre], ['musica', '#b03a8c', 'Yoga']);
    assert.ok(!poner(CARMEN, 'YOGA', 'musica', 'red').ok && !poner(CARMEN, 'YOGA', '<b>', '#b03a8c').ok && !poner(CARMEN, 'NADA', 'yoga', '#b03a8c').ok);
    const suyos = c.bien(LUCIA, 'api_init').grupos.map(g => g.taller_id);
    ['YOGA', 'PILATES', 'MEMORIA', 'COSTURA'].forEach(t => assert.strictEqual(poner(LUCIA, t, 'libro', '#4a5568').ok, suyos.includes(t), t));
  },
  'Los iconos y colores de taller del cliente son los que admite el servidor'() {
    const c = app('2026-11-06');
    const cliente = fs.readFileSync(path.join(RAIZ, 'ClienteTalleres.html'), 'utf8');
    const lista = n => JSON.parse(JSON.stringify(vm.runInContext(n, c)));
    const de = n => vm.runInThisContext('(' + cliente.match(new RegExp('const ' + n + ' = ([\\[{][\\s\\S]*?[\\]}]);'))[1] + ')');
    assert.deepStrictEqual(Object.keys(de('DIBUJOS_TALLER')).filter(k => k !== 'general'), lista('ICONOS_TALLER'));
    assert.deepStrictEqual(de('COLORES_TALLER'), lista('COLORES_TALLER'));
    // Los talleres del centro se reconocen por el nombre, con un dibujo y un color distintos
    const auto = ['GIMNASIA', 'BAILE', 'PILATES', 'YOGA', 'MEMORIA', 'MOVIL', 'TEATRO', 'COSTURA'].map(t => de('TALLERES_AUTOMATICOS').find(a => a[0].test(t)));
    assert.ok(auto.every(Boolean));
    assert.deepStrictEqual([new Set(auto.map(a => a[1])).size, new Set(auto.map(a => a[2])).size], [8, 8]);
  },
  'Cada color de la app tiene sus valores y se lee bien'() {
    const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');
    const ids = vm.runInThisContext('(' + leer('ClienteColor.html').match(/const ACENTOS = (\[[\s\S]*?\]);/)[1] + ')').map(a => a[0]);
    const css = leer('Estilos.html');
    const luz = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    const contraste = (a, b) => { const l = [luz(a), luz(b)].sort((x, y) => y - x); return (l[0] + 0.05) / (l[1] + 0.05); };
    assert.strictEqual(css.match(/\[data-acento='\w+'\] \{/g).length, ids.length);
    ids.forEach(id => {
      const bloque = (css.match(new RegExp("\\[data-acento='" + id + "'\\] \\{([^}]*)\\}")) || [])[1];
      assert.ok(bloque, id);
      const v = n => bloque.match(new RegExp('--acento' + n + ': (#[0-9a-f]{6});'))[1];
      [['#ffffff', v('')], [v(''), v('-suave')], [v('-oscuro'), v('-suave')], [v('-oscuro'), v('-tenue')]]
        .forEach(p => assert.ok(contraste(p[0], p[1]) >= 4.5, id + ' ' + p));
    });
  },
  'Todas las api_* se pueden pedir desde la PWA'() {
    const c = app('2026-11-06');
    const enPWA = Object.values(c.accionesPWA_()).map(f => f.name);
    const todas = fs.readFileSync(path.join(RAIZ, 'Api.gs'), 'utf8').match(/^function api_\w+/gm).map(l => l.replace('function ', ''));
    assert.deepStrictEqual(todas.filter(n => !enPWA.includes(n)), []);
  },
  'El cliente que monta Apps Script es el mismo que el de la PWA'() {
    const c = app('2026-11-06');
    const leer = n => fs.readFileSync(path.join(RAIZ, n + '.html'), 'utf8');
    c.HtmlService = { createHtmlOutputFromFile: n => ({ getContent: () => leer(n) }), createTemplateFromFile: n => ({ getRawContent: () => leer(n) }) };
    const montado = c.include('Cliente');
    assert.ok(montado === require('../pwa/cliente.js')());
    assert.ok(!montado.includes('@incluir'));
  },
  // Un paréntesis o una llave de menos en el cliente deja la app en blanco: se mira trozo a trozo, para decir en qué archivo
  'El código del cliente no tiene errores de escritura'() {
    const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');
    fs.readdirSync(RAIZ).filter(f => /^Cliente\w+\.html$/.test(f))
      .forEach(f => new vm.Script('(function () {' + leer(f) + '\n});', { filename: f }));
    new vm.Script(leer('Cliente.html').replace(/^<script>/, '').replace(/<\/script>\s*$/, ''), { filename: 'Cliente.html' });
    new vm.Script(require('../pwa/cliente.js')().replace(/^<script>/, '').replace(/<\/script>\s*$/, ''), { filename: 'Cliente.html con sus trozos' });
    ['pwa/api.js', 'pwa/sw.js'].forEach(f => new vm.Script(leer(f), { filename: f }));
  },
  'Horario desde una fecha: lo de antes no cambia'() {
    const c = app('2026-11-06');
    const pend = () => c.bien(CARMEN, 'api_inicio', '2026-11-06').pendientes.filter(p => p.grupo_id === 'PILATES-MANANA').map(p => p.fecha);
    assert.deepStrictEqual(pend(), ['2026-10-28', '2026-11-02', '2026-11-04']);
    const g = { grupo_id: 'PILATES-MANANA', taller_id: 'PILATES', nombre: 'Pilates', dias: ['M', 'J'], hora: '09:30', monitoras: CARMEN };
    c.bien(CARMEN, 'api_guardarGrupo', Object.assign({ desde: '2026-11-03' }, g));
    assert.deepStrictEqual(pend(), ['2026-10-28', '2026-11-02', '2026-11-03', '2026-11-05']);
    assert.deepStrictEqual(c.bien(CARMEN, 'api_historial', 'PILATES-MANANA', '2026-10').columnas.filter(x => x.estado === 'pendiente').map(x => x.fecha), ['2026-10-28']);
    assert.strictEqual(c.bien(CARMEN, 'api_sesion', 'PILATES-MANANA', '2026-10-28').grupo.hora, '12:00');
    assert.strictEqual(c.bien(CARMEN, 'api_init').grupos.find(x => x.grupo_id === 'PILATES-MANANA').dias, 'M,J');
    // Volver al horario de antes desde la misma fecha deja el grupo como estaba
    c.bien(CARMEN, 'api_guardarGrupo', Object.assign({}, g, { dias: ['L', 'X'], hora: '12:00', desde: '2026-11-03' }));
    assert.deepStrictEqual(pend(), ['2026-10-28', '2026-11-02', '2026-11-04']);
  },
  'Inicio: la próxima clase salta días libres, grupos vacíos y el fin de curso'() {
    const c = app('2026-11-06');   // viernes
    const prox = () => c.bien(CARMEN, 'api_inicio', '2026-11-06').proxima;
    const p = prox();
    assert.ok(p && p.fecha > '2026-11-06' && p.nombre);
    // Es la primera: ningún grupo suyo con gente tiene clase entre hoy y ese día, y ese día es la de hora más temprana
    const LETRAS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
    const gente = c.bien(CARMEN, 'api_gestion').grupos.filter(g => g.inscritos).map(g => g.grupo_id);
    const suyos = c.bien(CARMEN, 'api_init').grupos.filter(g => gente.includes(g.grupo_id));
    for (let f = '2026-11-07'; f <= p.fecha; f = c.sumarDias_(f, 1)) {
      const tocan = suyos.filter(g => g.dias.split(',').includes(LETRAS[new Date(f + 'T12:00').getDay()]));
      assert.strictEqual(tocan.length > 0, f === p.fecha);
      if (tocan.length) assert.ok(tocan.every(g => !g.hora || g.hora.padStart(5, '0') >= p.hora.padStart(5, '0')));
    }
    suyos.forEach(g => c.bien(CARMEN, 'api_guardarDiaEspecial', { desde: p.fecha, grupo_id: g.grupo_id, tipo: 'Festivo', descripcion: '' }));
    assert.ok(prox().fecha > p.fecha);
    assert.strictEqual(c.bien(CARMEN, 'api_inicio', '2026-11-05').proxima, null);   // solo en el Inicio de hoy
    c.poner('2027-06-30');
    assert.strictEqual(c.bien(CARMEN, 'api_inicio', '2027-06-30').proxima, null);
  },
  'Horario: cambio futuro, sustituirlo, varios tramos y «siempre»'() {
    const c = app('2026-11-06');
    const g = { grupo_id: 'YOGA-SILLA', taller_id: 'YOGA', nombre: 'Yoga silla', monitoras: CARMEN };
    const poner = (dias, hora, desde) => c.bien(CARMEN, 'api_guardarGrupo', Object.assign({}, g, { dias, hora, desde }));
    const ver = () => c.bien(CARMEN, 'api_gestion').grupos.find(x => x.grupo_id === 'YOGA-SILLA');
    poner(['V'], '11:00', '2027-01-08');
    assert.strictEqual(ver().dias, 'M,J');
    assert.strictEqual(ver().ultimoHorario.dias, 'V');
    poner(['L'], '10:00', '2026-12-01');   // sustituye al previsto
    assert.deepStrictEqual(ver().horariosAntes, [{ dias: 'M,J', hora: '11:00', hasta: '2026-11-30' }]);
    poner(['S'], '10:00', '2027-02-01');
    assert.deepStrictEqual(ver().horariosAntes.map(h => h.hasta), ['2026-11-30', '2027-01-31']);
    c.poner('2027-01-10');
    assert.strictEqual(ver().dias, 'L');
    poner(['S'], '10:00', undefined);      // guardar sin cambiar el horario no toca nada
    assert.strictEqual(ver().horariosAntes.length, 2);
    poner(['D'], '10:00', 'siempre');
    assert.deepStrictEqual(ver().horariosAntes, []);
    assert.ok(!c.como(CARMEN, 'api_guardarGrupo', Object.assign({}, g, { dias: ['L'], hora: '', desde: 'mañana' })).ok);
  },
  'Dos personas en la misma lista: no se pisa sin preguntar'() {
    const c = app('2026-11-06');
    const ids = c.bien(CARMEN, 'api_sesion', 'YOGA-SUELO', '2026-10-28').usuarios.slice(0, 2).map(u => u.usuario_id);
    ids.forEach(id => c.bien(CARMEN, 'api_altaUsuario', 'COSTURA', { usuario_id: id, fecha_alta: '2026-11-01' }));
    const deCarmen = c.bien(CARMEN, 'api_sesion', 'COSTURA', '2026-11-04');
    const deLucia = c.bien(LUCIA, 'api_sesion', 'COSTURA', '2026-11-04');
    deLucia.usuarios[0].estado = 'NOJ';
    assert.strictEqual(c.bien(LUCIA, 'api_guardarSesion', payload(deLucia)).guardados, 2);
    const antes = filas(c, 'Asistencia');
    const r = c.bien(CARMEN, 'api_guardarSesion', payload(deCarmen));
    assert.strictEqual(r.conflicto.nombre, 'Lucía');
    assert.strictEqual(c.bien(CARMEN, 'api_sesion', 'COSTURA', '2026-11-04').usuarios[0].estado, 'NOJ');
    // Las mismas marcas: no hay nada que preguntar
    assert.ok(!c.bien(CARMEN, 'api_guardarSesion', payload(deLucia)).conflicto);
    // Guardar la mía, reenviarla (cambio propio) y, después, Lucía con la suya vieja
    assert.strictEqual(c.bien(CARMEN, 'api_guardarSesion', payload(deCarmen, { forzar: true })).guardados, 2);
    assert.ok(!c.bien(CARMEN, 'api_guardarSesion', payload(deCarmen)).conflicto);
    assert.strictEqual(c.bien(LUCIA, 'api_guardarSesion', payload(deLucia)).conflicto.nombre, 'Carmen');
    // Un cambio hecho desde el Historial también cuenta
    const abierta = c.bien(CARMEN, 'api_sesion', 'COSTURA', '2026-11-04');
    c.bien(LUCIA, 'api_guardarCeldas', 'COSTURA', [{ fecha: '2026-11-04', usuario_id: ids[1], estado: 'JUS' }]);
    assert.strictEqual(c.bien(CARMEN, 'api_guardarSesion', payload(abierta)).conflicto.nombre, 'Lucía');
    // Una app antigua, sin «visto», guarda como siempre
    assert.strictEqual(c.bien(CARMEN, 'api_guardarSesion', payload(abierta, { visto: undefined })).guardados, 2);
    assert.strictEqual(filas(c, 'Asistencia'), antes);
  },
  'Copia semanal: una por semana, se guardan 8 y un fallo no estropea el guardado'() {
    const c = app('2026-11-06');
    const guardar = () => c.bien(CARMEN, 'api_guardarSesion', payload(c.bien(CARMEN, 'api_sesion', 'YOGA-SUELO', '2026-10-28')));
    guardar(); guardar();
    assert.strictEqual(c.SIM.copias.length, 1);
    c.poner('2026-11-12'); guardar();
    assert.strictEqual(c.SIM.copias.length, 1);
    c.poner('2026-11-13'); c.SIM.fallaCopia = true; guardar(); guardar();
    assert.strictEqual(c.SIM.correos.length, 1);
    c.poner('2026-11-14'); c.SIM.fallaCopia = false; guardar();
    assert.strictEqual(c.SIM.copias.length, 2);
    for (let i = 0; i < 8; i++) { c.poner(c.sumarDias_(c.dia, 7)); guardar(); }
    const quedan = c.SIM.copias.filter(a => !a.basura);
    assert.strictEqual(quedan.length, 8);
    assert.ok(quedan[0].nombre.includes('2026-11-21'));
    assert.ok(!c.como(LUCIA, 'api_copiaAhora').ok);
    assert.ok(c.bien(CARMEN, 'api_copiaAhora').ultima.startsWith(c.dia));
  },
  'Pase de lista: no duplica, sin clase no cuenta, futuro y grupo ajeno rechazados'() {
    const c = app('2026-11-06');
    const d = c.bien(CARMEN, 'api_sesion', 'YOGA-SILLA', '2026-11-05');
    const antes = filas(c, 'Asistencia');
    c.bien(CARMEN, 'api_guardarSesion', payload(d));
    c.bien(CARMEN, 'api_guardarSesion', payload(d));
    assert.strictEqual(filas(c, 'Asistencia'), antes + d.usuarios.length);
    const hechas = () => c.bien(CARMEN, 'api_informe', '2026-11-05', '2026-11-05', '').total;
    assert.strictEqual(hechas().realizadas, 1);
    c.bien(CARMEN, 'api_cancelarSesion', 'YOGA-SILLA', '2026-11-05', '');
    assert.strictEqual(hechas().realizadas, 0);
    assert.strictEqual(hechas().usuarios, 0);
    assert.ok(!c.como(LUCIA, 'api_sesion', 'YOGA-SILLA', '2026-11-05').ok);
    assert.ok(!c.como(CARMEN, 'api_guardarSesion', payload(d, { fecha: '2026-11-10' })).ok);
    assert.ok(!c.como(CARMEN, 'api_guardarSesion', payload(d, { registros: [] })).ok);
  },
  'Justificada: aparte, sin bajar el % ni contar como falta'() {
    const c = app('2026-11-06');
    const f = (fecha, tipo) => ({ fecha, tipo });
    assert.strictEqual(c.contarFaltas_([f('1', 'ausente'), f('2', 'justificado'), f('3', 'ausente')]), 2);
    // Una hoja antigua, con JUS escrito como «ausente»
    const hoja = c.SIM.libro.getSheetByName('Estados');
    const fila = hoja.datos.find(x => x[0] === 'JUS');
    fila[2] = 'ausente';
    assert.strictEqual(c.bien(CARMEN, 'api_init').estados.find(e => e.codigo === 'JUS').tipo, 'justificado');
    const d = c.bien(CARMEN, 'api_sesion', 'YOGA-SILLA', '2026-11-05');
    const marcas = ['JUS', 'NOJ', 'ASI', 'ASI', 'ASI', 'EVE'];
    c.bien(CARMEN, 'api_guardarSesion', payload(d, { registros: d.usuarios.map((u, i) =>
      ({ usuario_id: u.usuario_id, estado: marcas[i] || '', observaciones: '' })) }));
    const t = c.bien(CARMEN, 'api_informe', '2026-11-05', '2026-11-05', '').total;
    assert.deepStrictEqual([t.presentes, t.ausentes, t.justificadas, t.neutros, t.porcentaje], [3, 1, 1, 1, 75]);
    const h = c.bien(CARMEN, 'api_historial', 'YOGA-SILLA', '2026-11');
    assert.ok(h.resumen.justificadas >= 1);
    assert.strictEqual(h.resumen.justificadas, h.filas.reduce((s, x) => s + x.justificadas, 0));
    // Ajustes: se guarda como «justificado» y no se puede volver a contar como falta
    const jus = { codigo: 'JUS', etiqueta: 'Justificada', letra: 'J', color: '#f9a825', activo: true };
    assert.ok(!c.como(CARMEN, 'api_guardarEstado', Object.assign({ tipo: 'ausente' }, jus), false).ok);
    c.bien(CARMEN, 'api_guardarEstado', Object.assign({ tipo: 'justificado' }, jus), false);
    assert.strictEqual(hoja.datos.find(x => x[0] === 'JUS')[2], 'justificado');
  },
  'Baja con fecha anterior: avisa, no borra marcas y «Validar datos» lo dice'() {
    const c = app('2026-11-06');
    const g = c.bien(CARMEN, 'api_grupo', 'YOGA-SUELO');
    const u = g.inscritos[0];
    const antes = filas(c, 'Asistencia');
    const r = c.bien(CARMEN, 'api_baja', u.inscripcion_id, '2026-09-30', 'Otros', { avisar: true });
    assert.ok(r.posteriores.cuantas > 5 && r.posteriores.ultima > '2026-10-20');
    assert.ok(!c.bien(CARMEN, 'api_grupo', 'YOGA-SUELO').inscritos.find(x => x.usuario_id === u.usuario_id).fecha_baja);
    assert.ok(c.bien(CARMEN, 'api_usuariosEnBloque', [u.usuario_id], 'baja', { grupo_id: 'YOGA-SUELO', fecha_baja: '2026-09-30', motivo: 'Otros', avisar: true }).posteriores);
    assert.ok(c.bien(CARMEN, 'api_cambiarGrupo', u.inscripcion_id, 'COSTURA', '2026-10-01', { avisar: true }).posteriores);
    c.bien(CARMEN, 'api_baja', u.inscripcion_id, '2026-09-30', 'Otros');   // sin avisar, como la app de antes
    c.bien(CARMEN, 'api_guardarSesion', payload(c.bien(CARMEN, 'api_sesion', 'YOGA-SUELO', '2026-10-28')));
    assert.strictEqual(filas(c, 'Asistencia'), antes);
    assert.ok(c.validarDatos().some(a => a.includes('no estaba inscrito') && a.includes(u.usuario_id)));
    c.bien(CARMEN, 'api_deshacerBaja', u.inscripcion_id);
    assert.ok(!c.validarDatos().some(a => a.includes('no estaba inscrito')));
    // Sin nada después, la baja se da sin preguntar
    assert.ok(!c.bien(CARMEN, 'api_baja', u.inscripcion_id, '2026-11-06', 'Otros', { avisar: true }).posteriores);
  },
  'Cambio de grupo: baja el día antes, alta en el destino y sin solapes'() {
    const c = app('2026-11-06');
    const u = c.bien(CARMEN, 'api_grupo', 'YOGA-SUELO').inscritos[0];
    c.bien(CARMEN, 'api_cambiarGrupo', u.inscripcion_id, 'YOGA-SILLA', '2026-11-05', { avisar: true });
    const i = c.bien(CARMEN, 'api_usuario', u.usuario_id).inscripciones;
    assert.deepStrictEqual(i.map(x => [x.grupo_id, x.fecha_alta, x.fecha_baja]), [['YOGA-SILLA', '2026-11-05', ''], ['YOGA-SUELO', '2026-09-01', '2026-11-04']]);
    assert.ok(!c.como(CARMEN, 'api_deshacerBaja', u.inscripcion_id).ok);
    assert.ok(!c.como(CARMEN, 'api_altaUsuario', 'YOGA-SILLA', { usuario_id: u.usuario_id, fecha_alta: '2026-11-06' }).ok);
    const nueva = i[0].inscripcion_id;
    c.bien(CARMEN, 'api_deshacerAlta', nueva);
    assert.ok(!c.como(LUCIA, 'api_baja', nueva, '2026-11-06', 'Otros').ok);
  },
  'Historial y «No hubo clase»: no se pisa lo de otra persona y la nota vuelve'() {
    const c = app('2026-11-06');
    const ids = ['1400', '1401'];
    ids.forEach(id => c.bien(CARMEN, 'api_altaUsuario', 'COSTURA', { usuario_id: id, fecha_alta: '2026-11-01' }));
    const f = '2026-11-04', celda = (id, antes, estado) => ({ fecha: f, usuario_id: id, antes, estado });
    c.bien(LUCIA, 'api_guardarSesion', payload(c.bien(LUCIA, 'api_sesion', 'COSTURA', f), { nota: '3/4' }));
    const r = c.bien(CARMEN, 'api_guardarCeldas', 'COSTURA', [celda('1400', '', 'NOJ'), celda('1401', 'ASI', 'NOJ')]);
    assert.deepStrictEqual(r.conflictos, [{ fecha: f, usuario_id: '1400', nombre: 'Lucía' }]);
    assert.deepStrictEqual(c.bien(CARMEN, 'api_sesion', 'COSTURA', f).usuarios.map(u => u.estado).sort(), ['ASI', 'NOJ']);
    assert.strictEqual(c.bien(CARMEN, 'api_guardarCeldas', 'COSTURA', [celda('1401', 'JUS', 'ASI')]).conflictos.length, 0);   // cambio propio
    assert.strictEqual(c.bien(CARMEN, 'api_cancelarSesion', 'COSTURA', f, 'x', { visto: '' }).conflicto.nombre, 'Lucía');
    const v = c.bien(CARMEN, 'api_sesion', 'COSTURA', f).version;
    const n = c.bien(CARMEN, 'api_cancelarSesion', 'COSTURA', f, 'Lluvia', { visto: v }).notaAntes;
    assert.strictEqual(n, '3/4');
    c.bien(CARMEN, 'api_deshacerCancelar', 'COSTURA', f, n);
    assert.strictEqual(c.bien(CARMEN, 'api_sesion', 'COSTURA', f).sesion.nota, '3/4');
    assert.ok(!c.como(CARMEN, 'api_cancelarSesion', 'COSTURA', '2026-11-13', '').ok);
  },
  '«No hubo clase» en varias: permisos, no pisa lo pasado, curso cerrado y deshacer'() {
    const c = app('2026-11-06');
    c.bien(CARMEN, 'api_altaUsuario', 'COSTURA', { usuario_id: '1400', fecha_alta: '2026-11-01' });
    const lista = [{ grupo_id: 'COSTURA', fecha: '2026-11-04' }, { grupo_id: 'YOGA-SILLA', fecha: '2026-11-05' }];
    const ajeno = c.bien(LUCIA, 'api_init').grupos.every(g => g.grupo_id !== 'YOGA-SILLA');
    assert.ok(ajeno);
    const sesiones = filas(c, 'Sesiones');
    assert.ok(!c.como(LUCIA, 'api_cancelarSesiones', lista, '').ok);
    assert.strictEqual(filas(c, 'Sesiones'), sesiones);   // nada a medias
    assert.ok(!c.como(CARMEN, 'api_cancelarSesiones', [{ grupo_id: 'COSTURA', fecha: '2026-11-13' }], '').ok);
    c.bien(LUCIA, 'api_guardarSesion', payload(c.bien(LUCIA, 'api_sesion', 'COSTURA', '2026-11-04')));
    const r = c.bien(CARMEN, 'api_cancelarSesiones', lista, 'Puente');
    assert.deepStrictEqual([r.canceladas, r.saltadas], [[lista[1]], 1]);
    assert.strictEqual(filas(c, 'Sesiones'), sesiones + 2);
    assert.strictEqual(c.bien(CARMEN, 'api_sesion', 'YOGA-SILLA', '2026-11-05').sesion.nota, 'Puente');
    assert.strictEqual(c.bien(CARMEN, 'api_deshacerCancelarVarias', lista).quitadas, 1);
    assert.strictEqual(filas(c, 'Sesiones'), sesiones + 1);
    assert.strictEqual(c.bien(CARMEN, 'api_sesion', 'COSTURA', '2026-11-04').sesion.estado, 'realizada');
    const fin = app('2027-07-05');
    fin.bien(CARMEN, 'api_cerrarCurso', true);
    assert.ok(/cerrado/.test(fin.como(LUCIA, 'api_cancelarSesiones', [{ grupo_id: 'COSTURA', fecha: '2027-06-02' }], '').error));
  },
  'Ficha: últimas faltas por grupo (sin justificadas) e Inicio dice la última lista pasada'() {
    const c = app('2026-11-06');
    c.bien(CARMEN, 'api_altaUsuario', 'COSTURA', { usuario_id: '1400', fecha_alta: '2026-09-01' });
    [['2026-10-28', 'NOJ'], ['2026-10-30', 'JUS'], ['2026-11-04', 'NOJ']].forEach(([fecha, estado]) => {
      const d = c.bien(CARMEN, 'api_sesion', 'COSTURA', fecha);
      c.bien(CARMEN, 'api_guardarSesion', payload(d, { registros: d.usuarios.map(u => ({ usuario_id: u.usuario_id, estado, observaciones: '' })) }));
    });
    const a = c.bien(CARMEN, 'api_usuario', '1400').asistencia.find(x => x.grupo === 'Costura');
    assert.deepStrictEqual([a.ausentes, a.justificadas, a.ultimasFaltas], [2, 1, ['2026-11-04', '2026-10-28']]);
    assert.strictEqual(c.bien(CARMEN, 'api_inicio', '2026-11-06').ultimaLista, 'COSTURA');
  },
  'Entrada con Google: sin acceso, con acceso, sesión, «ver como» y cierre'() {
    const c = app('2026-11-06');
    let cuenta = { email: 'rosa@ejemplo.test', name: 'Rosa' };
    c.UrlFetchApp.fetch = () => ({ getResponseCode: () => 200, getContentText: () => JSON.stringify(Object.assign({
      aud: vm.runInContext('GOOGLE_CLIENT_ID', c), iss: 'https://accounts.google.com', email_verified: 'true' }, cuenta)) });
    const pedir = (action, args, token) => {
      vm.runInContext('memoria_ = {}; monitoraDeSesion_ = null; sesionEnCurso_ = null', c);
      c.SIM.correoActivo = '';
      return JSON.parse(JSON.stringify(c.atenderPWA_(JSON.stringify({ action, args, token }))));
    };
    assert.strictEqual(pedir('entrar', ['t', 'Android']).codigo, 'sin_acceso');
    pedir('entrar', ['t', 'Android']);
    assert.strictEqual(c.SIM.correos.length, 1);
    assert.strictEqual(pedir('init', [], 'a'.repeat(64)).codigo, 'sesion');
    cuenta = { email: LUCIA, name: 'Lucía', aud: 'otra-app' };
    assert.ok(!pedir('entrar', ['t', 'Android']).ok);
    cuenta = { email: LUCIA, name: 'Lucía' };
    const lucia = pedir('entrar', ['t', 'Android']).data.token;
    assert.deepStrictEqual(pedir('init', [], lucia).data.grupos.map(g => g.grupo_id), ['COSTURA']);
    assert.ok(!pedir('verComo', [CARMEN], lucia).ok);
    assert.ok(!pedir('configuracion', [], lucia).ok);
    cuenta = { email: CARMEN, name: 'Carmen' };
    const carmen = pedir('entrar', ['t', 'Android']).data.token;
    pedir('verComo', [LUCIA], carmen);
    assert.strictEqual(pedir('init', [], carmen).data.monitora.real.email, CARMEN);
    pedir('verComo', [''], carmen);
    assert.ok(pedir('guardarMonitora', [{ email: LUCIA, nombre: 'Lucía', rol: 'monitora', activa: false }, false], carmen).ok);
    assert.strictEqual(pedir('init', [], lucia).codigo, 'sesion');
    pedir('salir', [], carmen);
    assert.strictEqual(pedir('init', [], carmen).codigo, 'sesion');
  },
  'Importar un Excel: marcas, repetirlo no duplica y un grupo ajeno se rechaza'() {
    const c = app('2026-11-06');
    const libro = { nombre: 'Costura.xlsx', hojas: [{ nombre: 'Costura', filas: [
      ['', '', '', 'OCTUBRE', '', '', ''],
      ['ID', 'USUARIO', 'TELEFONO', 'X7', 'V9', 'X14', 'V16'],
      ['1400', 'GARCIA SANCHEZ MARIA', '', 'X', 'X', '', 'J'],
      ['9001', 'NUEVA PERSONA EJEMPLO', '600 11 22 33', 'X', '', 'X', 'X']] }] };
    const v = c.bien(CARMEN, 'api_analizarImportacion', libro);
    assert.strictEqual(v.bloques.length, 1);
    const dec = { modo: 'ambos', bloques: [{ id: v.bloques[0].id, incluir: true, grupo_id: 'COSTURA' }] };
    const antes = filas(c, 'Asistencia');
    const r = c.bien(CARMEN, 'api_importarExcel', libro, dec);
    assert.deepStrictEqual([r.usuariosCreados, r.inscripciones, r.clases], [1, 2, 4]);
    assert.strictEqual(filas(c, 'Asistencia'), antes + r.registros);
    const otra = c.bien(CARMEN, 'api_importarExcel', libro, dec);
    assert.deepStrictEqual([otra.usuariosCreados, otra.inscripciones, otra.registros, otra.yaEnApp], [0, 0, 0, 4]);
    assert.strictEqual(filas(c, 'Asistencia'), antes + r.registros);
    assert.ok(!c.como(LUCIA, 'api_importarExcel', libro, { modo: 'ambos', bloques: [Object.assign({}, dec.bloques[0], { grupo_id: 'YOGA-SILLA' })] }).ok);
  },
  'Un error inesperado avisa por correo una vez al día y sin datos'() {
    const c = app('2026-11-06');
    c.datosInicio_ = () => { throw new TypeError('No existe "GARCIA LOPEZ ANA" 600123456'); };
    assert.ok(!c.como(CARMEN, 'api_inicio', '2026-11-06').ok);
    assert.ok(!c.como(CARMEN, 'api_inicio', '2026-11-06').ok);
    assert.strictEqual(c.SIM.correos.length, 1);
    assert.ok(!/GARCIA|600123456/.test(c.SIM.correos[0].body));
    c.como(LUCIA, 'api_sesion', 'YOGA-SILLA', '2026-11-05');   // un error previsto no avisa
    c.poner('2026-11-07'); c.como(CARMEN, 'api_inicio', '2026-11-06');
    assert.strictEqual(c.SIM.correos.length, 2);
  },
  'Registro de cambios: apunta las correcciones, no las listas nuevas, y solo lo ve el admin'() {
    const c = app('2026-11-06');
    assert.ok(!c.SIM.libro.getSheetByName('Cambios'));   // no está: se crea sola
    const f = '2026-11-04';
    c.bien(CARMEN, 'api_altaUsuario', 'COSTURA', { usuario_id: '1400', fecha_alta: '2026-11-01' });
    const n = () => c.bien(CARMEN, 'api_cambios', '').total;
    const tras = n();
    c.bien(LUCIA, 'api_guardarSesion', payload(c.bien(LUCIA, 'api_sesion', 'COSTURA', f)));
    assert.strictEqual(n(), tras);
    c.bien(CARMEN, 'api_guardarSesion', payload(c.bien(CARMEN, 'api_sesion', 'COSTURA', f), { registros: [{ usuario_id: '1400', estado: 'NOJ' }] }));
    c.bien(CARMEN, 'api_guardarCeldas', 'COSTURA', [{ fecha: f, usuario_id: '1400', estado: 'JUS' }]);
    c.bien(LUCIA, 'api_guardarUsuario', { usuario_id: '1400', nombre: 'Otro Nombre', telefono: '600000001' }, false);
    const u = c.bien(CARMEN, 'api_cambios', 'costura').cambios;
    assert.deepStrictEqual(u.slice(0, 2).map(x => [x.quien, x.antes, x.despues]), [['Carmen', 'Falta', 'Justificada'], ['Carmen', 'Asistido', 'Falta']]);
    const ficha = c.bien(CARMEN, 'api_cambios', 'datos de usuario').cambios;
    assert.ok(ficha.some(x => x.quien === 'Lucía' && /OTRO NOMBRE/.test(x.despues)));
    assert.ok(!JSON.stringify(ficha).includes('600000001'));
    assert.ok(!c.como(LUCIA, 'api_cambios', '').ok);
  },
  'Inactivo: no mientras siga en un grupo'() {
    const c = app('2026-11-06');
    const u = c.bien(CARMEN, 'api_grupo', 'YOGA-SUELO').inscritos[0];
    const ficha = { usuario_id: u.usuario_id, nombre: u.nombre, telefono: '', activo: false };
    assert.ok(/baja/.test(c.como(CARMEN, 'api_guardarUsuario', ficha, false).error));
    const r = c.bien(CARMEN, 'api_usuariosEnBloque', [u.usuario_id], 'inactivo', {});
    assert.deepStrictEqual([r.hechos, r.saltados.length], [0, 1]);
    c.bien(CARMEN, 'api_usuariosEnBloque', [u.usuario_id], 'baja', { fecha_baja: '2026-11-06', motivo: 'Otros' });
    c.bien(CARMEN, 'api_guardarUsuario', ficha, false);
  },
  'Borrar los datos personales: se van, las cifras quedan'() {
    const c = app('2026-11-06');
    const u = c.bien(CARMEN, 'api_grupo', 'YOGA-SUELO').inscritos.find(x => x.telefono);
    const cifras = () => { const i = c.bien(CARMEN, 'api_informe', '2026-09-01', '2026-11-06', ''); return JSON.stringify([i.total || i.totales || i.resumen, i.grupos && i.grupos.map(g => [g.presentes, g.ausentes])]); };
    const s = payload(c.bien(CARMEN, 'api_sesion', 'YOGA-SUELO', '2026-11-04'));
    s.registros.find(r => r.usuario_id === u.usuario_id).observaciones = 'Cita médica';
    c.bien(CARMEN, 'api_guardarSesion', s);
    c.bien(CARMEN, 'api_guardarUsuario', { usuario_id: u.usuario_id, nombre: u.nombre + ' BIS', telefono: u.telefono }, false);
    assert.ok(!c.como(CARMEN, 'api_borrarDatosUsuario', u.usuario_id).ok);
    c.bien(CARMEN, 'api_baja', u.inscripcion_id, '2026-11-05', 'Motivos de salud');
    const antes = cifras(), marcas = filas(c, 'Asistencia');
    assert.ok(!c.como(LUCIA, 'api_borrarDatosUsuario', u.usuario_id).ok);
    c.bien(CARMEN, 'api_borrarDatosUsuario', u.usuario_id);
    assert.strictEqual(cifras(), antes);
    assert.strictEqual(filas(c, 'Asistencia'), marcas);
    const todo = JSON.stringify(['Usuarios', 'Inscripciones', 'Asistencia', 'Cambios'].map(h => c.SIM.libro.getSheetByName(h).datos.filter(x => x.map(String).includes(u.usuario_id))));
    assert.ok(!todo.includes(u.nombre) && !todo.includes(u.telefono) && !todo.includes('médica') && !todo.includes('salud'));
    assert.ok(!c.bien(CARMEN, 'api_usuariosAlta').some(x => x.usuario_id === u.usuario_id));
    assert.ok(!c.como(CARMEN, 'api_altaUsuario', 'COSTURA', { usuario_id: u.usuario_id, fecha_alta: '2026-11-06' }).ok);
    c.bien(CARMEN, 'api_altaUsuario', 'COSTURA', { usuario_id: u.usuario_id, nombre: 'Vuelve Otra Vez', fecha_alta: '2026-11-06' });
    assert.strictEqual(c.bien(CARMEN, 'api_usuario', u.usuario_id).usuario.nombre, 'VUELVE OTRA VEZ');
  },
  'Curso cerrado: la monitora no cambia nada, el admin sí, y se puede volver a abrir'() {
    const c = app('2027-07-05');
    c.bien(CARMEN, 'api_altaUsuario', 'COSTURA', { usuario_id: '1400', fecha_alta: '2027-05-01' });
    const insc = c.bien(CARMEN, 'api_grupo', 'COSTURA').inscritos[0].inscripcion_id;
    const f = '2027-06-02';
    const lista = () => payload(c.bien(LUCIA, 'api_sesion', 'COSTURA', f));
    c.bien(LUCIA, 'api_guardarSesion', lista());
    assert.ok(!c.como(LUCIA, 'api_cerrarCurso', true).ok);
    c.bien(CARMEN, 'api_cerrarCurso', true);
    [['api_guardarSesion', lista()], ['api_guardarCeldas', 'COSTURA', [{ fecha: f, usuario_id: '1400', estado: 'NOJ' }]], ['api_cancelarSesion', 'COSTURA', f, 'x'],
      ['api_altaUsuario', 'COSTURA', { usuario_id: '1401', fecha_alta: '2027-06-01' }], ['api_baja', insc, '2027-06-20', 'Otros']]
      .forEach(l => assert.ok(/cerrado/.test(c.como(LUCIA, ...l).error), l[0]));
    c.bien(CARMEN, 'api_guardarCeldas', 'COSTURA', [{ fecha: f, usuario_id: '1400', estado: 'NOJ' }]);
    c.bien(CARMEN, 'api_cerrarCurso', false);
    c.bien(LUCIA, 'api_guardarSesion', lista());
    assert.ok(!app('2026-11-06').como(CARMEN, 'api_cerrarCurso', true).ok);   // todavía no ha terminado
  },
  'Curso siguiente: quien sigue, quien no, horario nuevo, historial y nada a medias'() {
    assert.strictEqual(app('2026-11-06').bien(CARMEN, 'api_datosRenovar').puede, false);
    const c = app('2027-07-05');
    let copias = 0;
    c.hacerCopia_ = () => { copias++; };
    assert.ok(!c.como(LUCIA, 'api_datosRenovar').ok);
    const marcas = () => JSON.stringify(c.bien(CARMEN, 'api_historial', 'YOGA-SUELO', '2026-10').filas.map(x => [x.nombre, x.celdas.filter(Boolean), x.porcentaje]));
    const antes = marcas();
    const informe = () => { const i = c.bien(CARMEN, 'api_informe', '2026-09-01', '2027-06-30', ''); return JSON.stringify([i.total, i.altasBajas, i.motivosBaja]); };
    const cifras = informe();
    const d = c.bien(CARMEN, 'api_datosRenovar');
    assert.deepStrictEqual(JSON.parse(JSON.stringify(d.propuesta)), { curso: '2027-2028', inicio: '2027-09-01', fin: '2028-06-30' });
    const datos = Object.assign({}, d.propuesta, { grupos: d.grupos.map(g => ({ grupo_id: g.grupo_id, sigue: g.grupo_id !== 'COSTURA', dias: g.grupo_id === 'YOGA-SUELO' ? ['V'] : g.dias.split(','),
      hora: g.hora, monitoras: g.monitoras, usuarios: g.usuarios.map(u => u.usuario_id), vistos: g.usuarios.map(u => u.usuario_id) })) });
    const yoga = datos.grupos.find(g => g.grupo_id === 'YOGA-SUELO');
    const fuera = yoga.usuarios.shift();
    assert.ok(!c.como(LUCIA, 'api_renovarCurso', datos).ok);
    // Si alguien ha entrado o salido mientras se revisaba, no se toca nada
    const vistos = yoga.vistos;
    yoga.vistos = vistos.slice(1);
    const filasAntes = filas(c, 'Inscripciones');
    assert.ok(/han cambiado/.test(c.como(CARMEN, 'api_renovarCurso', datos).error));
    assert.strictEqual(filas(c, 'Inscripciones'), filasAntes);
    yoga.vistos = vistos;
    const r = c.bien(CARMEN, 'api_renovarCurso', datos);
    assert.ok(copias >= 1 && r.siguen === 4 && r.noSiguen === 1 && r.personasNo === 1);
    assert.strictEqual(informe(), cifras);
    assert.strictEqual(marcas(), antes);
    const cuantos = c.bien(CARMEN, 'api_gestion').grupos.find(g => g.grupo_id === 'YOGA-SUELO');
    assert.strictEqual(cuantos.inscritos, yoga.usuarios.length);
    const nuevos = c.bien(CARMEN, 'api_grupo', 'YOGA-SUELO').inscritos;
    assert.ok(nuevos.length === yoga.usuarios.length && !nuevos.some(u => u.usuario_id === fuera) && nuevos.every(u => u.fecha_alta === '2027-09-01'));
    assert.ok(!c.bien(CARMEN, 'api_init').motivosBaja.includes('Fin de curso'));
    assert.ok(!c.como(CARMEN, 'api_renovarCurso', datos).ok);   // dos veces, no
    c.poner('2027-09-06');
    const ini = c.bien(CARMEN, 'api_inicio', '2027-09-03');
    assert.ok(ini.grupos.some(g => g.grupo_id === 'YOGA-SUELO' && g.inscritos === yoga.usuarios.length));
    assert.ok(c.bien(CARMEN, 'api_sesion', 'YOGA-SUELO', '2027-09-03').usuarios.every(u => !u.faltas));
  },
  '«Ya he hablado»: sale de Faltas hasta que vuelve a faltar'() {
    const c = app('2026-11-02');
    const v = () => c.bien(CARMEN, 'api_vigilar').usuarios.filter(u => u.usuario_id === quien.usuario_id && u.grupo_id === quien.grupo_id).length;
    const quien = c.bien(CARMEN, 'api_vigilar').usuarios.find(u => u.grupo_id === 'YOGA-SUELO');
    const falta = f => c.bien(CARMEN, 'api_guardarCeldas', quien.grupo_id, [{ fecha: f, usuario_id: quien.usuario_id, estado: 'NOJ' }]);
    assert.ok(!c.como(LUCIA, 'api_hablado', quien.usuario_id, quien.grupo_id, { motivo: 'Viaje' }).ok);   // no es su grupo
    c.bien(CARMEN, 'api_hablado', quien.usuario_id, quien.grupo_id, { motivo: 'Viaje', nota: 'Vuelve el lunes' });
    assert.strictEqual(v(), 0);
    c.poner('2026-11-04'); falta('2026-11-04');
    assert.strictEqual(v(), 1);
    c.bien(CARMEN, 'api_hablado', quien.usuario_id, quien.grupo_id, { motivo: 'Viaje', hasta: '2026-11-15' });
    c.poner('2026-11-11'); falta('2026-11-09'); falta('2026-11-11');
    assert.strictEqual(v(), 0);
    c.poner('2026-11-16');
    assert.strictEqual(v(), 0);
    falta('2026-11-16');
    assert.strictEqual(v(), 1);
    assert.deepStrictEqual(c.bien(CARMEN, 'api_usuario', quien.usuario_id).seguimiento.map(s => s.hasta), ['2026-11-15', '']);
  },
  'Alguien solo un día: sale ese día, cuenta como persona atendida y no como alta; y se puede quedar'() {
    const c = app('2026-11-06');
    const f = '2026-11-04';
    c.bien(CARMEN, 'api_altaUsuario', 'COSTURA', { usuario_id: '1400', fecha_alta: '2026-11-01' });
    const informe = () => { const i = c.bien(CARMEN, 'api_informe', '2026-11-01', '2026-11-30', 'COSTURA'); return [i.total.usuarios, i.altasBajas[0].altas, i.altasBajas[0].bajas]; };
    const r = c.bien(LUCIA, 'api_altaUsuario', 'COSTURA', { usuario_id: '1450', fecha_alta: f, solo_dia: true });
    const s = c.bien(LUCIA, 'api_sesion', 'COSTURA', f);
    assert.ok(s.usuarios.length === 2 && s.usuarios.find(u => u.usuario_id === '1450').solo_dia);
    c.bien(LUCIA, 'api_guardarSesion', payload(s));
    assert.strictEqual(c.bien(LUCIA, 'api_sesion', 'COSTURA', '2026-11-06').usuarios.length, 1);
    assert.deepStrictEqual(informe(), [2, 1, 0]);
    assert.ok(!c.bien(LUCIA, 'api_init').motivosBaja.includes('Solo un día'));
    assert.ok(!c.como(LUCIA, 'api_deshacerAlta', r.inscripcion_id).ok);   // ya tiene asistencia
    c.bien(LUCIA, 'api_deshacerBaja', r.inscripcion_id);   // «Se queda»
    assert.strictEqual(c.bien(LUCIA, 'api_sesion', 'COSTURA', '2026-11-06').usuarios.length, 2);
    assert.deepStrictEqual(informe(), [2, 2, 0]);
    const otra = c.bien(LUCIA, 'api_altaUsuario', 'COSTURA', { usuario_id: '1451', fecha_alta: '2026-11-06', solo_dia: true });
    c.bien(LUCIA, 'api_deshacerAlta', otra.inscripcion_id);
    assert.strictEqual(c.bien(LUCIA, 'api_sesion', 'COSTURA', '2026-11-06').usuarios.length, 2);
  },
  'Plazas y lista de espera'() {
    const c = app('2026-11-06');
    const g = c.bien(CARMEN, 'api_gestion').grupos.find(x => x.grupo_id === 'COSTURA');
    const guardar = x => c.como(CARMEN, 'api_guardarGrupo', Object.assign({ grupo_id: 'COSTURA', nombre: g.nombre, taller_id: g.taller_id, dias: ['X', 'V'], hora: '18:30', monitoras: g.monitoras, activo: true }, x));
    assert.ok(!guardar({ plazas: '0' }).ok && !guardar({ plazas: 'dos' }).ok && guardar({ plazas: '2' }).ok);
    assert.ok(guardar({}).ok && c.bien(CARMEN, 'api_grupo', 'COSTURA').grupo.plazas === 2);   // sin mandarlas, no cambian
    const alta = (id, x) => c.bien(LUCIA, 'api_altaUsuario', 'COSTURA', Object.assign({ usuario_id: id, fecha_alta: '2026-11-06', avisar: true }, x));
    const primera = alta('1400'); alta('1401');
    assert.ok(alta('1402', { solo_dia: true }).inscripcion_id);   // de visita: no ocupa plaza
    assert.deepStrictEqual(alta('1403').lleno, { plazas: 2, ocupadas: 2 });
    assert.ok(c.bien(CARMEN, 'api_usuariosEnBloque', ['1403', '1404'], 'inscribir', { grupo_id: 'COSTURA', fecha_alta: '2026-11-06', avisar: true }).lleno);
    c.bien(LUCIA, 'api_apuntarEspera', 'COSTURA', { usuario_id: '1403' });
    c.bien(LUCIA, 'api_apuntarEspera', 'COSTURA', { usuario_id: '1404' });
    assert.ok(!c.como(LUCIA, 'api_apuntarEspera', 'COSTURA', { usuario_id: '1403' }).ok && !c.como(LUCIA, 'api_apuntarEspera', 'YOGA-SUELO', { usuario_id: '1450' }).ok);
    assert.deepStrictEqual(c.bien(CARMEN, 'api_informe', '2026-11-01', '2026-11-06', '').espera, [{ taller: 'Costura', personas: 2 }]);
    c.bien(LUCIA, 'api_baja', primera.inscripcion_id, '2026-11-06', 'Otros');
    c.poner('2026-11-07');
    let d = c.bien(LUCIA, 'api_grupo', 'COSTURA');
    assert.deepStrictEqual([d.ocupadas, d.espera.map(e => e.usuario_id)], [1, ['1403', '1404']]);
    // La flecha de la ficha solo sale si de verdad se puede abrir; el admin, siempre.
    d.espera.forEach(e => assert.strictEqual(e.ficha, c.como(LUCIA, 'api_usuario', e.usuario_id).ok));
    assert.ok(d.espera.some(e => !e.ficha) && c.bien(CARMEN, 'api_grupo', 'COSTURA').espera.every(e => e.ficha));
    const deshecha = c.bien(LUCIA, 'api_altaUsuario', 'COSTURA', { usuario_id: '1403', fecha_alta: '2026-11-07', avisar: true });
    c.bien(LUCIA, 'api_deshacerAlta', deshecha.inscripcion_id);   // recupera su puesto
    assert.deepStrictEqual(c.bien(LUCIA, 'api_grupo', 'COSTURA').espera.map(e => e.usuario_id), ['1403', '1404']);
    c.bien(LUCIA, 'api_altaUsuario', 'COSTURA', { usuario_id: '1403', fecha_alta: '2026-11-07', avisar: true });
    d = c.bien(LUCIA, 'api_grupo', 'COSTURA');
    assert.deepStrictEqual([d.ocupadas, d.espera.map(e => e.usuario_id)], [2, ['1404']]);
    c.bien(LUCIA, 'api_quitarEspera', d.espera[0].espera_id);
    assert.strictEqual(c.bien(LUCIA, 'api_grupo', 'COSTURA').espera.length, 0);
    assert.strictEqual(filas(c, 'Lista de espera'), 2);
  },
  'Sustitución: ve el grupo solo esos días, y no cambia sus datos'() {
    const c = app('2026-11-06');
    const ve = () => c.bien(LUCIA, 'api_init').grupos.some(g => g.grupo_id === 'YOGA-SUELO');
    const datos = { grupo_id: 'YOGA-SUELO', email: LUCIA, desde: '2026-11-09', hasta: '2026-11-13' };
    assert.ok(!c.como(LUCIA, 'api_guardarSustitucion', datos).ok);
    c.bien(CARMEN, 'api_guardarSustitucion', datos);
    assert.ok(!c.como(CARMEN, 'api_guardarSustitucion', datos).ok);   // repetida
    assert.ok(!ve());
    c.poner('2026-11-11');
    assert.ok(ve());
    c.bien(LUCIA, 'api_guardarSesion', payload(c.bien(LUCIA, 'api_sesion', 'YOGA-SUELO', '2026-11-09')));
    assert.ok(c.bien(LUCIA, 'api_inicio', '2026-11-11').pendientes.every(p => p.grupo_id !== 'YOGA-SUELO' || p.fecha >= '2026-11-09'));
    const g = c.bien(LUCIA, 'api_gestion').grupos.find(x => x.grupo_id === 'YOGA-SUELO');
    assert.ok(/sustituta/.test(c.como(LUCIA, 'api_guardarGrupo', { grupo_id: g.grupo_id, nombre: 'Otro', taller_id: g.taller_id, dias: ['L'], hora: '10:00', activo: true }).error));
    c.poner('2026-11-14');
    assert.ok(!ve() && !c.como(LUCIA, 'api_sesion', 'YOGA-SUELO', '2026-11-11').ok);
    c.bien(CARMEN, 'api_guardarSustitucion', Object.assign({}, datos, { desde: '2026-11-14', hasta: '2026-11-20' }));
    assert.ok(ve());
    c.bien(CARMEN, 'api_quitarSustitucion', c.bien(CARMEN, 'api_gestion').grupos.find(x => x.grupo_id === 'YOGA-SUELO').sustituciones[0].sustitucion_id);
    assert.ok(!ve());
  },
  'Faltas del trimestre: sin ser seguidas, desde cero en cada uno y con el número y las fechas de Ajustes'() {
    const c = app('2026-11-06');
    const cfg = c.bien(CARMEN, 'api_configuracion').config;
    const poner = x => c.bien(CARMEN, 'api_guardarConfig', Object.assign(cfg, x));
    const id = c.bien(CARMEN, 'api_sesion', 'YOGA-SILLA', '2026-11-05').usuarios[0].usuario_id;
    const marcar = (fecha, estado) => {
      c.poner(fecha);
      const d = c.bien(CARMEN, 'api_sesion', 'YOGA-SILLA', fecha);
      c.bien(CARMEN, 'api_guardarSesion', payload(d, { registros: d.usuarios.map(u => ({ usuario_id: u.usuario_id, estado: u.usuario_id === id ? estado : 'ASI', observaciones: '' })) }));
    };
    const enInicio = () => (c.bien(CARMEN, 'api_vigilar').usuarios.find(u => u.usuario_id === id && u.grupo_id === 'YOGA-SILLA') || {}).faltas || 0;
    const enPase = fecha => c.bien(CARMEN, 'api_sesion', 'YOGA-SILLA', fecha).usuarios.find(u => u.usuario_id === id).faltas;
    poner({ trimestre2: '2026-11-09', trimestre3: '2027-04-01', faltasAviso: 3 });
    ['2026-11-10', '2026-11-12', '2026-11-17', '2026-11-19', '2026-11-24'].forEach((f, k) => marcar(f, k % 2 ? 'ASI' : 'NOJ'));   // alternas
    assert.strictEqual(enInicio(), 3);
    marcar('2026-11-26', 'JUS');
    c.poner('2026-12-01');
    assert.strictEqual(enInicio(), 3);
    assert.strictEqual(enPase('2026-12-01'), 3);
    assert.strictEqual(enPase('2026-11-24'), 0);   // ese día llevaba 2
    poner({ faltasAviso: 4 });
    assert.strictEqual(enInicio(), 0);
    assert.strictEqual(enPase('2026-12-01'), 0);
    poner({ faltasAviso: 2, trimestre2: '2026-11-16' });   // la del día 10 pasa al trimestre anterior
    assert.strictEqual(enInicio(), 2);
    poner({ trimestre2: '2026-11-30' });
    assert.strictEqual(enInicio(), 0);
    assert.strictEqual(c.inicioTrimestre_(c.config_(), '2027-05-01'), '2027-04-01');
    assert.strictEqual(c.inicioTrimestre_(c.config_(), '2026-08-01'), '');
  },
  'Las faltas se suman por grupo: las de grupos distintos, no'() {
    const c = app('2026-11-05');
    const cfg = c.bien(CARMEN, 'api_configuracion').config;
    c.bien(CARMEN, 'api_guardarConfig', Object.assign(cfg, { faltasAviso: 2 }));
    // La misma persona, en los dos grupos que tienen clase
    const id = c.bien(CARMEN, 'api_sesion', 'YOGA-SILLA', '2026-11-05').usuarios[0].usuario_id;
    const falta = (grupo, fecha) => {
      c.poner(fecha);
      const d = c.bien(CARMEN, 'api_sesion', grupo, fecha);
      assert.ok(d.usuarios.some(u => u.usuario_id === id), 'no está en ' + grupo);
      c.bien(CARMEN, 'api_guardarSesion', payload(d, { registros: d.usuarios.map(u => ({ usuario_id: u.usuario_id, estado: u.usuario_id === id ? 'NOJ' : 'ASI', observaciones: '' })) }));
    };
    const enInicio = () => c.bien(CARMEN, 'api_vigilar').usuarios.filter(u => u.usuario_id === id).map(u => u.grupo_id + ':' + u.faltas);
    if (!c.bien(CARMEN, 'api_sesion', 'YOGA-SUELO', '2026-11-05').usuarios.some(u => u.usuario_id === id)) {
      c.bien(CARMEN, 'api_altaUsuario', 'YOGA-SUELO', { usuario_id: id, fecha_alta: '2026-11-01' });
    }
    falta('YOGA-SILLA', '2026-11-05');
    falta('YOGA-SUELO', '2026-11-06');
    assert.deepStrictEqual(enInicio(), []);   // una en cada grupo: no llega a 2
    falta('YOGA-SILLA', '2026-11-10');
    assert.deepStrictEqual(enInicio(), ['YOGA-SILLA:2']);
  },
  'Faltas y porcentaje'() {
    const c = app('2026-11-06');
    const f = (fecha, tipo) => ({ fecha, tipo });
    assert.strictEqual(c.contarFaltas_([f('1', 'ausente'), f('2', 'presente'), f('3', 'neutro'), f('4', 'ausente')]), 2);
    const t = c.bien(CARMEN, 'api_informe', '2026-10-01', '2026-10-31', '').total;
    // Ficha: el horario de cada grupo y la última vez que vino (no la última falta)
    const todos = c.bien(CARMEN, 'api_sesion', 'YOGA-SILLA', '2026-11-05');
    const id = todos.usuarios[0].usuario_id;
    const guardar = (fecha, estado) => {
      const d = c.bien(CARMEN, 'api_sesion', 'YOGA-SILLA', fecha);
      c.bien(CARMEN, 'api_guardarSesion', payload(d, { registros: d.usuarios.map(u => ({ usuario_id: u.usuario_id, estado, observaciones: '' })) }));
    };
    const presente = c.bien(CARMEN, 'api_init').estados.find(e => e.tipo === 'presente').codigo;
    guardar('2026-11-03', presente); guardar('2026-11-05', 'NOJ');
    const ficha = c.bien(CARMEN, 'api_usuario', id);
    assert.strictEqual(ficha.ultima.fecha, '2026-11-03');
    assert.strictEqual(ficha.inscripciones.find(i => i.grupo_id === 'YOGA-SILLA').dias, 'M,J');
    const suyos = c.bien(LUCIA, 'api_usuariosGestion', '').usuarios;
    const ajeno = suyos.find(u => !u.propio);
    assert.ok(ajeno && !c.como(LUCIA, 'api_usuario', ajeno.usuario_id).ok);
    // Todas juntas: las mismas fichas que de una en una, y a la monitora solo las que puede abrir.
    const suya = suyos.find(u => !u.propio && u.usuario_id !== ajeno.usuario_id).usuario_id;
    c.bien(CARMEN, 'api_altaUsuario', 'COSTURA', { usuario_id: suya, fecha_alta: '2026-11-06' });
    [CARMEN, LUCIA].forEach(quien => {
      const todas = c.bien(quien, 'api_fichas');
      assert.ok(todas.length);
      todas.forEach(f => assert.deepStrictEqual(f, c.bien(quien, 'api_usuario', f.usuario.usuario_id)));
    });
    assert.ok(!c.bien(LUCIA, 'api_fichas').some(f => f.usuario.usuario_id === ajeno.usuario_id));
    assert.ok(c.bien(CARMEN, 'api_fichas').some(f => f.usuario.usuario_id === ajeno.usuario_id));
    assert.ok(Math.abs(t.porcentaje - 100 * t.presentes / (t.presentes + t.ausentes)) < 0.1 || Math.abs(t.porcentaje - t.presentes / (t.presentes + t.ausentes)) < 0.001);
  }
};

pruebas['Dar acceso a una monitora: el correo lleva la página para instalar la app'] = () => {
  const c = app('2026-11-06');
  const url = c.bien(CARMEN, 'api_configuracion').urlInstalar;
  assert.ok(/^https:.*\/instalar\.html$/.test(url));
  assert.ok(fs.readFileSync(path.join(RAIZ, 'pwa', 'instalar.html'), 'utf8').includes("DIRECCION = '" + url + "'"));
  const datos = { email: 'nueva@ejemplo.test', nombre: 'Nueva', rol: 'monitora', activa: true };
  assert.ok(!c.como(LUCIA, 'api_guardarMonitora', datos, true).ok);
  assert.strictEqual(c.bien(CARMEN, 'api_guardarMonitora', datos, true).avisada, true);
  const correo = c.SIM.correos[c.SIM.correos.length - 1];
  assert.ok(correo.to === datos.email && correo.body.includes(url) && correo.body.includes(datos.email));
};

// La página para instalar la app: montada con los pasos de la guía, y sin que ocupe el sitio de la app sin conexión
pruebas['Página para instalar la app'] = () => {
  const dir = path.join(RAIZ, 'pwa');
  const pagina = fs.readFileSync(path.join(dir, 'instalar.html'), 'utf8');
  assert.ok(pagina.includes('<ol>__PASOS_LISTA__</ol>') && !/__QR|__DIRECCION__/.test(pagina));
  assert.ok(/, 'Pasar lista', \[[^\]]*'[^\]]*\]/.test(fs.readFileSync(path.join(RAIZ, 'ClienteGuia.html'), 'utf8')));
  assert.ok(!/<(script|link|img)[^>]+(src|href)="https?:/.test(pagina), 'no carga nada de fuera');
  const oyentes = {};
  const guardadas = [];
  const cache = { put: (k) => guardadas.push(k), addAll: () => {} };
  const self = { addEventListener: (n, f) => { oyentes[n] = f; }, location: { origin: 'https://x.io' }, registration: { scope: 'https://x.io/A/' } };
  const inmediata = (v) => ({ then: (f) => { const r = f(v); return r && r.then ? r : inmediata(r); }, catch: () => inmediata(v) });
  new Function('self', 'caches', 'fetch', fs.readFileSync(path.join(dir, 'sw.js'), 'utf8'))(self,
    { open: () => inmediata(cache), match: () => inmediata(null) }, () => inmediata({ ok: true, clone: () => ({}) }));
  const abrir = (url) => { guardadas.length = 0; oyentes.fetch({ request: { method: 'GET', url, mode: 'navigate' }, respondWith: () => {} }); return guardadas.length; };
  assert.deepStrictEqual(['', 'index.html', '?v=2', 'instalar.html', 'privacidad.html'].map(u => abrir('https://x.io/A/' + u)), [1, 1, 1, 0, 0]);
};

let mal = 0;
Object.keys(pruebas).forEach(n => {
  try { pruebas[n](); console.log('bien  ' + n); } catch (e) { mal++; console.log('MAL   ' + n + '\n' + (e.stack || e)); }
});
console.log(mal ? mal + ' con fallos' : 'Todo bien');
process.exitCode = mal ? 1 : 0;
