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
  ['Config', 'Repo', 'Auth', 'Servicio', 'Api', 'Admin', 'Informes', 'Importar', 'Copias', 'Setup', 'Main'].forEach(n => cargar(n + '.gs'));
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
  'Justificada: aparte, sin bajar el % ni contar como falta seguida'() {
    const c = app('2026-11-06');
    const f = (fecha, tipo) => ({ fecha, tipo });
    assert.strictEqual(c.faltasSeguidas_([f('1', 'ausente'), f('2', 'justificado'), f('3', 'ausente')]), 2);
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
  'Faltas seguidas y porcentaje'() {
    const c = app('2026-11-06');
    const f = (fecha, tipo) => ({ fecha, tipo });
    assert.strictEqual(c.faltasSeguidas_([f('1', 'presente'), f('2', 'ausente'), f('3', 'neutro'), f('4', 'ausente')]), 2);
    assert.strictEqual(c.faltasSeguidas_([f('1', 'ausente'), f('2', 'presente')]), 0);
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
    assert.ok(Math.abs(t.porcentaje - 100 * t.presentes / (t.presentes + t.ausentes)) < 0.1 || Math.abs(t.porcentaje - t.presentes / (t.presentes + t.ausentes)) < 0.001);
  }
};

let mal = 0;
Object.keys(pruebas).forEach(n => {
  try { pruebas[n](); console.log('bien  ' + n); } catch (e) { mal++; console.log('MAL   ' + n + '\n' + (e.stack || e)); }
});
console.log(mal ? mal + ' con fallos' : 'Todo bien');
process.exitCode = mal ? 1 : 0;
