/**
 * Copias.gs — Copias de seguridad de la hoja, que es toda la base de datos (19-dic-2026).
 * Al guardar una lista, si la última copia tiene más de DIAS_ENTRE_COPIAS días, se copia el archivo entero en una
 * carpeta de Drive y se mandan a la papelera las que pasen de COPIAS_GUARDAR. Sin activador: no hace falta ningún
 * permiso nuevo, y una semana sin usar la app no tiene nada que copiar. Si falla, la lista ya está guardada: se avisa
 * por correo y se vuelve a intentar al día siguiente.
 * Para restaurar: abrir la copia y copiar las filas o la pestaña a la hoja de siempre. Nunca sustituir el archivo:
 * la app está unida a él.
 */

const DIAS_ENTRE_COPIAS = 7;
const COPIAS_GUARDAR = 8;
const COPIAS_CARPETA = 'Copias de seguridad - Asistencia talleres';
const COPIAS_PREFIJO = 'Copia Asistencia talleres ';   // solo se cuentan y se podan los archivos que empiezan así
const PROP_COPIA = { CARPETA: 'copia_carpeta', ULTIMA: 'copia_ultima', INTENTO: 'copia_intento' };

/** Para Ajustes: { ultima: 'yyyy-MM-dd HH:mm', carpetaUrl, guardar }. Solo lee propiedades, no abre Drive. */
function estadoCopias_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty(PROP_COPIA.CARPETA);
  return {
    ultima: props.getProperty(PROP_COPIA.ULTIMA) || '',
    carpetaUrl: id ? 'https://drive.google.com/drive/folders/' + id : '',
    guardar: COPIAS_GUARDAR
  };
}

/** La carpeta de las copias; si no está (o está en la papelera), se crea. */
function carpetaCopias_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty(PROP_COPIA.CARPETA);
  if (id) {
    try {
      const guardada = DriveApp.getFolderById(id);
      if (!guardada.isTrashed()) return guardada;
    } catch (e) { /* borrada: se crea otra */ }
  }
  const nueva = DriveApp.createFolder(COPIAS_CARPETA);
  props.setProperty(PROP_COPIA.CARPETA, nueva.getId());
  return nueva;
}

function hacerCopia_() {
  const carpeta = carpetaCopias_();
  const ahora = ahoraTexto_();
  SpreadsheetApp.flush();
  DriveApp.getFileById(libro_().getId()).makeCopy(COPIAS_PREFIJO + ahora.replace(':', '.'), carpeta);
  PropertiesService.getScriptProperties().setProperty(PROP_COPIA.ULTIMA, ahora);
  // Sobran las más antiguas (el nombre lleva la fecha, así que ordenar por nombre es ordenar por fecha).
  const copias = [];
  const archivos = carpeta.getFiles();
  while (archivos.hasNext()) {
    const a = archivos.next();
    if (!a.isTrashed() && a.getName().indexOf(COPIAS_PREFIJO) === 0) copias.push(a);
  }
  copias.sort(function (a, b) { return a.getName() < b.getName() ? 1 : -1; })
    .slice(COPIAS_GUARDAR).forEach(function (a) { a.setTrashed(true); });
}

/** Copia semanal. Nunca lanza un error: se llama después de guardar una lista. */
function copiaSiToca_() {
  try {
    const props = PropertiesService.getScriptProperties();
    const hoy = hoy_();
    const toca = function () {
      const ultima = String(props.getProperty(PROP_COPIA.ULTIMA) || '').slice(0, 10);
      return (!ultima || ultima <= sumarDias_(hoy, -DIAS_ENTRE_COPIAS)) && props.getProperty(PROP_COPIA.INTENTO) !== hoy;
    };
    if (!toca()) return;
    // Dos listas a la vez: solo una hace la copia. El bloqueo se suelta antes de copiar, para no frenar a nadie.
    const mia = conBloqueo_(function () {
      if (!toca()) return false;
      props.setProperty(PROP_COPIA.INTENTO, hoy);
      return true;
    });
    if (mia) hacerCopia_();
  } catch (e) {
    console.error('Copia de seguridad: ' + e);
    try {
      MailApp.sendEmail({
        to: CORREO_AVISOS,
        subject: 'Asistencia: la copia de seguridad ha fallado',
        body: 'No se ha podido hacer la copia semanal de la hoja de Asistencia.\n\nMotivo: ' + (e && e.message || e) +
          '\n\nLos datos no se han tocado. Se volverá a intentar mañana; también puedes hacerla en Ajustes › Copias de seguridad.'
      });
    } catch (e2) { console.error('Aviso de la copia: ' + e2); }
  }
}

function copiaAhora_(monitora) {
  comprobarAdmin_(monitora);
  hacerCopia_();
  return estadoCopias_();
}
