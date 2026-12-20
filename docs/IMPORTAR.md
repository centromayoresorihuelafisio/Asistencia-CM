# Importación

_Detalle que antes estaba en `CLAUDE.md`, con los mismos números de sección (19-dic-2026). Se consulta con búsqueda cuando hace falta, no entero._

## 10. Importación de usuarios (Fase 1)

Función admin `importarUsuariosDesdeHoja(idArchivo, nombreHoja, grupo_id, fechaAlta)`.

Las hojas actuales de asistencia tienen esta forma: una cabecera con el taller y el mes, y columnas `Nº`, `USUARIO` (apellidos y nombre en una celda), `ID`, `TELÉFONO` y después una columna por fecha (`M.23`, `J.25`…) con una `X` si asistió.

Comportamiento:

- Localiza la fila de cabecera buscando las columnas `ID` y `USUARIO` (sin distinguir mayúsculas ni tildes) y lee hasta que ID y USUARIO queden vacíos.
- **Ignora** `Nº` y todas las columnas de fechas. **No importa asistencias.**
- Normaliza nombre e ID (texto, sin espacios sobrantes) y teléfono (texto).
- Crea cada usuario en Usuarios si su ID no existe. Si existe y el nombre difiere, **no sobrescribe**: lo anota en el informe.
- Crea la inscripción al `grupo_id` indicado con `fecha_alta` = `fechaAlta` (por defecto `inicio_curso`), sin duplicar inscripciones.
- Devuelve y muestra un resumen: usuarios creados, ya existentes, inscripciones creadas y avisos.

El grupo debe existir antes en la hoja Grupos (lo crea el admin a mano). Cada pestaña de los Excel de las monitoras es un grupo (ej. «MARTES Y JUEVES ESTERILLA»).

Ampliaciones (2-nov-2026): `grupo_id` vacío crea solo los usuarios, sin inscribirlos; la columna del nombre se reconoce como `USUARIO`, `NOMBRE` o `APELLIDOS NOMBRE` (sirve también para la pestaña «ALTAS TODAS» del Excel general); si un usuario existente no tiene teléfono y el documento sí, se le añade. Desde el menú se hace con «Importar usuarios desde hoja…» (cuatro preguntas). El documento de origen debe ser una hoja de cálculo de Google, no un Excel subido tal cual.

### Documento del centro «Usuarios Activos y Listas Espera» (3-nov-2026)

Función admin `importarUsuariosDelCentro(idArchivo, quien, talleres, localidades)`, en el menú «Importar usuarios del documento del centro…» (cuatro preguntas: enlace, a quién, talleres y localidades; las tres últimas muestran las opciones del documento con cuántas personas tiene cada una). **Solo crea usuarios**, no los inscribe: el documento dice el taller, no el grupo; cada persona se inscribe después desde «Altas y bajas».

- Pestañas, reconocidas por una palabra de su nombre (`CENTRO_PESTANAS` en `Config.gs`): **ALTAS** (activos, una fila por persona y taller), **ESPERA** (lista de espera) y **BAJAS** (solo aporta teléfonos). `quien`: `ACTIVOS`, `ESPERA` o `TODOS`.
- Columnas: el nombre por su cabecera (`NOMBRE`, `APELLIDOS NOMBRE`, `APELLIDO APELLIDO NOMBRE`); el ID por la cabecera `ID` o, si no tiene título (lista de espera), la columna que sigue al nombre; el **taller** y la **localidad** son las dos columnas sin título que siguen al ID; el teléfono, la primera cabecera que empieza por `TEL`, `TFNO` o `TLF`.
- Se saltan las filas vacías (la pestaña ALTAS tiene muchas entre los datos). Un ID sin ningún número («NO ID») cuenta como sin ID y va a los avisos.
- `talleres` y `localidades`: texto separado por comas, sin distinguir mayúsculas ni tildes; vacío = todos. Un valor que no existe en el documento da error con la lista de los válidos.
- Teléfono: el primero de la celda («600… / 966…», «600… HIJA»; «NO TLF» = sin teléfono). Si la fila no tiene, se toma de otra pestaña con el **mismo ID y el mismo nombre** (así 441 de las 1.054 personas activas tienen teléfono).
- Mismas reglas que la importación de arriba: no duplica, no cambia el nombre de un usuario existente (lo avisa) y solo le añade el teléfono si no tenía. El resumen dice pestañas y filtros, leídos, creados, ya existentes, teléfonos añadidos y avisos.
- Uso: subir el Excel a Drive, abrirlo y hacer *Archivo › Guardar como Hoja de cálculo de Google*; copiar el enlace de la copia y lanzar la opción del menú.

### Importar desde la app: Excel de asistencia (9-nov-2026)

Gestión › **Importar asistencia y usuarios**, para el admin y las monitoras (cada una hacia sus grupos o a grupos nuevos a su nombre). Sustituye, para los Excel de las monitoras, al menú de la hoja (que sigue igual para el documento del centro). Sin ir a la hoja, sin convertir el Excel y sin escribir IDs.

- **Pantalla** (simplificada el 9-nov-2026, sin textos de explicación): «¿Qué quieres importar?» con tres opciones (`IMPORTAR_MODOS`; la elegida se recuerda mientras la app está abierta) y el botón «Subir archivo Excel».
  - **Usuarios y asistencia** (`ambos`, por defecto): todo lo de abajo.
  - **Solo usuarios** (`usuarios`): crea los que no existen y los inscribe en el grupo elegido (existente o nuevo) desde la fecha que se elija («Inscribir desde», hoy por defecto); no toca sesiones ni asistencia.
  - **Solo asistencia** (`asistencia`): solo hacia un grupo que ya existe (el panel no ofrece «Grupo nuevo» y sin grupo sale el error bajo «Importar en»); no crea usuarios ni inscripciones; escribe las marcas de quien ya está en el grupo ese día y, al terminar, lista a quien tenía marcas pero no estaba («N personas saltadas», con su ID, para inscribirlas en Altas y bajas y volver a importar). Un día con clase en el que no se escribe ninguna marca no se crea, y los días vacíos solo se marcan sin clase si van antes de la última clase escrita.

- **Leer el archivo**: se elige el `.xlsx` tal cual (como mucho 15 MB). Lo lee el navegador (`leerExcel` en `ClienteImportar.html`: un `.xlsx` es un zip de XML; se descomprime con `DecompressionStream`, sin librerías; sin pestañas ocultas; números enteros sin «.0» y fechas como `yyyy-MM-dd`) y manda al servidor las casillas como texto. Nada se guarda en Drive.
- **Qué reconoce** (`leerBloquesLibro_` en `Importar.gs`, sin tocar ninguna hoja): en cada pestaña, la fila de los días (al menos 3 casillas «letra.día»: «L.7», «M 23», «V7»), encima los meses (en las 3 filas de encima, «SEPT», «OCTUBRE»…, casillas combinadas; sin mes, cuando el número baja empieza el siguiente) y las columnas de ID, nombre y teléfono por su cabecera o, si no la tienen, por su contenido. El año: el curso que mejor cuadra los días de la semana (así sirve un Excel de otro curso). Una columna que no cuadra con su día de la semana se descarta (si tiene marcas, con aviso); las vacías de plantillas de otros años, sin aviso. Los días posteriores a hoy no se leen.
- **Varios grupos en una pestaña**: una fila sin ID con una hora («L-X | 18:00h 19:00h») empieza otro grupo, con ese horario. Una pestaña sin días pero con las columnas ID y USUARIO (o NOMBRE) es una lista de usuarios: se inscriben desde la fecha que se elija.
- **Casillas**: la letra de un estado según la columna `letra` de la hoja Estados (X Asistido, F Falta, J Justificada, E Evento); X, F, J y E valen siempre que la hoja no las use para otro estado (`contextoImportar_`: si falta, para el estado de siempre con ese código o, si no existe, el primero de su tipo; 9-nov-2026, con la letra vacía o distinta en la hoja del dueño las X no se reconocían). La vista previa enseña arriba qué estado es cada letra, los avisos dicen qué letras no se han reconocido y, si un grupo no tiene ninguna marca reconocida, lo avisa. «V» se ignora (ya no se usa). Vacía = **sin marcar** (sección 5). Una columna con al menos 3 letras que no son marcas (en todas las filas del grupo, también las de quien no tiene ID; sin contar las X y las J) es una **palabra en vertical** («VACACIONES», «ASUNTO PROPIO»): ese día es «No hubo clase» con la palabra como nota (editable en la vista previa). Un día sin ninguna marca anterior a la última clase del Excel se importa como «No hubo clase» (nota «Sin marcas en el Excel») o, si se desmarca la casilla, se deja sin pasar lista; los posteriores a la última clase no se tocan.
- **Vista previa** (`api_analizarImportacion`): una tarjeta por grupo, con casilla para importarlo o no; «Importar en» (un grupo de la monitora o **grupo nuevo**: nombre propuesto desde la pestaña, taller propuesto si su nombre sale en el archivo o la pestaña, días de las columnas que cuadran, hora del horario y, solo el admin, monitora); aviso si el grupo elegido tiene otros días que el Excel; marcas por estado y casillas sin marcar; días sin marcas; notas de los días con palabra; usuarios (nuevos, ya en la app o con otro nombre en la app, con su alta y posibles duplicados) y avisos (filas sin ID, IDs repetidos, letras desconocidas). Se propone un grupo existente si es el único de la monitora con los mismos días y hora. Los errores de un grupo nuevo (nombre, taller, días) salen bajo su campo.
- **Importar** (`api_importarExcel`, un solo bloqueo; vuelve a analizar el libro): crea los grupos nuevos (`escribirGrupo_` de `Admin.gs`, con las mismas reglas que Gestión), crea los usuarios que no existen y añade el teléfono a los que no tenían (nunca cambia un nombre), inscribe a cada uno **desde su primera marca** (sin marcas, desde el día siguiente al último del Excel; si ya estaba en el grupo desde más tarde, se adelanta su alta) y, en cada día del Excel **que no tenga ya lista en la app**, escribe la sesión (hecha con sus marcas, o sin clase con su nota). Los días que ya tienen lista en la app no se tocan, así que repetir la importación no duplica nada. `registrada_por` es quien importa.
- **Sustituir** (9-nov-2026, para rehacer una importación que salió mal): si el grupo elegido ya tiene lista algún día en que el Excel dice algo (clase con marcas o palabra), la vista previa lo dice con esos días y una casilla «Sustituir… por lo que dice el Excel» (desmarcada). Marcada, esas sesiones se reescriben (estado y nota) y sus filas de Asistencia se cambian por las del Excel. Un día vacío en el Excel nunca sustituye lo que hay en la app. Con las altas adelantadas, rehacer la importación arregla también las inscripciones.
- **Resultado**: clases, marcas, días sin clase y casillas sin marcar, por grupo y en total; usuarios nuevos, inscripciones y altas adelantadas. Tocar un grupo abre su Historial en el mes del último día importado, para marcar ahí lo que quedó sin marcar.
- Probado con los Excel reales del dueño (carpeta `ejemplos/`, que no se sube a git: llevan nombres y teléfonos): «ASISTENCIA ANUAL MOVIL 26-27» (2 pestañas, 4 grupos, 2 por pestaña), «LISTA ANUAL TEATRO 26_27» (con columnas de una plantilla de otro año) y «Asistencia 25-26 yoga» (4 pestañas, curso anterior, palabras en vertical, filas sin ID e IDs repetidos).
