/**
 * Main.gs — Entrada de la web app y menú de la hoja.
 */

/**
 * Icono de la app en la pestaña del navegador y en la pantalla de inicio del móvil (desde el 5-dic-2026, el de la
 * skill de iconos: una hoja con cabecera verde azulado y una lista de tres presentes y un ausente, sin fondo).
 * Apps Script solo lo pone con setFaviconUrl, que pide una URL.
 * - ICONO_APP_URL: si algún día el icono está alojado en una dirección https (por ejemplo, el icono-192.png de la
 *   PWA), se pone aquí y se usa esa.
 * - Si está vacía, se prueba con el propio dibujo como dirección data: (no hay que alojar nada). Si Google no la
 *   acepta, se sigue sin icono: la app se abre igual.
 * ICONO_APP_SVG tiene que ser igual que pwa/iconos/icono.svg (pwa/build.js lo comprueba al montar la PWA).
 */
const ICONO_APP_URL = '';
const ICONO_APP_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><filter id="bajo" x="-20%" y="-20%" width=' +
  '"140%" height="140%"><feGaussianBlur stdDeviation="7"/></filter><clipPath id="c1"><path d="M136 72H320L376 128' +
  'V428H136Z"/></clipPath><linearGradient id="g2" gradientUnits="userSpaceOnUse" x1="170" y1="170" x2="470" y2="4' +
  '70"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient><mask id="m3"><re' +
  'ct width="512" height="512" fill="url(#g2)"/></mask><g id="f4" fill="#000" stroke="#000"><circle cx="188" cy="' +
  '184" r="22" stroke="none"/><circle cx="188" cy="248" r="22" stroke="none"/><circle cx="188" cy="312" r="22" st' +
  'roke="none"/><circle cx="188" cy="376" r="22" stroke="none"/></g></defs><g transform="translate(256 262) scale' +
  '(1.15) translate(-256 -262)"><g filter="url(#bajo)" opacity=".35" transform="translate(0 8)"><path d="M136 72H' +
  '320L376 128V440H136Z" fill="#000"/></g><path d="M136 72H320L376 128V440H136Z" fill="#CFD8DC"/><path d="M136 72' +
  'H320L376 128V428H136Z" fill="#fff"/><g clip-path="url(#c1)"><rect x="136" y="72" width="240" height="64" fill=' +
  '"#00897B"/></g><path d="M320 72V128H376Z" fill="#004D40" opacity=".35"/><path d="M320 72V118a10 10 0 0 0 10 10' +
  'H376Z" fill="#B2DFDB"/><rect x="164" y="96" width="110" height="16" rx="4" fill="#fff" opacity=".9"/><g clip-p' +
  'ath="url(#c1)"><g mask="url(#m3)" opacity="0.14"><use href="#f4" transform="translate(0 0)"/><use href="#f4" t' +
  'ransform="translate(3 3)"/><use href="#f4" transform="translate(6 6)"/><use href="#f4" transform="translate(9 ' +
  '9)"/><use href="#f4" transform="translate(12 12)"/><use href="#f4" transform="translate(15 15)"/><use href="#f' +
  '4" transform="translate(18 18)"/><use href="#f4" transform="translate(21 21)"/><use href="#f4" transform="tran' +
  'slate(24 24)"/><use href="#f4" transform="translate(27 27)"/><use href="#f4" transform="translate(30 30)"/><us' +
  'e href="#f4" transform="translate(33 33)"/><use href="#f4" transform="translate(36 36)"/><use href="#f4" trans' +
  'form="translate(39 39)"/><use href="#f4" transform="translate(42 42)"/><use href="#f4" transform="translate(45' +
  ' 45)"/><use href="#f4" transform="translate(48 48)"/><use href="#f4" transform="translate(51 51)"/><use href="' +
  '#f4" transform="translate(54 54)"/><use href="#f4" transform="translate(57 57)"/><use href="#f4" transform="tr' +
  'anslate(60 60)"/><use href="#f4" transform="translate(63 63)"/><use href="#f4" transform="translate(66 66)"/><' +
  'use href="#f4" transform="translate(69 69)"/><use href="#f4" transform="translate(72 72)"/><use href="#f4" tra' +
  'nsform="translate(75 75)"/><use href="#f4" transform="translate(78 78)"/><use href="#f4" transform="translate(' +
  '81 81)"/><use href="#f4" transform="translate(84 84)"/><use href="#f4" transform="translate(87 87)"/><use href' +
  '="#f4" transform="translate(90 90)"/><use href="#f4" transform="translate(93 93)"/><use href="#f4" transform="' +
  'translate(96 96)"/><use href="#f4" transform="translate(99 99)"/><use href="#f4" transform="translate(102 102)' +
  '"/><use href="#f4" transform="translate(105 105)"/><use href="#f4" transform="translate(108 108)"/><use href="' +
  '#f4" transform="translate(111 111)"/><use href="#f4" transform="translate(114 114)"/><use href="#f4" transform' +
  '="translate(117 117)"/><use href="#f4" transform="translate(120 120)"/><use href="#f4" transform="translate(12' +
  '3 123)"/><use href="#f4" transform="translate(126 126)"/><use href="#f4" transform="translate(129 129)"/><use ' +
  'href="#f4" transform="translate(132 132)"/><use href="#f4" transform="translate(135 135)"/><use href="#f4" tra' +
  'nsform="translate(138 138)"/><use href="#f4" transform="translate(141 141)"/><use href="#f4" transform="transl' +
  'ate(144 144)"/><use href="#f4" transform="translate(147 147)"/><use href="#f4" transform="translate(150 150)"/' +
  '><use href="#f4" transform="translate(153 153)"/><use href="#f4" transform="translate(156 156)"/><use href="#f' +
  '4" transform="translate(159 159)"/><use href="#f4" transform="translate(162 162)"/><use href="#f4" transform="' +
  'translate(165 165)"/><use href="#f4" transform="translate(168 168)"/><use href="#f4" transform="translate(171 ' +
  '171)"/><use href="#f4" transform="translate(174 174)"/><use href="#f4" transform="translate(177 177)"/><use hr' +
  'ef="#f4" transform="translate(180 180)"/><use href="#f4" transform="translate(183 183)"/><use href="#f4" trans' +
  'form="translate(186 186)"/><use href="#f4" transform="translate(189 189)"/><use href="#f4" transform="translat' +
  'e(192 192)"/><use href="#f4" transform="translate(195 195)"/><use href="#f4" transform="translate(198 198)"/><' +
  'use href="#f4" transform="translate(201 201)"/><use href="#f4" transform="translate(204 204)"/><use href="#f4"' +
  ' transform="translate(207 207)"/><use href="#f4" transform="translate(210 210)"/><use href="#f4" transform="tr' +
  'anslate(213 213)"/><use href="#f4" transform="translate(216 216)"/><use href="#f4" transform="translate(219 21' +
  '9)"/><use href="#f4" transform="translate(222 222)"/><use href="#f4" transform="translate(225 225)"/><use href' +
  '="#f4" transform="translate(228 228)"/><use href="#f4" transform="translate(231 231)"/><use href="#f4" transfo' +
  'rm="translate(234 234)"/><use href="#f4" transform="translate(237 237)"/><use href="#f4" transform="translate(' +
  '240 240)"/><use href="#f4" transform="translate(243 243)"/><use href="#f4" transform="translate(246 246)"/><us' +
  'e href="#f4" transform="translate(249 249)"/><use href="#f4" transform="translate(252 252)"/><use href="#f4" t' +
  'ransform="translate(255 255)"/><use href="#f4" transform="translate(258 258)"/><use href="#f4" transform="tran' +
  'slate(261 261)"/><use href="#f4" transform="translate(264 264)"/><use href="#f4" transform="translate(267 267)' +
  '"/><use href="#f4" transform="translate(270 270)"/><use href="#f4" transform="translate(273 273)"/><use href="' +
  '#f4" transform="translate(276 276)"/><use href="#f4" transform="translate(279 279)"/><use href="#f4" transform' +
  '="translate(282 282)"/><use href="#f4" transform="translate(285 285)"/><use href="#f4" transform="translate(28' +
  '8 288)"/><use href="#f4" transform="translate(291 291)"/><use href="#f4" transform="translate(294 294)"/><use ' +
  'href="#f4" transform="translate(297 297)"/><use href="#f4" transform="translate(300 300)"/><use href="#f4" tra' +
  'nsform="translate(303 303)"/><use href="#f4" transform="translate(306 306)"/><use href="#f4" transform="transl' +
  'ate(309 309)"/><use href="#f4" transform="translate(312 312)"/><use href="#f4" transform="translate(315 315)"/' +
  '><use href="#f4" transform="translate(318 318)"/><use href="#f4" transform="translate(321 321)"/><use href="#f' +
  '4" transform="translate(324 324)"/><use href="#f4" transform="translate(327 327)"/><use href="#f4" transform="' +
  'translate(330 330)"/><use href="#f4" transform="translate(333 333)"/><use href="#f4" transform="translate(336 ' +
  '336)"/><use href="#f4" transform="translate(339 339)"/><use href="#f4" transform="translate(342 342)"/><use hr' +
  'ef="#f4" transform="translate(345 345)"/><use href="#f4" transform="translate(348 348)"/><use href="#f4" trans' +
  'form="translate(351 351)"/><use href="#f4" transform="translate(354 354)"/><use href="#f4" transform="translat' +
  'e(357 357)"/><use href="#f4" transform="translate(360 360)"/><use href="#f4" transform="translate(363 363)"/><' +
  'use href="#f4" transform="translate(366 366)"/><use href="#f4" transform="translate(369 369)"/><use href="#f4"' +
  ' transform="translate(372 372)"/><use href="#f4" transform="translate(375 375)"/><use href="#f4" transform="tr' +
  'anslate(378 378)"/><use href="#f4" transform="translate(381 381)"/><use href="#f4" transform="translate(384 38' +
  '4)"/><use href="#f4" transform="translate(387 387)"/><use href="#f4" transform="translate(390 390)"/><use href' +
  '="#f4" transform="translate(393 393)"/><use href="#f4" transform="translate(396 396)"/><use href="#f4" transfo' +
  'rm="translate(399 399)"/><use href="#f4" transform="translate(402 402)"/><use href="#f4" transform="translate(' +
  '405 405)"/><use href="#f4" transform="translate(408 408)"/><use href="#f4" transform="translate(411 411)"/><us' +
  'e href="#f4" transform="translate(414 414)"/><use href="#f4" transform="translate(417 417)"/></g></g><circle c' +
  'x="188" cy="184" r="22" fill="#43A047"/><polyline points="177,185 185,193 200,178" fill="none" stroke="#fff" s' +
  'troke-width="7" stroke-linecap="round" stroke-linejoin="round"/><rect x="226" y="177" width="120" height="14" ' +
  'rx="4" fill="#CFD8DC"/><circle cx="188" cy="248" r="22" fill="#43A047"/><polyline points="177,249 185,257 200,' +
  '242" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><rect x="226" ' +
  'y="241" width="96" height="14" rx="4" fill="#CFD8DC"/><circle cx="188" cy="312" r="22" fill="#E53935"/><path d' +
  '="M180 304l16 16M196 304l-16 16" stroke="#fff" stroke-width="6" stroke-linecap="round"/><rect x="226" y="305" ' +
  'width="110" height="14" rx="4" fill="#CFD8DC"/><circle cx="188" cy="376" r="22" fill="#43A047"/><polyline poin' +
  'ts="177,377 185,385 200,370" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin' +
  '="round"/><rect x="226" y="369" width="84" height="14" rx="4" fill="#CFD8DC"/></g></svg>';

/**
 * Enlace de la web app (/exec o /dev). Desde el 6-nov-2026 solo abre la app a quien Google identifique con su
 * correo (la propietaria o una monitora activa de la hoja Monitoras, Auth.gs). A cualquier otra persona le
 * enseña una página que la manda a la app instalable, que va con usuario y contraseña.
 */
function doGet() {
  if (!identificarMonitora_()) return paginaUsarApp_();
  const salida = HtmlService.createTemplateFromFile('Index').evaluate()
    .setTitle('Asistencia talleres')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  try {
    salida.setFaviconUrl(ICONO_APP_URL ||
      'data:image/svg+xml;base64,' + Utilities.base64Encode(ICONO_APP_SVG, Utilities.Charset.UTF_8));
  } catch (e) {
    console.warn('No se ha podido poner el icono de la app: ' + e);
  }
  return salida;
}

/** Página del enlace /exec para quien no tiene acceso por su cuenta de Google: lleva a la app instalable. */
function paginaUsarApp_() {
  const html = '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Asistencia talleres</title>' +
    '<style>body{margin:0;font-family:system-ui,Roboto,Arial,sans-serif;background:#f4f6f9;color:#1f2a3a}' +
    'main{max-width:440px;margin:48px auto;padding:28px 24px;background:#fff;border-radius:28px;text-align:center;' +
    'box-shadow:0 1px 2px rgba(60,64,67,.3),0 1px 3px 1px rgba(60,64,67,.15)}h1{font-size:22px;margin:0 0 12px}' +
    'p{font-size:17px;line-height:1.45;color:#5f6368;margin:0 0 20px}a{display:inline-block;padding:14px 24px;border-radius:999px;' +
    'background:#1f2a44;color:#fff;text-decoration:none;font-weight:600;font-size:17px}</style></head><body><main>' +
    '<h1>Asistencia talleres</h1><p>Esta aplicación se usa desde la app instalada, con el usuario y la contraseña ' +
    'que te ha dado la administración.</p><a href="' + URL_PWA + '" target="_top">Abrir la app</a></main></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle('Asistencia talleres')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * Entrada de la app instalable (PWA, 6-nov-2026). La PWA envía un POST con Content-Type text/plain (así el
 * navegador no hace la consulta previa de CORS) y el cuerpo { action, args, token } en JSON. Responde en JSON lo
 * mismo que las funciones api_* (Api.gs, atenderPWA_). Quién entra lo dice la sesión del token (Auth.gs, comprobarSesionPWA_).
 */
function doPost(e) {
  let respuesta;
  try {
    respuesta = atenderPWA_(e && e.postData ? e.postData.contents : '');
  } catch (err) {
    console.error(err && err.stack ? err.stack : String(err));
    respuesta = { ok: false, error: 'Ha ocurrido un error inesperado. Inténtalo de nuevo y, si se repite, avisa a la persona administradora.' };
  }
  return ContentService.createTextOutput(JSON.stringify(respuesta)).setMimeType(ContentService.MimeType.JSON);
}

function include(nombre) {
  return HtmlService.createHtmlOutputFromFile(nombre).getContent();
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Asistencia')
    .addItem('Configuración inicial (setup)', 'menuSetup')
    .addItem('Importar usuarios desde hoja…', 'menuImportar')
    .addItem('Importar usuarios del documento del centro…', 'menuImportarCentro')
    .addItem('Validar datos', 'menuValidar')
    .addSeparator()
    .addItem('Crear o recuperar el acceso de administración', 'menuAccesoAdmin')
    .addToUi();
}

/** Ejecuta una acción del menú y muestra el error de forma comprensible. */
function ejecutarMenu_(fn) {
  const ui = SpreadsheetApp.getUi();
  try {
    soloAdmin_();
    fn(ui);
  } catch (e) {
    if (!(e && e.paraUsuario)) console.error(e && e.stack ? e.stack : String(e));
    ui.alert('No se ha podido completar', e && e.paraUsuario ? e.message : 'Error inesperado: ' + e, ui.ButtonSet.OK);
  }
}

function menuSetup() {
  ejecutarMenu_(function (ui) {
    const informe = setup();
    ui.alert('Configuración inicial', informe.join('\n'), ui.ButtonSet.OK);
  });
}

function menuValidar() {
  ejecutarMenu_(function (ui) {
    const avisos = validarDatos();
    const texto = avisos.length
      ? avisos.slice(0, 40).join('\n') + (avisos.length > 40 ? '\n… y ' + (avisos.length - 40) + ' avisos más.' : '')
      : 'Todo correcto: no se ha encontrado ningún problema.';
    ui.alert('Validar datos', texto, ui.ButtonSet.OK);
  });
}

/**
 * Primera cuenta de la app instalable o recuperar el acceso (9-nov-2026): a quien ejecuta el menú (admin) le pone
 * usuario y una contraseña temporal, que tendrá que cambiar al entrar (Auth.gs, recuperarAccesoAdmin_).
 */
function menuAccesoAdmin() {
  ejecutarMenu_(function (ui) {
    const r = recuperarAccesoAdmin_(soloAdmin_());
    ui.alert('Acceso de administración',
      'Entra en la app instalada (' + URL_PWA + ') con:\n\nUsuario: ' + r.usuario + '\nContraseña temporal: ' + r.contrasena +
      '\n\nAl entrar te pedirá una contraseña tuya.', ui.ButtonSet.OK);
  });
}
