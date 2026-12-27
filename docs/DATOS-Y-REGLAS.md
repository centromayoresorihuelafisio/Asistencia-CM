# Datos y reglas de negocio

_Detalle que antes estaba en `CLAUDE.md`, con los mismos números de sección (19-dic-2026). Se consulta con búsqueda cuando hace falta, no entero._

## 3. Glosario

- **Taller**: actividad general (Yoga, Pilates, Memoria…).
- **Grupo**: unidad donde se pasa lista. Pertenece a un taller y tiene monitora(s), días y hora. Ejemplo: el taller *Yoga* tiene los grupos *Yoga suelo* (lunes y miércoles) y *Yoga silla* (martes y jueves).
- **Usuario**: persona que asiste a los talleres.
- **Inscripción**: pertenencia de un usuario a un grupo entre una fecha de alta y, opcionalmente, una fecha de baja. Un usuario puede tener varias inscripciones a la vez.
- **Sesión**: una clase concreta de un grupo en una fecha.
- **Estado**: resultado de un usuario en una sesión (Asistido, Falta, Justificada…).

## 5. Modelo de datos (hojas)

Los nombres de hojas y columnas se definen **una sola vez** en `Config.gs` y se usan siempre desde ahí. No escribir nombres literales en otros archivos.

Convenciones generales:

- Los IDs, los teléfonos, los nombres y los textos libres se guardan como **texto** (formato `@`) para no perder ceros ni convertir valores («3/4» sería una fecha). El formato se pone al escribir cada fila (`ponerFormatoTexto_`, 26-dic-2026).
- Las fechas se guardan como fechas reales en Sheets. Entre cliente y servidor viajan siempre como texto `yyyy-MM-dd`. La conversión se hace en `Repo.gs` con la zona horaria `Europe/Madrid`.
- Nunca se borran filas de datos: las bajas son lógicas (campo `activo` o `fecha_baja`). Excepciones: una sesión hecha que se queda sin ninguna marca ni nota al editar el Historial (9-nov-2026, vuelve a sin pasar lista), y «Deshacer» (4-nov-2026): borra la fila de Inscripciones que se acaba de crear (si no tiene baja ni registros de Asistencia en el grupo desde su alta) o la de Sesiones de un «No hubo clase» (si la sesión no tiene marcas guardadas), porque de ellas no depende nada.
- La primera fila es la cabecera, congelada.

### Monitoras
| Columna | Descripción |
|---|---|
| email | Correo de Google, en minúsculas. Clave. Con esa cuenta entra en la app; está en `Grupos.monitoras` |
| nombre | Nombre para mostrar (si está vacío, el de su cuenta de Google al entrar) |
| rol | `admin` o `monitora`. Las de `ADMINS_FIJOS` (`Config.gs`) y la propietaria del script son siempre `admin` y activas |
| activa | `SI` / `NO`. Una monitora desactivada no entra: al desactivarla se cierran sus sesiones. Al activarla (o crearla activa) le llega un correo |
| clave_hash, usuario, sal, debe_cambiar, intentos, bloqueada_hasta | De las contraseñas (9-nov a 6-dic-2026). Ya no se usan; siguen en la hoja para no mover las columnas |
| ultimo_acceso | Fecha y hora de la última entrada (`yyyy-MM-dd HH:mm`, texto) |
| solicitada | 6-dic-2026. Fecha y hora en que intentó entrar sin acceso (con `activa = NO`): sale en «Piden acceso». Se borra al darle acceso. Solo la primera vez se avisa por correo a `CORREO_AVISOS` |

### Accesos (9-nov-2026)
Sesiones abiertas de la app instalable: una fila por aparato. Columnas `token_hash` (huella SHA-256 del token; el token solo lo tiene el aparato), `email`, `aparato` («Android · Chrome (app instalada)»), `creada`, `ultimo_uso` (se apunta como mucho una vez al día) y `ver_como` (correo de la monitora que el admin está mirando; vacío = su propia cuenta), todo como texto. Una sesión dura **hasta que se cierra**: «Cerrar sesión» en el aparato, monitora desactivada o «Cerrar su sesión» en Ajustes › Monitoras. Es la única hoja en la que se borran filas de forma normal (no son datos de la memoria). Cada sesión se copia en `CacheService` hasta 6 horas, y todas esas formas de cerrarla quitan también la copia; si se borra una fila **a mano** en la hoja, la sesión puede seguir valiendo hasta 6 horas.

### Seguimiento, Lista de espera y Sustituciones (26-dic-2026)
Las tres de `Seguimiento.gs`. Se crean solas la primera vez que hacen falta y de ninguna se borran filas.
- **Seguimiento** (`cuando, quien, usuario_id, grupo_id, motivo, nota, hasta`): cada «Ya he hablado». Manda el último de cada persona y grupo: vuelve a «Faltas» solo si falta después de ese día y de `hasta`.
- **Lista de espera** (`espera_id, grupo_id, usuario_id, fecha, quien, fecha_fin, motivo_fin`): por orden de llegada; sin `fecha_fin`, sigue esperando. Inscribir a alguien la cierra (`Inscrito`); deshacer ese alta el mismo día la reabre.
- **Sustituciones** (`sustitucion_id, grupo_id, email, desde, hasta, anulada`): entre esas fechas, `puedeGrupo_` deja pasar a la sustituta. No le salen pendientes de antes de `desde` y no puede cambiar los datos del grupo.
- **Plazas** (columna `plazas` de Grupos, vacía = sin límite): ocupadas = personas que siguen ese día o entran después, sin contar a quien viene un solo día (`ocupadas_`). Llenarse avisa, no impide.

### Cambios (26-dic-2026)
Registro de cambios (`Cambios.gs`): una fila por corrección, con `cuando`, `quien` (correo), `accion` (`CAMBIO` en `Config.gs`), `usuario_id`, `grupo_id`, `fecha` (la de la clase, el alta o la baja), `antes` y `despues`. Todo como texto. La hoja se crea sola la primera vez. No se apunta una lista nueva (ya lleva quién la guardó), solo lo que corrige una que estaba hecha. Nunca lleva teléfonos ni observaciones, solo que han cambiado. Se escribe con `apuntarCambios_`, dentro del bloqueo y después del cambio; si falla, el cambio se queda hecho y llega el correo de error.

### Talleres
| Columna | Descripción |
|---|---|
| taller_id | Texto corto único (ej. `YOGA`) |
| nombre | Nombre para mostrar |
| activo | `SI` / `NO` |
| icono, color | 26-dic-2026. Vacíos = automáticos por el nombre. Solo valores de `ICONOS_TALLER` y `COLORES_TALLER` (`Config.gs`). Las columnas se crean solas al guardar el primer icono |

### Grupos
| Columna | Descripción |
|---|---|
| grupo_id | Texto único (ej. `YOGA-SUELO-LX`) |
| taller_id | Referencia a Talleres |
| nombre | Ej. «Yoga suelo» |
| monitoras | Uno o varios correos separados por comas (permite sustituciones) |
| dias | Días de clase con letras `L,M,X,J,V,S,D` (ej. `L,X`) |
| hora | Texto libre (ej. `10:00`) |
| curso | Ej. `2026-2027` |
| activo | `SI` / `NO` |
| horarios_antes | 19-dic-2026. Horarios anteriores: `L,X\|10:00\|2027-01-10; …` (días, hora y último día en que valió). `dias` y `hora` son el último horario, que puede empezar más adelante. Se lee siempre con `horarioEn_(grupo, fecha)` |

### Usuarios
| Columna | Descripción |
|---|---|
| usuario_id | **ID del centro**, texto, **único** |
| nombre | `APELLIDOS NOMBRE` |
| telefono | Texto, opcional. Se guarda sin espacios, puntos, guiones ni paréntesis (`normalizarTelefono_`; la «/» se deja para no juntar dos números). La app lo enseña como «611 22 33 44» (`formatoTelefono` en `Cliente.html`, 9-nov-2026; con «+34 » delante si lo lleva; si no son 9 cifras, tal cual), también en el campo de la ficha |
| activo | `SI` / `NO` |

### Inscripciones
| Columna | Descripción |
|---|---|
| inscripcion_id | UUID (`Utilities.getUuid()`) |
| usuario_id | Referencia a Usuarios |
| grupo_id | Referencia a Grupos |
| fecha_alta | Primer día en el grupo |
| fecha_baja | **Último día** en el grupo (inclusive). Vacía si sigue |
| motivo_baja | Valor de la lista `motivo_baja` |

### Sesiones
| Columna | Descripción |
|---|---|
| fecha | Fecha de la clase |
| grupo_id | Referencia a Grupos |
| estado | `realizada` o `cancelada` |
| nota | Texto libre opcional |
| registrada_por | Correo de quien la guardó |
| timestamp | Fecha y hora de guardado |

Clave única: `fecha|grupo_id`.

### Asistencia
| Columna | Descripción |
|---|---|
| clave | `fecha|grupo_id|usuario_id` (única, se usa para actualizar sin duplicar) |
| fecha | Fecha de la clase |
| grupo_id | Referencia a Grupos |
| usuario_id | Referencia a Usuarios |
| estado | Código de la hoja Estados |
| taller | Nombre del taller (copia en el momento de guardar) |
| grupo | Nombre del grupo (copia en el momento de guardar) |
| mes | `yyyy-MM` |
| observaciones | Texto libre opcional |
| registrada_por | Correo |
| timestamp | Fecha y hora de guardado |

Las columnas `taller`, `grupo` y `mes` se escriben al guardar para que las tablas dinámicas funcionen sin búsquedas y el histórico no cambie si se renombra un grupo.

**Sin marcar** (9-nov-2026): en una sesión `realizada`, un usuario inscrito ese día **sin fila** en Asistencia está «sin marcar», pendiente solo para él (por ejemplo, una casilla vacía de un Excel importado, o un alta con fecha anterior a una sesión ya guardada). No cuenta en ninguna estadística. Entre cliente y servidor viaja como estado vacío (`ESTADO_SIN_MARCAR` en `Config.gs`, `SIN_MARCAR` en `Cliente.html`); no es una fila de la hoja Estados. En una sesión nueva o cancelada, quien no tiene marca sigue empezando en `ASI`.

### Estados (editable por el admin)

Columnas: `codigo`, `etiqueta`, `tipo`, `color` (`#rrggbb`), `activo` (`SI`/`NO`) y `letra` (la del historial; añadida el 3-nov-2026 al final: «Configuración inicial» la crea en hojas antiguas y la rellena: X, F, J, E). Un estado que deja de usarse se pone `activo = NO` en vez de borrarlo, para no romper el histórico. Datos iniciales (las letras son las que usaban las monitoras en sus Excel):

| codigo | etiqueta | tipo | color (ejemplo) |
|---|---|---|---|
| ASI | Asistido (antes «X») | presente | verde |
| NOJ | Falta (antes, casilla en blanco) | ausente | rojo |
| JUS | Justificada (antes «J») | justificado | amarillo |
| EVE | Evento (antes «E») | neutro | azul |

`tipo` (`presente` / `ausente` / `justificado` / `neutro`) define cómo cuenta cada estado en las estadísticas. **`justificado`** (20-dic-2026, decisión del dueño): no entra en el % ni en el aviso de faltas y sale en su propia columna. En las hojas anteriores `JUS` está escrito como `ausente`: `tipoEstado_` lo lee como `justificado` sin tocar la hoja, y se escribe bien la próxima vez que se guarde ese estado en Ajustes. `JUS` no se puede volver a poner como `ausente`. El estado por defecto de un pase de lista nuevo es `ASI`. Añadir un estado nuevo en la hoja no debe requerir tocar código.

### Listas
Columnas `lista` y `valor`. Inicialmente, la lista `motivo_baja` con: Cambio de grupo, Cambio de domicilio, Motivos de salud, Motivos personales, Otros. «Cambio de grupo» está reservado para la acción de cambiar de grupo. La lista `obs_rapida` (3-nov-2026) guarda los textos rápidos de observaciones del pase de lista: Avisó, Llegó tarde, Se fue antes, Enfermedad, Cita médica.

### Config
Columnas `clave` y `valor`: `curso_activo`, `inicio_curso`, `fin_curso`, `dias_pendientes` (por defecto 14), `faltas_seguidas` (por defecto 3; desde cuántas faltas en el trimestre se avisa en Inicio y en el pase; hasta el 27-dic-2026 eran seguidas, y la clave conserva el nombre) e `inicio_trimestre2` e `inicio_trimestre3` (6-nov-2026; primer día del 2.º y del 3.º trimestre, para «Este trimestre» del Informe y el aviso de faltas; por defecto, el 1 de enero y el 1 de abril siguientes al inicio de curso, `trimestrePorDefecto_`). En hojas creadas antes, «Configuración inicial» añade las claves de Config que falten (los trimestres, calculados con el inicio de curso de la hoja) y la lista `obs_rapida` si no tiene valores.

### Dias especiales
Columnas `fecha`, `tipo` (lista `tipo_dia`: Festivo, Asunto propio, Vacaciones, Otro), `descripcion` y `grupo_id` (vacío = afecta a todos los grupos). Desde el 6-nov-2026, los de todos los grupos («periodos no lectivos») los apunta el admin en Ajustes y los de un grupo, el admin o sus monitoras en Gestión › Días libres. Sustituye a las palabras escritas en vertical en los Excel antiguos («ASUNTO PROPIO»…). Un día especial no genera pendiente, y el pase de lista de ese día muestra un aviso (se puede pasar lista igualmente si hubo clase).

## 6. Reglas de negocio

1. **Inscrito en una fecha**: `fecha_alta ≤ fecha` y (`fecha_baja` vacía o `fecha ≤ fecha_baja`).
2. **Sesión esperada**: la letra del día de la semana está en el horario que tenía el grupo **esa fecha** (`horarioEn_`, 19-dic-2026; antes, siempre el actual, y cambiar los días creaba pendientes falsos), la fecha está entre `inicio_curso` y `fin_curso` y no es un día especial de ese grupo (hoja Dias especiales).
3. **Sesión pendiente**: sesión esperada, anterior a hoy, dentro de los últimos `dias_pendientes` días, sin fila en Sesiones y **con al menos un usuario inscrito ese día** (regla 1; añadido el 4-nov-2026: un grupo vacío no tiene lista que pasar). La sesión de hoy no es pendiente, aparece en «Hoy».
4. **Guardar sesión**:
   - La fecha no puede ser futura.
   - La monitora debe tener acceso al grupo (o ser admin).
   - El payload debe incluir **exactamente** a los usuarios inscritos en esa fecha: ni sobra ni falta ninguno.
   - Cada estado debe existir en la hoja Estados, o ser vacío («sin marcar», 9-nov-2026): no se escribe fila y se borra la que hubiera.
   - Se hace *upsert* en Asistencia por `clave` y en Sesiones por `fecha|grupo_id`, con estado `realizada`.
   - **No se pisa la lista de otra persona** (19-dic-2026, `cambioDeOtra_`): `api_sesion` da `version` (el último cambio de la lista, también los hechos desde el Historial) y el pase la devuelve como `visto`. Si otra persona la ha cambiado después y no dice lo mismo, no se escribe y se responde `{ conflicto: { nombre, cuando } }`, salvo con `forzar`. Los cambios propios no cuentan. Sin `visto` (app antigua) se guarda como antes. Desde el 26-dic-2026 también lo comprueban «No hubo clase» y, casilla a casilla, el Historial (`antes`).
5. **Cancelar sesión**: crea o actualiza la fila de Sesiones con estado `cancelada` (la interfaz pide confirmación). Desde el 4-nov-2026 **no se borra nada**: las filas de Asistencia de esa sesión se conservan, por si se canceló por error, pero **no cuentan** en ningún cálculo de la app (historial, informe y su exportación, ficha del usuario y faltas del trimestre leen de `asistenciaQueCuenta_()` en `Servicio.gs`, que las quita). Al abrir el pase de una sesión cancelada se ven esas marcas, y volver a guardar la lista la deja de nuevo como `realizada` y las hace contar otra vez. Ojo: una tabla dinámica hecha a mano sobre la hoja Asistencia sí las incluiría; hay que cruzarla con Sesiones.
6. **Usuarios**:
   - `usuario_id` único, comparado como texto y sin espacios.
   - El nombre se normaliza (`normalizarNombre_` en `Servicio.gs`) al crearlo, al editarlo y al importarlo: mayúsculas, sin tildes ni diéresis (se conserva la Ñ), cada símbolo o número pasa a ser un espacio («García-López, Mª José» → `GARCIA LOPEZ M JOSE`), espacios recortados y sin dobles espacios (9-nov-2026; antes, solo mayúsculas y espacios). Los nombres que ya estaban en la hoja no se cambian solos: «Validar datos» los lista con cómo quedarían. Al importar, un usuario existente cuyo nombre solo difiere en tildes o símbolos no genera aviso.
   - Si se da de alta un ID que ya existe, **no se crea nada nuevo**: solo se inscribe al usuario existente.
   - **Posibles duplicados** (3-nov-2026): al crear un usuario con un ID nuevo, si ya hay otro con un nombre parecido, no se crea y se devuelve `{ parecidos: [...] }`; la app pregunta «¿Es la misma persona?» (usar el existente o «Es otra persona: crear», que repite la llamada con `crear_aunque_parecido: true`). Parecido = todas las palabras del nombre más corto (al menos dos) están en el otro, en cualquier orden, sin tildes, sin «DE», «LA»… y con una errata por palabra de 4 letras o más. Las importaciones crean igualmente y lo anotan en los avisos; «Validar datos» lista los pares parecidos que ya hay.
7. **Inscripciones**:
   - `fecha_baja ≥ fecha_alta`.
   - No puede haber dos inscripciones solapadas del mismo usuario en el mismo grupo.
   - Reinscribirse tras una baja crea una fila nueva con `fecha_alta` posterior a la baja anterior.
   - **Deshacer** (4-nov-2026): deshacer una baja quita su `fecha_baja` y su motivo (no vale para un cambio de grupo, ni si después se ha vuelto a inscribir en el grupo). Deshacer una inscripción borra su fila si no tiene baja ni registros de Asistencia en el grupo desde su alta; si el usuario se creó al inscribirlo, se queda creado. Deshacer un «No hubo clase» deja la sesión como `realizada` si tiene marcas guardadas y, si no, quita su fila de Sesiones (vuelve a estar pendiente).
   - Alta y baja admiten **fechas retroactivas**. Si después de la baja hay marcas de esa persona en el grupo (`marcasPosteriores_`, 26-dic-2026), la app pregunta antes. Esas marcas se conservan y cuentan, no salen en el pase y volver a guardar la lista no las borra; «Validar datos» las lista.
   - **Inactivo** (26-dic-2026): no se puede marcar como inactivo a quien sigue en un grupo activo (`motivoSigueInscrito_`): antes, la baja. «Validar datos» avisa de los que ya estuvieran así.
   - **Borrar los datos personales** (26-dic-2026, `borrarDatosUsuario_`, solo admin): quien ya no está en ningún grupo pasa a llamarse `DATOS BORRADOS` (`NOMBRE_BORRADO`), sin teléfono, observaciones ni motivos de baja (salvo «Cambio de grupo»), y también en la hoja Cambios. Conserva su ID del centro y sus filas, así que las cifras no cambian. Si vuelve, se le inscribe por su ID escribiendo otra vez el nombre.
   - **Curso cerrado** (26-dic-2026, `cerrado_hasta` en Config): hasta ese día una monitora no cambia listas, altas, bajas ni días libres (`comprobarCursoAbierto_`); el admin sí. Toda escritura nueva con fecha tiene que llamarla.
   - **Alguien solo un día** (26-dic-2026): inscripción con alta y baja el mismo día y motivo «Solo un día» (`MOTIVO_SOLO_DIA`, reservado). El informe no la cuenta como alta ni como baja, pero sí a la persona. «Se queda en el grupo» le quita la baja (`deshacerBaja_`).
   - **Curso siguiente** (26-dic-2026, `renovarCurso_`): conserva el `grupo_id`; baja con motivo «Fin de curso» el último día y alta nueva el primero para quien sigue. Ese motivo no cuenta como baja en el informe ni se puede elegir (`MOTIVOS_RESERVADOS`). El curso anterior queda cerrado.
8. **Cambio de grupo**: baja en el grupo de origen con motivo «Cambio de grupo» y `fecha_baja` = día anterior, y alta en el destino con `fecha_alta` = fecha del cambio. Falla si ya hay inscripción activa en el destino.
9. **Permisos**: una monitora ve y modifica solo los grupos en cuya columna `monitoras` aparece su correo. El admin ve y modifica todo. Los teléfonos solo se envían al cliente para los grupos a los que la monitora tiene acceso. Desde el 6-nov-2026 las monitoras también **exportan** el informe (PDF u hoja de cálculo, descarga o correo), solo con sus grupos.
10. **Gestión y Configuración** (6-nov-2026, `Admin.gs`): la pestaña Gestión es de todas, cada una con lo suyo; Configuración (pestaña «Ajustes»), solo del admin (`comprobarAdmin_`).
   - **Grupos**: la monitora modifica solo sus grupos (nombre, taller, días, hora, activo) y crea grupos y talleres nuevos; el grupo que crea queda a su nombre. **No** cambia las monitoras de un grupo: al guardar, el servidor conserva las que tenía.
   - **Usuarios**: la monitora busca entre todos (ID y nombre) y crea usuarios nuevos, pero solo ve la ficha, el teléfono (y busca por él) y cambia los datos de los **usuarios de sus grupos**: los que tienen o han tenido alguna inscripción en uno de ellos (`usuariosDeMonitora_`). En su ficha solo salen sus grupos (inscripciones y asistencia).
   - **Días libres**: la monitora apunta y quita los de sus grupos; los de todos los grupos (grupo vacío) solo el admin (`comprobarDiaDeMonitora_`).

## 14. Estadísticas para la memoria (Fase 2)

Implementado en `Informes.gs` (pestaña Informe de la app y exportación en PDF u hoja de cálculo, para descargar o enviar por correo, en vez de una hoja «Informe» fija). Contenido:

- **% de asistencia** = registros de tipo `presente` ÷ (registros `presente` + `ausente`), por grupo, taller y mes. Las faltas justificadas se cuentan aparte (20-dic-2026) y, como los estados `neutro`, no entran en el cálculo.
- **Usuarios distintos atendidos**: IDs distintos con al menos un registro `presente`, en total y por taller.
- **Altas y bajas por mes** y **motivos de baja**, desde Inscripciones.
- **Participación en eventos y excursiones** por mes y grupo.
- **Sesiones realizadas frente a canceladas**, desde Sesiones.
