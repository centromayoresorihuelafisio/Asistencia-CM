// Simulación del servidor para la app instalable (PWA, 6-nov-2026). La carga `node pwa/build.js --sim`, después de
// mock.js, los .gs y datos.js. Hace que fetch a script.google.com llame a doPost (Main.gs) en el propio navegador,
// como haría Google, y quita google.script para que la app use el camino de la PWA (pwa/api.js).
// Entrada con Google (6-dic-2026): hace de Google Identity Services (window.google.accounts.id) con un botón por
// cuenta de prueba (las de la hoja Monitoras y «Rosa», que no está) y de tokeninfo (UrlFetchApp).
// En la consola: SIM.offline = true, SIM.peticiones (cuerpos enviados, sin token ni idToken), SIM.correos.
(function () {
  window.SIM.peticiones = [];
  window.ContentService = {
    MimeType: { JSON: 'application/json' },
    createTextOutput: function (texto) {
      return { tipo: '', setMimeType: function (t) { this.tipo = t; return this; }, getContent: function () { return texto; } };
    }
  };
  window.Utilities.sleep = function () {};
  window.SIM.correoActivo = '';   // la PWA llega sin cuenta de Google: quién es lo dice la sesión

  // La app se recarga al entrar, al salir y con «ver como», y la simulación perdería las hojas (están en memoria).
  // Monitoras y Accesos se guardan en sessionStorage de la pestaña tras cada petición y se recuperan al cargar.
  const GUARDADAS = [HOJAS.MONITORAS, HOJAS.ACCESOS];
  const CLAVE_SIM = 'SIM|hojasPWA|' + window.SIM.escenario;
  function guardarHojas() {
    try {
      const o = {};
      GUARDADAS.forEach(function (n) { const h = window.SIM.libro.getSheetByName(n); if (h) o[n] = h.datos; });
      sessionStorage.setItem(CLAVE_SIM, JSON.stringify(o));
    } catch (e) { /* sin sessionStorage: se pierde al recargar */ }
  }
  let recuperadas = null;
  try { recuperadas = JSON.parse(sessionStorage.getItem(CLAVE_SIM) || 'null'); } catch (e) { recuperadas = null; }
  window.SIM.olvidarHojas = function () { sessionStorage.removeItem(CLAVE_SIM); };

  if (recuperadas) {
    GUARDADAS.forEach(function (n) { const h = window.SIM.libro.getSheetByName(n); if (h && recuperadas[n]) h.datos = recuperadas[n]; });
    invalidarTodo_();
  }

  // tokeninfo de Google: el idToken de la simulación es «sim|correo|nombre»
  const fetchUrl = window.UrlFetchApp.fetch;
  window.UrlFetchApp.fetch = function (url, op) {
    const m = String(url).match(/^https:\/\/oauth2\.googleapis\.com\/tokeninfo\?id_token=(.*)$/);
    if (!m) return fetchUrl(url, op);
    const partes = decodeURIComponent(m[1]).split('|');
    const ok = partes[0] === 'sim';
    return {
      getResponseCode: function () { return ok ? 200 : 400; },
      getContentText: function () {
        return JSON.stringify(ok ? { aud: GOOGLE_CLIENT_ID, iss: 'https://accounts.google.com', email: partes[1], email_verified: 'true', name: partes[2] } : { error: 'invalid_token' });
      }
    };
  };

  // Google Identity Services: un botón por cuenta de prueba
  function cuentasDePrueba() {
    const filas = existeHoja_(HOJAS.MONITORAS) ? leerTabla_(HOJAS.MONITORAS) : [];
    const lista = filas.filter(function (f) { return f.email; }).map(function (f) { return { email: String(f.email), nombre: f.nombre || '' }; });
    if (!lista.some(function (c) { return c.email === 'rosa@ejemplo.test'; })) lista.push({ email: 'rosa@ejemplo.test', nombre: 'Rosa' });
    return lista;
  }
  let alEntrar = null;
  const googleSim = { accounts: { id: {
    initialize: function (o) { alEntrar = o.callback; },
    renderButton: function (caja) {
      caja.innerHTML = '<div style="display:flex;flex-direction:column;gap:8px;width:100%">' + cuentasDePrueba().map(function (c) {
        return '<button type="button" class="boton" data-sim-cuenta="' + c.email + '|' + c.nombre + '">Google (simulado): ' + c.email + '</button>';
      }).join('') + '</div>';
      caja.querySelectorAll('[data-sim-cuenta]').forEach(function (b) {
        b.addEventListener('click', function () { if (alEntrar) alEntrar({ credential: 'sim|' + b.getAttribute('data-sim-cuenta') }); });
      });
    }
  } } };

  const fetchReal = window.fetch.bind(window);
  window.fetch = function (url, op) {
    if (!/^https:\/\/script\.google\.com\//.test(String(url))) return fetchReal(url, op);
    return new Promise(function (resolver, rechazar) {
      setTimeout(function () {
        if (window.SIM.offline) { rechazar(new TypeError('Failed to fetch')); return; }
        const tipo = op && op.headers && op.headers['Content-Type'];
        if (!op || op.method !== 'POST' || !/^text\/plain/.test(tipo)) {
          rechazar(new TypeError('CORS: Google solo acepta aquí un POST text/plain sin consulta previa')); return;
        }
        try {
          const c = JSON.parse(op.body);
          delete c.token;
          if (c.action === 'entrar') c.args = ['…'];
          window.SIM.peticiones.push(c);
        } catch (e) { /* se ignora */ }
        if (!/\/exec$/.test(String(url))) {   // dirección equivocada: Google devuelve una página
          resolver(new Response('<html>Página no encontrada</html>', { status: 404, headers: { 'Content-Type': 'text/html' } })); return;
        }
        let salida;
        try { salida = doPost({ postData: { contents: op.body, type: tipo } }); } catch (e) { console.error(e); rechazar(e); return; }
        guardarHojas();
        resolver(new Response(salida.getContent(), { status: 200, headers: { 'Content-Type': salida.tipo } }));
      }, window.SIM.delay);
    });
  };

  window.google = googleSim;   // la PWA no tiene google.script.run ni google.script.history; sí el botón de Google
})();
