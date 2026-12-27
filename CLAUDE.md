# Control de asistencia a talleres sociales

App móvil para que las monitoras de un centro pasen lista en los talleres (pilates, yoga, memoria…). Todo se guarda en un Google Sheet, del que salen las estadísticas de la memoria de fin de curso. Un pase de lista normal debe costar 2 o 3 toques más el de guardar.

## Dónde está el detalle

Este archivo es el resumen. Lo demás está en `docs/`, con los números de sección de siempre (los comentarios del código los citan). **Búscalo con grep y lee solo el trozo que toque**, nunca el archivo entero.

| Archivo | Secciones | Para qué |
|---|---|---|
| `MAPA.md` | | Cada pantalla como la ve el usuario, sus archivos y qué vigilar. Para el dueño y para un chat sin Claude Code |
| `docs/DATOS-Y-REGLAS.md` | 3, 5, 6, 14 | Hojas, columnas, reglas de negocio y estadísticas |
| `docs/PANTALLAS.md` | 4, 7 | Memoria del cliente, carga, avisos y cada pantalla |
| `docs/API.md` | 8 | Funciones `api_*` y el contrato de guardado |
| `docs/IMPORTAR.md` | 10 | Importar Excel y el documento del centro |
| `docs/PWA-Y-SEGURIDAD.md` | 11, 17 | Entrada con Google, sesiones, despliegue, PWA, iconos |
| `docs/HISTORIAL.md` | 1, 2, 9, 12, 13, 15, 16 | Qué se hizo, cuándo, por qué y qué falta probar |
| `docs/REDISENO2_ANALISIS.md` | | Decisiones de aspecto, con sus valores (las anteriores, en `REDISENO1_ANALISIS.md`) |
| `PLAN-MEJORAS.md` | | Propuestas pendientes |

## Decisiones (no reabrir)

- **Apps Script + Google Sheets**, proyecto vinculado a la hoja, y una **PWA** en GitHub Pages con el mismo cliente. Una sola hoja y una sola app para todas.
- **Entrada con la cuenta de Google**, solo correos activos de Ajustes › Monitoras. `ADMINS_FIJOS` son siempre admin. La sesión dura hasta que se cierra.
- **Sin dependencias externas** (ni librerías, ni CDN). La letra de los títulos (Figtree) y los iconos (Lucide) van copiados dentro de la app. Única excepción: Google Identity Services en la entrada.
- **Sin modo sin conexión**: las listas ya pasadas se reenvían solas, pero la app necesita red para abrirse.
- Terminología: **usuarios** (asisten) y **monitoras** (pasan lista). Sin barras de género ni códigos internos en pantalla. «Hecha», «No hubo clase» / «Sin clase», «Día libre».
- El **ID de usuario es el del centro**; nunca se genera otro. Nombre en una columna, `APELLIDOS NOMBRE`, mayúsculas, sin tildes ni símbolos (con Ñ); en pantalla, `nombreVisible`.
- **Solo tema claro**, un color de acento, turquesa `#0e6670` de fábrica, y una tarjeta principal por pantalla en su tono suave. Cada persona puede elegir otro en su móvil (Gestión › Color de la app): usar siempre `--acento…`, nunca el turquesa escrito. Cabecera gris, hoja blanca con esquinas redondas y tarjetas gris muy claro, sin rayas ni sombras (`docs/REDISENO2_ANALISIS.md`). Rojo = error, falta o aviso, ámbar = por hacer, acento = hecho, gris = día libre. Cada taller conserva su color en su icono. Colores, esquinas y sombras, siempre desde las variables de `:root`.
- Móvil con una mano: botones ≥ 52 px, zonas táctiles ≥ 48 px, nombres ≥ 17 px, que quepa a 360 px.

## Arquitectura

```
PWA (GitHub Pages) ── fetch { action, args, token } ─▶ doPost → atenderPWA_ ─┐
Navegador (/exec) ─── google.script.run ────────────────────────────────────┴▶ api_* → Servicio/Admin/Informes → Repo → Sheets
```

| Archivo | Contenido |
|---|---|
| `Config.gs` | Nombres de hojas, columnas y constantes. Único sitio donde se escriben |
| `Main.gs` | `doGet`, `doPost`, menú de la hoja, icono de `/exec` |
| `Api.gs` | Funciones `api_*` y `accionesPWA_` |
| `Auth.gs` | Identidad, permisos, entrada con Google, sesiones, «ver como» |
| `Servicio.gs` | Reglas: inicio, pase, altas y bajas, horarios |
| `Admin.gs` | Gestión (todas) y Configuración (admin) |
| `Informes.gs` | Historial, informe, PDF y Excel |
| `Importar.gs` | Importaciones |
| `Copias.gs` | Copia de seguridad semanal, al guardar una lista |
| `Cambios.gs` | Registro de cambios (`apuntarCambios_`) y borrado de datos personales |
| `Curso.gs` | Cierre de curso (`comprobarCursoAbierto_`) y preparar el siguiente |
| `Seguimiento.gs` | «Ya he hablado», plazas y lista de espera, y sustituciones |
| `Repo.gs` | Única capa que toca las hojas: fechas, bloqueo, caché |
| `Setup.gs` | «Configuración inicial» y «Validar datos» |
| `Index.html`, `Estilos.html`, `Cliente.html` | El cliente, igual en la web app y en la PWA. `Cliente.html` lleva lo común y une los trozos con líneas `// @incluir ClienteX` (los montan `include` de `Main.gs` y `pwa/cliente.js`): código sin etiquetas, todo dentro de la misma función |
| `ClienteIconos.html` | Todos los iconos (`ICONOS`, `icono()`), menos los de talleres |
| `ClienteInicio.html` | Pantalla Inicio y buscar a una persona |
| `ClientePase.html` | Pase de lista: borrador, marcas, menú «⋮», resumen y guardar |
| `ClientePorGuardar.html` | Envío y reintento de las listas, «No hubo clase» y los menús «⋮» de Inicio |
| `ClienteGrupo.html` | Altas y bajas de un grupo (Lista, Alta y Baja). También `paraBuscar` y `programar`, que usan otros buscadores |
| `ClienteHistorial.html` | Pantalla Historial y sus casillas editables |
| `ClienteInforme.html` | Pantalla Informe, exportar, y las cifras que suben (también las usa el Historial) |
| `ClienteGestion.html` | Menús de Gestión y de Ajustes, `GESTOS`, copias de seguridad y grupos |
| `ClienteUsuarios.html` | Gestión › Usuarios: lista, selección de varios, alta y ficha |
| `ClienteConfiguracion.html` | Días libres (también los de Gestión), estados, monitoras, «ver como», cuenta, curso y listas |
| `ClienteCurso.html` | Cerrar el curso y preparar el siguiente (`cursoCerrado`, `soloVer`) |
| `ClienteSeguimiento.html` | «Ya he hablado», alguien solo un día, grupo lleno, lista de espera y sustituciones |
| `ClienteTalleres.html` | Icono y color de cada taller (`iconoTaller`) y el panel para cambiarlos |
| `ClienteGuia.html` | Gestión › Guía rápida: tareas y pasos en `GUIA` |
| `ClienteColor.html` | Gestión › Color de la app (`ACENTOS`; los valores, en `Estilos.html`) |
| `ClienteCambios.html` | Ajustes › Registro de cambios |
| `ClienteImportar.html` | Pantalla Importar y la lectura del `.xlsx` en el navegador |
| `ClienteGestos.html` | Pulsación larga, deslizar (filas, pestañas, días y meses) y tirar para actualizar |
| `ClienteEventos.html` | `accionClic` (qué hace cada `data-accion`), campos, aviso, arrastre del panel, volver a la app y onda |
| `pwa/` | Montaje de la PWA (`build.js`), `api.js`, service worker, iconos y la página para instalarla (`instalar.html`) |
| `sim/` | Simulación en el navegador con hojas en memoria |
| `comprobar/` | Pruebas de las reglas en Node |

## Reglas que no se pueden romper

- **Los permisos se comprueban en el servidor** en cada llamada. Una monitora solo ve y cambia sus grupos y los usuarios que están o han estado en ellos; el admin, todo. Los teléfonos, solo a quien tiene acceso.
- Las `api_*` devuelven `{ ok, data }` o `{ ok: false, error }`, nunca lanzan. **Una `api_*` nueva se añade también a `accionesPWA_()`**.
- Una llamada por pantalla, y leer y escribir en bloque. Toda escritura, dentro de `conBloqueo_`.
- IDs y teléfonos son texto. Las fechas viajan como `yyyy-MM-dd`.
- **No se borran filas de datos**: bajas con `fecha_baja` o `activo = NO`. Excepciones: «Deshacer», quitar una marca (sin marcar) y la hoja Accesos.
- Las columnas nuevas se añaden **al final** de la hoja y la app tiene que funcionar antes de ejecutar «Configuración inicial».
- **Inscrito en una fecha**: `fecha_alta ≤ fecha` y sin baja o `fecha ≤ fecha_baja` (la baja es el último día, inclusive).
- **Horario de un grupo**: siempre con `horarioEn_(grupo, fecha)`, no con `grupo.dias`, que es solo el último.
- **Pendiente**: día de clase del grupo, dentro del curso, anterior a hoy, en los últimos `dias_pendientes`, sin día libre, sin sesión y con alguien inscrito.
- **% de asistencia** = presentes ÷ (presentes + ausentes). «Justificada» (tipo `justificado`) va aparte: ni baja el % ni suma en las faltas. Los `neutro` y los «sin marcar» no cuentan. El tipo se lee con `tipoEstado_(e)`, no con `e.tipo`.
- **Aviso de faltas** (avisos de Inicio y el pase): faltas del trimestre en ese grupo (las de grupos distintos no se suman), seguidas o no, desde `faltasAviso`. El trimestre, con `inicioTrimestre_(cfg, fecha)`.
- **Alguien solo un día**: alta y baja el mismo día con `MOTIVO_SOLO_DIA`. No es alta ni baja ni ocupa plaza.
- Una sesión cancelada conserva sus marcas, pero no cuentan: leer con `asistenciaQueCuenta_()`.
- Un curso cerrado solo lo cambia el admin: toda escritura con fecha llama a `comprobarCursoAbierto_`.
- Lo que corrige un dato que ya estaba se apunta con `apuntarCambios_`, sin teléfonos ni observaciones.
- Guardar dos veces no duplica (`clave` = `fecha|grupo_id|usuario_id`). El payload lleva exactamente a los inscritos ese día. No se pisa lo que haya cambiado otra persona (`visto`, `conflicto`).
- En el cliente, tras escribir hay que olvidar lo anticuado con `anticuar()`.

## Convenciones de trabajo

- Código y comentarios en español. Las funciones internas acaban en `_`. Antes de renombrar algo, buscar todos sus usos.
- **No hacer cambios que no se hayan pedido**: si se ve otro problema, comentarlo.
- Incrementos pequeños y verificables. Al terminar, explicar qué cambió y por qué.
- No registrar datos personales en logs ni subir Excel reales (`ejemplos/` no va a git; el repositorio es público).
- Una pantalla nueva del cliente va en su propio `ClienteX.html`, con su línea `// @incluir` en `Cliente.html`.
- Si cambia un gesto, apuntarlo en `GESTOS` de `ClienteGestion.html`; si cambia un botón o un paso que cuenta la guía, en `GUIA` de `ClienteGuia.html`.
- Archivos en LF.

### Probar

1. `node comprobar/reglas.js` (si se toca el servidor, añadir ahí su prueba).
2. `node sim/build.js` y `node pwa/build.js --sim`; servidor «sim» de `.claude/launch.json` (puerto 8765). `/index.html?e=normal|monitora|vacio&delay=100` o `/pwa/index.html`. Comprobar a 375 px.

### Publicar (al terminar y probar cada cambio)

1. Commit y push a `main`: `.github/workflows/pwa.yml` pasa las pruebas, sube el servidor a Apps Script, actualiza la implementación (la URL no cambia) y publica la PWA. Comprobar que acaba en verde (`gh run list`).
2. Si acaba en rojo solo en «Falta publicar el servidor», falta el secreto `CLASPRC_JSON`: la PWA sí se ha publicado, el servidor no: `clasp push` y `clasp deploy -i <id> -d "…"`, con el id de `clasp deployments` que empieza por `AKfycbwL_`.
3. Si el código necesita un **permiso nuevo de Google**, avisar antes del push: el dueño tiene que aceptarlo en el editor o la app deja de funcionar.

### Documentar

- **Con cada cambio, actualizar `MAPA.md` en el mismo commit**: lo que ve el usuario, los archivos que lo controlan y qué vigilar. Si nada de eso cambia, revisarlo y dejarlo igual. Máximo 2 páginas, sin tecnicismos ni historial.
- Aquí, solo lo que haga falta en casi cualquier conversación: cambiar líneas, no añadir historial.
- Lo que se hizo y lo que falta probar, en `docs/HISTORIAL.md` (al final de la sección 16). El detalle, en su archivo de `docs/`.
