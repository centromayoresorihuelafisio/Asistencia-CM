// pwa/api.js — Cliente de la app instalable (PWA, 6-nov-2026; entrada con la cuenta de Google desde el 6-dic-2026).
// Sustituye a google.script.run: Cliente.html llama a window.PWA.llamar(funcion, args) y recibe lo mismo,
// { ok, data | error }. Va con fetch a doPost de Apps Script (Main.gs), con POST en text/plain para que el
// navegador no haga la consulta previa de CORS, y el token de la sesión en cada petición.
// - Dirección del servidor (la que acaba en /exec): la pone pwa/build.js al publicar (variable URL_SERVIDOR de
//   GitHub Actions). Si no la tiene, la trae un enlace con #conectar=… o se escribe en la pantalla de entrada;
//   entonces se guarda en el aparato. No está en el repositorio.
// - Entrada: botón «Iniciar sesión con Google» (Google Identity Services, el script de accounts.google.com, que se
//   carga solo en la pantalla de entrada; es la única dependencia externa de la app). El idToken va una sola vez al
//   servidor, que comprueba el correo y da un token de sesión propio.
// - Sesión: ese token se guarda en el aparato (localStorage) y vale hasta que se cierra: «Cerrar sesión», monitora
//   desactivada o el admin desde Ajustes › Monitoras.
// También da el historial del navegador para el botón y el gesto atrás (PWA.historia).
(function () {
  'use strict';

  const URL_PUBLICADA = '__URL_SERVIDOR__';            // pwa/build.js la sustituye (vacía si no hay)
  const CLAVE_SERVIDOR = 'asistencia|servidorPWA';    // dirección /exec escrita o traída por el enlace
  const CLIENTE_GOOGLE = '__GOOGLE_CLIENT_ID__';     // pwa/build.js pone GOOGLE_CLIENT_ID de Config.gs
  const CLAVE_SESION = 'asistencia|sesionPWA';        // { token, email, nombre }
  const CLAVE_ANTIGUA = 'asistencia|conexionPWA';     // { url, clave } de antes del 9-nov-2026: se aprovecha la dirección
  const CODIGO_SESION = 'sesion';                     // mismo valor que CODIGO_SESION_PWA de Config.gs
  const CODIGO_SIN_ACCESO = 'sin_acceso';            // mismo valor que CODIGO_SIN_ACCESO_PWA de Config.gs
  const URL_VALIDA = /^https:\/\/script\.google\.com\/(a\/[^/]+\/)?macros\/s\/[\w-]+\/exec$/;
  const NO_RESPONDE = 'La dirección no responde como la aplicación. Comprueba que es la de la implementación ' +
    '(acaba en /exec) y que la implementación tiene la última versión del código.';

  // ---------- Lo guardado en el aparato ----------

  function leer(clave) {
    try { return JSON.parse(window.localStorage.getItem(clave) || 'null'); } catch (e) { return null; }
  }
  function guardar(clave, valor) {
    try {
      if (valor === null) window.localStorage.removeItem(clave);
      else window.localStorage.setItem(clave, JSON.stringify(valor));
      return true;
    } catch (e) { return false; }
  }

  function urlPublicada() {
    return URL_VALIDA.test(URL_PUBLICADA) ? URL_PUBLICADA : '';
  }
  function urlServidor() {
    return urlPublicada() || leer(CLAVE_SERVIDOR) || '';
  }
  function leerSesion() {
    const s = leer(CLAVE_SESION);
    return s && s.token && !s.usuario ? s : null;   // con «usuario», es de las contraseñas (hasta el 6-dic-2026): no vale
  }

  (function migrar() {
    const antigua = leer(CLAVE_ANTIGUA);
    if (!antigua) return;
    if (antigua.url && !leer(CLAVE_SERVIDOR)) guardar(CLAVE_SERVIDOR, antigua.url);
    guardar(CLAVE_ANTIGUA, null);
  })();

  // ---------- Enlace con la dirección del servidor ----------
  // …/#conectar=<dirección /exec>. Lo que va detrás de «#» no llega a ningún servidor. Se lee, se guarda la dirección
  // y se quita de la dirección de la página.
  (function leerEnlace() {
    const h = String(window.location.hash || '').replace(/^#/, '');
    if (h.indexOf('conectar=') < 0) return;
    const url = (new URLSearchParams(h).get('conectar') || '').trim();
    if (URL_VALIDA.test(url) && !urlPublicada()) guardar(CLAVE_SERVIDOR, url);
    try { history.replaceState(null, '', window.location.pathname + window.location.search); } catch (e) { /* se ignora */ }
  })();

  /** Nombre corto del aparato para Ajustes › Monitoras («Android · Chrome», «iPhone · Safari»). */
  function aparato() {
    const ua = navigator.userAgent || '';
    const sistema = /Android/i.test(ua) ? 'Android' : /iPhone/i.test(ua) ? 'iPhone' : /iPad/i.test(ua) ? 'iPad'
      : /Windows/i.test(ua) ? 'Windows' : /Macintosh/i.test(ua) ? 'Mac' : /Linux/i.test(ua) ? 'Linux' : 'Otro';
    const nav = /SamsungBrowser/i.test(ua) ? 'Samsung Internet' : /Edg\//i.test(ua) ? 'Edge' : /Firefox|FxiOS/i.test(ua) ? 'Firefox'
      : /Chrome|CriOS/i.test(ua) ? 'Chrome' : /Safari/i.test(ua) ? 'Safari' : 'navegador';
    let instalada = false;
    try { instalada = window.matchMedia('(display-mode: standalone)').matches; } catch (e) { /* se ignora */ }
    return sistema + ' · ' + nav + (instalada ? ' (app instalada)' : '');
  }

  // ---------- Peticiones ----------

  // Tiempo máximo de una petición (26-dic-2026): sin él, con mala cobertura la app se quedaba esperando para siempre.
  // El servidor corta a los 6 minutos; importar y exportar pueden tardar bastante.
  const MS_ESPERA = 75000;
  const MS_ESPERA_LARGA = 360000;
  const LARGAS = /^(api_)?(analizarImportacion|importarExcel|exportarInforme|enviarInforme|copiaAhora|renovarCurso)$/;

  /** Una petición a doPost. Se resuelve con { ok, ... } y se rechaza solo si falla la conexión o se acaba el tiempo. */
  function enviar(url, accion, args, token) {
    const corte = window.AbortController ? new AbortController() : null;
    const reloj = corte ? setTimeout(function () { corte.abort(); }, LARGAS.test(accion) ? MS_ESPERA_LARGA : MS_ESPERA) : 0;
    const fin = function () { clearTimeout(reloj); };
    const p = fetch(url, {
      signal: corte ? corte.signal : undefined,
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: String(accion).replace(/^api_/, ''), args: args || [], token: token || '' }),
      redirect: 'follow',
      cache: 'no-store'
    }).then(function (r) {
      return r.text().then(function (texto) {
        try {
          const datos = JSON.parse(texto);
          if (datos && typeof datos.ok === 'boolean') return datos;
        } catch (e) { /* no es JSON: más abajo */ }
        // Google devuelve una página (no JSON) si la dirección no es de la app o la versión no tiene doPost.
        // También la devuelve cuando está saturado: llamar() lo trata como un fallo pasajero.
        if (r.status >= 500 || r.status === 429) throw falloServidor();
        return { ok: false, error: NO_RESPONDE, noEsApp: true };
      });
    });
    p.then(fin, fin);
    return p;
  }

  /** Hay conexión, pero Google no ha contestado como la app: se puede reintentar tal cual. */
  function falloServidor() {
    const e = new Error('El servidor no responde');
    e.servidor = true;
    return e;
  }

  const sinFin = new Promise(function () {});

  /** Lo que llama Cliente.html. Sin sesión, o si el servidor la da por cerrada, sale la pantalla de entrada (que recarga la app). */
  function llamar(funcion, args) {
    const url = urlServidor();
    const s = leerSesion();
    if (!url || !s) { abrirEntrada(); return sinFin; }
    return enviar(url, funcion, args, s.token).then(function (r) {
      if (r.noEsApp) throw falloServidor();   // la dirección ya funcionó al entrar: es un fallo pasajero
      if (r && r.codigo === CODIGO_SESION) {
        guardar(CLAVE_SESION, null);
        abrirEntrada(r.error);
        return sinFin;
      }
      return r;
    });
  }

  /** Acción de la sesión (salir, ver como) con el token guardado. Se resuelve con data o se rechaza con un Error. */
  function accionSesion(accion, args) {
    const s = leerSesion();
    if (!s) return Promise.reject(new Error('No hay ninguna sesión abierta.'));
    return enviar(urlServidor(), accion, args, s.token).then(function (r) {
      if (r.ok) return r.data;
      const e = new Error(r.error || 'Respuesta no válida del servidor.');
      e.codigo = r.codigo;
      throw e;
    }, function () {
      throw new Error('No se ha podido conectar con el servidor. Comprueba la conexión e inténtalo de nuevo.');
    });
  }

  /** Cierra la sesión de este aparato y vuelve a la pantalla de entrada. Si no hay conexión, se cierra igual aquí. */
  function salir() {
    const s = leerSesion();
    const fin = function () {
      guardar(CLAVE_SESION, null);
      window.location.reload();
    };
    if (!s) { fin(); return sinFin; }
    accionSesion('salir', []).then(fin, fin);
    return sinFin;
  }

  /** «Ver como» (admin): email de una monitora, o vacío para volver. Al terminar, recarga la app. */
  function verComo(email) {
    return accionSesion('verComo', [email || '']).then(function (d) {
      window.location.reload();
      return d;
    });
  }

  // ---------- Historial (botón y gesto atrás) ----------
  // La misma forma que google.script.history, sobre el historial normal del navegador.
  try { history.scrollRestoration = 'manual'; } catch (e) { /* sin control del scroll: se ignora */ }
  const historia = {
    push: function (estado) { history.pushState(estado === undefined ? null : estado, ''); },
    replace: function (estado) { history.replaceState(estado === undefined ? null : estado, ''); },
    setChangeHandler: function (fn) {
      window.addEventListener('popstate', function (e) { fn({ state: e.state }); });
    },
    // Solo en la PWA: la entrada en la que está el navegador (al recargar la página, se conserva)
    estado: function () { return history.state; }
  };

  // ---------- Pantalla de entrada ----------
  // Ocupa toda la pantalla, por encima de la app. Sale sin sesión o cuando el servidor la da por cerrada.

  let pantalla = null;

  function crearPantalla(html) {
    cerrarPantalla();
    pantalla = document.createElement('div');
    pantalla.className = 'pwa-conexion';
    pantalla.setAttribute('role', 'dialog');
    pantalla.setAttribute('aria-modal', 'true');
    pantalla.setAttribute('aria-labelledby', 'pwaTitulo');
    pantalla.innerHTML = '<form class="pwa-conexion-caja" novalidate>' +
      '<img class="pwa-conexion-icono" src="iconos/icono-192.png" alt="" width="64" height="64">' + html + '</form>';
    document.body.appendChild(pantalla);
    document.body.classList.add('pwa-sin-scroll');
    return pantalla;
  }

  function cerrarPantalla() {
    if (!pantalla) return;
    pantalla.remove();
    pantalla = null;
    document.body.classList.remove('pwa-sin-scroll');
  }

  function escapar(t) {
    return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }

  function quitarErrores() {
    if (!pantalla) return;
    pantalla.querySelectorAll('.error-campo').forEach(function (p) { p.remove(); });
    pantalla.querySelectorAll('.con-error').forEach(function (el) { el.classList.remove('con-error'); });
  }

  /** Error bajo un campo (id) o, sin campo, bajo el botón de Google. */
  function mostrarError(id, texto) {
    quitarErrores();
    const input = id && pantalla.querySelector('#' + id);
    const c = input ? input.closest('.campo') : pantalla.querySelector('.pwa-google');
    c.classList.add('con-error');
    const p = document.createElement('p');
    p.className = 'error-campo';
    p.setAttribute('role', 'alert');
    p.textContent = texto;
    c.appendChild(p);
    if (input) input.focus();
  }

  /** Explicación de arriba: la normal o un aviso (sesión cerrada, correo sin acceso…). */
  function ponerTexto(texto, destacado) {
    const p = pantalla && pantalla.querySelector('#pwaTexto');
    if (!p) return;
    p.textContent = texto;
    p.classList.toggle('pwa-aviso', !!destacado);
  }

  const SIN_CONEXION = 'No se ha podido conectar. Comprueba la conexión a internet y vuelve a probar.';
  const TEXTO_ENTRADA = 'Entra con tu cuenta de Google. La sesión se queda abierta en este móvil hasta que la cierres.';

  let google = null;   // promesa de Google Identity Services

  /** Carga el script de Google (una vez). En la simulación, sim/pwa-mock.js ya ha puesto window.google. */
  function cargarGoogle() {
    if (google) return google;
    google = new Promise(function (resolver, rechazar) {
      if (window.google && window.google.accounts && window.google.accounts.id) { resolver(window.google.accounts.id); return; }
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = function () { resolver(window.google.accounts.id); };
      s.onerror = function () { google = null; rechazar(new Error('sin Google')); };
      document.head.appendChild(s);
    });
    return google;
  }

  /** Pantalla de entrada. aviso: texto de por qué sale (sesión cerrada…). */
  function abrirEntrada(aviso, pedirDireccion) {
    if (pantalla && pantalla.getAttribute('data-tipo') === 'entrada') return;
    const conDireccion = pedirDireccion || !urlServidor();
    crearPantalla(
      '<h1 id="pwaTitulo">Asistencia talleres</h1>' +
      '<p class="ayuda" id="pwaTexto"></p>' +
      (conDireccion ? '<div class="campo"><label for="pwaUrl">Dirección de la aplicación</label>' +
        '<input id="pwaUrl" type="url" inputmode="url" autocomplete="off" autocapitalize="none" spellcheck="false" ' +
        'placeholder="https://script.google.com/macros/s/…/exec" value="' + escapar(urlServidor()) + '">' +
        '<p class="ayuda">La de la implementación de Apps Script (acaba en <b>/exec</b>). Solo hace falta una vez.</p></div>' : '') +
      '<div class="pwa-google"><div id="pwaGoogle" class="pwa-google-boton" aria-live="polite"><span class="girador-boton" aria-hidden="true"></span></div></div>' +
      (conDireccion || urlPublicada() ? '' : '<button type="button" class="boton-texto" id="pwaDireccion">Cambiar la dirección de la aplicación</button>'));
    pantalla.setAttribute('data-tipo', 'entrada');
    ponerTexto(aviso || TEXTO_ENTRADA, !!aviso);
    const dir = pantalla.querySelector('#pwaDireccion');
    if (dir) dir.addEventListener('click', function () { cerrarPantalla(); abrirEntrada(aviso, true); });
    pantalla.querySelector('form').addEventListener('submit', function (ev) { ev.preventDefault(); });
    pintarBotonGoogle();
  }

  function pintarBotonGoogle() {
    const caja = pantalla.querySelector('#pwaGoogle');
    if (!/\.apps\.googleusercontent\.com$/.test(CLIENTE_GOOGLE)) {
      caja.innerHTML = '';
      mostrarError('', 'Falta el ID de cliente de Google (GOOGLE_CLIENT_ID en Config.gs). Avisa a la administración.');
      return;
    }
    cargarGoogle().then(function (id) {
      if (!pantalla) return;
      id.initialize({ client_id: CLIENTE_GOOGLE, callback: function (resp) { entrar(resp && resp.credential); }, auto_select: false });
      caja.innerHTML = '';
      id.renderButton(caja, { theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', locale: 'es',
        width: Math.min(320, caja.clientWidth || 280) });
    }, function () {
      if (!pantalla) return;
      caja.innerHTML = '<button type="button" class="boton lleno" id="pwaReintentar">Reintentar</button>';
      caja.querySelector('#pwaReintentar').addEventListener('click', function () {
        caja.innerHTML = '<span class="girador-boton" aria-hidden="true"></span>';
        quitarErrores();
        pintarBotonGoogle();
      });
      mostrarError('', SIN_CONEXION);
    });
  }

  let entrando = false;

  /** Google ha devuelto la cuenta (idToken): se manda al servidor, que abre la sesión. */
  function entrar(idToken) {
    if (entrando || !pantalla || !idToken) return;
    quitarErrores();
    const conDireccion = !!pantalla.querySelector('#pwaUrl');
    const url = conDireccion ? pantalla.querySelector('#pwaUrl').value.trim() : urlServidor();
    if (conDireccion && !URL_VALIDA.test(url)) return mostrarError('pwaUrl', 'Pega la dirección completa: empieza por https://script.google.com/ y acaba en /exec.');
    entrando = true;
    const caja = pantalla.querySelector('#pwaGoogle');
    caja.classList.add('ocupado');
    ponerTexto('Entrando…', false);
    const soltar = function () { entrando = false; caja.classList.remove('ocupado'); };
    enviar(url, 'entrar', [idToken, aparato()], '').then(function (r) {
      if (!r.ok) {
        soltar();
        if (r.codigo === CODIGO_SIN_ACCESO) { ponerTexto(r.error, true); return; }
        ponerTexto(TEXTO_ENTRADA, false);
        return mostrarError(r.error === NO_RESPONDE && conDireccion ? 'pwaUrl' : '', r.error || NO_RESPONDE);
      }
      if (conDireccion && !urlPublicada()) guardar(CLAVE_SERVIDOR, url);
      if (!guardar(CLAVE_SESION, { token: r.data.token, email: r.data.email, nombre: r.data.nombre })) {
        soltar();
        ponerTexto(TEXTO_ENTRADA, false);
        return mostrarError('', 'Este navegador no deja guardar datos. Sal del modo incógnito o revisa los permisos del sitio.');
      }
      window.location.reload();
    }, function () {
      soltar();
      ponerTexto(TEXTO_ENTRADA, false);
      mostrarError(conDireccion ? 'pwaUrl' : '', navigator.onLine === false || !conDireccion ? SIN_CONEXION
        : 'No se ha podido conectar con esa dirección. Comprueba que está bien copiada y que la implementación permite «Cualquier usuario, incluso anónimo».');
    });
  }

  /** Quién tiene la sesión en este aparato: { email, nombre }. */
  function cuenta() {
    const s = leerSesion();
    return s ? { email: s.email, nombre: s.nombre } : null;
  }

  window.PWA = {
    llamar: llamar,
    historia: historia,
    salir: salir,
    verComo: verComo,
    cuenta: cuenta,
    urlServidor: urlServidor
  };

  // ---------- Service worker ----------
  // Guarda los archivos de la app para que arranque rápido. No guarda datos ni llamadas al servidor.
  if ('serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* sin service worker: la app va igual */ });
    });
  }
})();
