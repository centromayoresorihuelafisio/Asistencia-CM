// pwa/build.js — Monta la app instalable (PWA, 6-nov-2026) con el mismo código que la web app de Apps Script:
// Index.html, Estilos.html y Cliente.html (con sus trozos, pwa/cliente.js) tal cual, más pwa/api.js (fetch en vez de google.script.run),
// pwa/pwa.css, el manifiesto, el service worker y los iconos de pwa/iconos/. No hay una segunda copia del cliente.
//
// Uso (desde la raíz del repositorio):
//   node pwa/build.js         → pwa/dist/  (lo que se publica; lo hace solo .github/workflows/pwa.yml)
//   node pwa/build.js --sim   → sim/pwa/   (para probar en el ordenador con la simulación de hojas, sin Google)
// Servir la prueba: python -m http.server 8932 --bind 127.0.0.1 --directory sim/pwa
// Abrir: http://127.0.0.1:8932/index.html (parámetros de sim/build.js; cuentas de prueba en sim/pwa-mock.js).
// Con la variable de entorno URL_SERVIDOR, la dirección /exec queda puesta en la PWA (la usa .github/workflows/pwa.yml).
'use strict';
const fs = require('fs'), p = require('path'), crypto = require('crypto');
const montarCliente = require('./cliente.js');

const PWA = __dirname, RAIZ = p.join(PWA, '..'), SIM = p.join(RAIZ, 'sim');
const conSim = process.argv.indexOf('--sim') >= 0;
const SALIDA = conSim ? p.join(SIM, 'pwa') : p.join(PWA, 'dist');

const leer = function (ruta) { return fs.readFileSync(ruta, 'utf8'); };
const script = function (codigo) { return '<script>\n' + codigo + '\n</script>'; };

function reemplazarUnaVez(texto, buscado, nuevo) {
  const partes = texto.split(buscado);
  if (partes.length !== 2) throw new Error('En Index.html tiene que haber exactamente un «' + buscado + '».');
  return partes[0] + nuevo + partes[1];
}

// ---------- Página ----------

const cabeza = [
  '<meta name="viewport" content="width=device-width, initial-scale=1">',
  '<meta name="theme-color" content="#eeefef">',
  '<meta name="mobile-web-app-capable" content="yes">',
  '<link rel="manifest" href="manifest.json">',
  '<link rel="icon" href="iconos/icono.svg" type="image/svg+xml">',
  '<link rel="icon" href="iconos/icono-192.png" sizes="192x192" type="image/png">',
  '<link rel="apple-touch-icon" href="iconos/apple-touch-icon.png">'
].join('\n    ');

let codigoAntes = '';
// ID de cliente OAuth de Google (6-dic-2026): GOOGLE_CLIENT_ID de Config.gs, el mismo con el que el servidor comprueba
// la cuenta. En la simulación, uno de prueba (sim/pwa-mock.js hace de Google).
const ID_GOOGLE_SIM = 'simulacion.apps.googleusercontent.com';
const configGs = leer(p.join(RAIZ, 'Config.gs'));
const lineaIdGoogle = (configGs.match(/^const GOOGLE_CLIENT_ID = '([^']*)';$/m) || [])[0];
if (!lineaIdGoogle) throw new Error("No se encuentra «const GOOGLE_CLIENT_ID = '…';» en Config.gs.");
const idGoogle = conSim ? ID_GOOGLE_SIM : lineaIdGoogle.match(/'([^']*)'/)[1];
if (!/\.apps\.googleusercontent\.com$/.test(idGoogle)) {
  throw new Error('Falta GOOGLE_CLIENT_ID en Config.gs (el ID de cliente OAuth de Google Cloud, acaba en .apps.googleusercontent.com).');
}

if (conSim) {
  // La simulación de hojas y del servidor: el código real de los .gs, en el navegador
  const gs = ['Config', 'Repo', 'Auth', 'Servicio', 'Api', 'Admin', 'Informes', 'Importar', 'Copias', 'Cambios', 'Curso', 'Seguimiento', 'Setup', 'Main']
    .map(function (n) {
      const codigo = n === 'Config' ? configGs.replace(lineaIdGoogle, () => "const GOOGLE_CLIENT_ID = '" + ID_GOOGLE_SIM + "';")
        : leer(p.join(RAIZ, n + '.gs'));
      return script(codigo);
    }).join('\n');
  codigoAntes = '<script src="../mock.js"></script>\n' + gs + '\n<script src="../datos.js"></script>\n' +
    '<script src="../pwa-mock.js"></script>\n';
}

let pagina = leer(p.join(RAIZ, 'Index.html'));
pagina = reemplazarUnaVez(pagina, "<?!= include('Estilos'); ?>",
  cabeza + '\n' + leer(p.join(RAIZ, 'Estilos.html')) + '\n<style>\n' + leer(p.join(PWA, 'pwa.css')) + '</style>');
// Dirección /exec del servidor (9-nov-2026): la variable URL_SERVIDOR de GitHub Actions (Settings › Secrets and
// variables › Actions › Variables). No está en el repositorio. Sin ella, la PWA la pide en la pantalla de entrada.
// En la simulación, una dirección de prueba que atiende sim/pwa-mock.js.
const urlServidor = conSim ? 'https://script.google.com/macros/s/SIMULACION/exec' : String(process.env.URL_SERVIDOR || '').trim();
if (urlServidor && !/^https:\/\/script\.google\.com\/(a\/[^/]+\/)?macros\/s\/[\w-]+\/exec$/.test(urlServidor)) {
  throw new Error('URL_SERVIDOR no es una dirección de Apps Script terminada en /exec.');
}
const apiJs = leer(p.join(PWA, 'api.js'));
if (apiJs.split("'__URL_SERVIDOR__'").length !== 2) throw new Error("Falta '__URL_SERVIDOR__' en pwa/api.js.");
if (apiJs.split("'__GOOGLE_CLIENT_ID__'").length !== 2) throw new Error("Falta '__GOOGLE_CLIENT_ID__' en pwa/api.js.");
pagina = reemplazarUnaVez(pagina, "<?!= include('Cliente'); ?>",
  codigoAntes + script(apiJs.replace("'__URL_SERVIDOR__'", () => JSON.stringify(urlServidor))
    .replace("'__GOOGLE_CLIENT_ID__'", () => JSON.stringify(idGoogle))) + '\n' + montarCliente());
if (pagina.indexOf('<?') >= 0) throw new Error('Queda alguna etiqueta de plantilla de Apps Script (<? … ?>) en la página.');

// ---------- Iconos ----------

// Los iconos están hechos en pwa/iconos/ (5-dic-2026, con la skill de iconos): icono.svg, icono-512.png e
// icono-192.png con fondo transparente, e icono-maskable-512.png y apple-touch-icon.png con fondo liso del color
// de fondo de la app (#f4f6f9, el background_color del manifiesto), así la pantalla de carga no enseña un recuadro.
// Si cambia el fondo de la app, hay que regenerar esos dos y cambiar el manifiesto a la vez.
const DIR_ICONOS = p.join(PWA, 'iconos');
const ARCHIVOS_ICONOS = ['icono.svg', 'icono-512.png', 'icono-192.png', 'icono-maskable-512.png', 'apple-touch-icon.png'];
const iconos = ARCHIVOS_ICONOS.map(function (n) { return fs.readFileSync(p.join(DIR_ICONOS, n)); });
// El icono de la web app (/exec) es el mismo dibujo, dentro de Main.gs (ICONO_APP_SVG): tienen que ser iguales
const svgMain = (leer(p.join(RAIZ, 'Main.gs')).match(/const ICONO_APP_SVG = ([\s\S]*?);\n/) || [])[1];
if (!svgMain) throw new Error('No se encuentra ICONO_APP_SVG en Main.gs.');
if (new Function('return ' + svgMain)() !== leer(p.join(DIR_ICONOS, 'icono.svg')).trim()) {
  throw new Error('ICONO_APP_SVG de Main.gs no es igual que pwa/iconos/icono.svg.');
}

// ---------- Página para instalar la app (26-dic-2026) ----------

// Los pasos de «Pasar lista» salen de la guía de la app (ClienteGuia.html), para no tenerlos escritos dos veces
const pasosLista = (leer(p.join(RAIZ, 'ClienteGuia.html')).match(/, 'Pasar lista', (\[[^\]]*\])/) || [])[1];
if (!pasosLista) throw new Error('No se encuentran los pasos de «Pasar lista» en ClienteGuia.html.');
const instalar = leer(p.join(PWA, 'instalar.html'));
if (instalar.split('<ol>__PASOS_LISTA__</ol>').length !== 2) throw new Error('Falta __PASOS_LISTA__ en pwa/instalar.html.');
const paginaInstalar = instalar.replace('<ol>__PASOS_LISTA__</ol>', () => '<ol>' + new Function('return ' + pasosLista)().map(function (t) {
  return '<li><span>' + t.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span></li>';
}).join('') + '</ol>');

// ---------- Escribir ----------

const manifiesto = leer(p.join(PWA, 'manifest.json'));
const version = crypto.createHash('sha1').update(pagina + manifiesto).update(Buffer.concat(iconos)).digest('hex').slice(0, 10);
const sw = leer(p.join(PWA, 'sw.js')).split('__VERSION__').join(version);
if (sw.indexOf(version) < 0) throw new Error('Falta __VERSION__ en pwa/sw.js.');

fs.rmSync(SALIDA, { recursive: true, force: true });
fs.mkdirSync(p.join(SALIDA, 'iconos'), { recursive: true });
fs.writeFileSync(p.join(SALIDA, 'index.html'), pagina);
fs.writeFileSync(p.join(SALIDA, 'manifest.json'), manifiesto);
fs.writeFileSync(p.join(SALIDA, 'sw.js'), sw);
fs.writeFileSync(p.join(SALIDA, 'instalar.html'), paginaInstalar);
fs.copyFileSync(p.join(PWA, 'privacidad.html'), p.join(SALIDA, 'privacidad.html'));   // política de privacidad (pantalla de Google)
ARCHIVOS_ICONOS.forEach(function (n, i) { fs.writeFileSync(p.join(SALIDA, 'iconos', n), iconos[i]); });
fs.writeFileSync(p.join(SALIDA, '.nojekyll'), '');   // GitHub Pages: servir tal cual

console.log(p.relative(RAIZ, SALIDA) + '/ listo · versión ' + version + ' · ' + pagina.length + ' caracteres');
