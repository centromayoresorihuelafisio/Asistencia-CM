# API del servidor

_Detalle que antes estaba en `CLAUDE.md`, con los mismos números de sección (19-dic-2026). Se consulta con búsqueda cuando hace falta, no entero._

## 8. API (funciones llamadas desde el cliente con `google.script.run`)

Todas devuelven `{ ok: true, data: ... }` o `{ ok: false, error: "mensaje en español" }`. Nunca lanzan excepciones al cliente. Cada una comprueba la identidad y los permisos.

| Función | Descripción |
|---|---|
| `api_init()` | Monitora (email, nombre, rol), fecha de hoy, curso (con `trimestre2` y `trimestre3`, 6-nov-2026), estados, motivos de baja, observaciones rápidas (`obsRapidas`) y grupos accesibles |
| `api_inicio(fecha)` | Pendientes y grupos de la fecha con el estado de su sesión; en el de hoy, también `proxima` (la próxima clase: fecha, nombre y hora); y `ultimaLista` (grupo de la última lista pasada) |
| `api_vigilar()` | «Faltas» de Inicio (30-nov-2026, `usuariosAVigilar_`): `{ aviso, usuarios }`, los inscritos hoy en los grupos activos de la monitora con `aviso` faltas o más en este trimestre (las mismas reglas que el pase), con grupo, teléfono y nº de faltas, de más a menos |
| `api_sesion(grupo_id, fecha)` | Usuarios inscritos en esa fecha y estados guardados (o por defecto). Cada usuario lleva también `inscripcion_id`, `fecha_baja` y `faltas` (las del trimestre antes de esa fecha; 0 si no llega al aviso) |
| `api_guardarSesion(payload)` | Guarda la sesión (regla 4). Con `visto` (la `version` de `api_sesion`) puede devolver `{ conflicto }`; `forzar` guarda igualmente. Después, la copia semanal si toca |
| `api_copiaAhora()` | Admin. Copia de seguridad a mano; devuelve `{ ultima, carpetaUrl, guardar }`, que también va en `api_configuracion` como `copia` |
| `api_cancelarSesion(grupo_id, fecha, nota, opciones)` | Cancela la sesión (regla 5). `nota` (motivo) es opcional. 26-dic-2026: con `opciones.visto` (y sin `forzar`), si otra persona ha pasado la lista después devuelve `{ conflicto }` sin cancelar; `notaAntes`, la nota que tenía. No admite fechas futuras |
| `api_grupo(grupo_id)` | Inscripciones activas del grupo |
| `api_usuariosAlta()` | Todos los usuarios, solo `{ usuario_id, nombre }` (sin teléfonos), para buscar en el móvil en la pestaña Alta y con la lupa de Inicio |
| `api_altaUsuario(grupo_id, datos)` | Crea el usuario si no existe e inscribe; devuelve `{ creado, nombre, inscripcion_id }`. Con un nombre parecido a otro devuelve `{ parecidos }` sin crear, salvo `datos.crear_aunque_parecido`. Desde el 26-dic-2026: `datos.solo_dia`, solo esa fecha; con `datos.avisar`, si el grupo está lleno devuelve `{ lleno: { plazas, ocupadas } }` sin inscribir (igual en `api_cambiarGrupo` y `api_usuariosEnBloque`) |
| `api_baja(inscripcion_id, fecha_baja, motivo, opciones)` | Da de baja. 26-dic-2026: con `opciones.avisar`, si hay marcas después de la baja no la da y devuelve `{ posteriores: { cuantas, ultima } }` |
| `api_cambiarGrupo(inscripcion_id, grupo_destino, fecha, opciones)` | Cambio de grupo (regla 8). `opciones.avisar`, como en `api_baja` |
| `api_deshacerBaja(inscripcion_id)` | Quita la baja (regla 7, «Deshacer»). No sirve para un cambio de grupo |
| `api_deshacerAlta(inscripcion_id)` | Borra una inscripción recién hecha, si nada depende de ella (regla 7, «Deshacer») |
| `api_deshacerCancelar(grupo_id, fecha, nota)` | Deshace un «No hubo clase»: `realizada` si tiene marcas; si no, vuelve a pendiente (regla 7, «Deshacer») |
| `api_cancelarSesiones(lista, nota)` | «No hubo clase» en varias (`lista` = `[{ grupo_id, fecha }]`, máx. 200). Comprueba todo antes de escribir; no toca las que ya tienen sesión. Devuelve `{ canceladas, saltadas }` |
| `api_deshacerCancelarVarias(lista)` | Deshace lo anterior: vuelven a pendiente las que sigan sin clase y sin marcas. Devuelve `{ quitadas }` |
| `api_historial(grupo_id, mes)` | Cuadrícula del grupo en el mes `yyyy-MM` (7.4) |
| `api_guardarCeldas(grupo_id, cambios)` | 9-nov-2026. Casillas cambiadas en la cuadrícula del Historial, `[{ fecha, usuario_id, estado }]` (estado vacío = sin marcar; máx. 1.000). Cada usuario inscrito ese día; un día sin sesión pasa a hecha; un día sin clase se rechaza. Conserva las observaciones. 26-dic-2026: con `antes` (lo que se veía) en un cambio, si otra persona ha cambiado esa casilla no se toca y va en `conflictos` |
| `api_analizarImportacion(libro)` | 9-nov-2026. `libro = { nombre, hojas: [{ nombre, filas: [[texto]] }] }` (lo lee el navegador). Vista previa sin escribir nada: grupos encontrados con sus usuarios, días, marcas, palabras y avisos, grupo sugerido, y los grupos de la monitora, talleres y (admin) monitoras |
| `api_importarExcel(libro, decisiones)` | 9-nov-2026. Importa lo elegido en la vista previa (sección 10): `modo` (`ambos`, `usuarios` o `asistencia`) y, por grupo, `sustituir` para reescribir días que ya tienen lista; con `asistencia` devuelve `saltados` (`[{ usuario_id, nombre }]`). Vuelve a analizar el libro; devuelve un resumen por grupo |
| `api_informe(desde, hasta, taller_id)` | Tablas del informe (7.5); solo grupos visibles para la monitora |
| `api_exportarInforme(desde, hasta, taller_id, formato)` | Admin y monitoras (con sus grupos). `formato`: `pdf` o `xlsx`. Devuelve el archivo del informe, `{ nombre, tipo, base64 }`, para descargarlo (7.5) |
| `api_enviarInforme(desde, hasta, taller_id, formato, correo)` | Admin y monitoras (con sus grupos). Envía el archivo del informe por correo como adjunto; devuelve `{ correo }` |
| `api_gestion()` | Todas (6-nov-2026), con lo suyo: sus grupos (el admin, todos), todos los talleres (para elegir), `listas.tipo_dia`, sus días libres y los de todos los grupos, total de usuarios y, solo al admin, `monitoras` (para las casillas del grupo) |
| `api_configuracion()` | Admin (6-nov-2026). Estados, config (con `trimestre2` y `trimestre3`), listas, `motivoReservado`, periodos no lectivos (`periodos`: días libres de todos los grupos) y `urlInstalar` (página para instalar la app) y monitoras (con `solicitada`, `ultimoAcceso`, `propietaria` —administradora fija— y `sesiones`) |
| `api_guardarGrupo(datos)` | Crea (sin `grupo_id`) o modifica un grupo; `taller_nuevo` crea el taller. Si cambia el horario, `desde` = primer día del nuevo o `siempre` (hoy, si no viene). Monitora: solo sus grupos; el nuevo, a su nombre; no cambia `monitoras` (regla 10) |
| `api_usuariosGestion(texto)` | Busca usuarios (máx. 100). Cada uno con `propio`; a la monitora, el teléfono solo de los suyos (regla 10) |
| `api_usuario(usuario_id)` | Ficha: datos, inscripciones (con `dias` y `hora` de hoy), asistencia del curso (con `ultimasFaltas`, hasta 5 fechas) y `ultima: { fecha, grupo }` (última vez que vino, o `null`). Monitora: solo usuarios de sus grupos, y solo con sus grupos |
| `api_fichas()` | 27-dic-2026. Las fichas de todos los usuarios activos que puede ver, iguales que las de `api_usuario`, en una sola llamada (`fichasDe_`). Para tenerlas ya cargadas |
| `api_guardarUsuario(datos, nuevo)` | Crea o modifica un usuario. Al crear, igual que `api_altaUsuario` con los parecidos. Monitora: modifica solo los de sus grupos |
| `api_borrarDatosUsuario(usuario_id)` | 26-dic-2026. Solo admin. Borra nombre, teléfono, observaciones y motivos de baja de quien ya no está en ningún grupo, y conserva su ID y sus cifras (`Cambios.gs`) |
| `api_cambios(texto)` | 26-dic-2026. Solo admin. Últimos 200 cambios que coincidan: `{ total, cambios: [{ cuando, quien, accion, usuario_id, nombre, grupo, fecha, antes, despues }] }` |
| `api_hablado(usuario_id, grupo_id, { motivo, hasta, nota })` | 26-dic-2026. «Ya he hablado» de «Faltas». `motivo`, uno de `SEGUIMIENTO_MOTIVOS`; `hasta`, opcional |
| `api_apuntarEspera(grupo_id, datos)` · `api_quitarEspera(espera_id)` | 26-dic-2026. Lista de espera. `datos`, como en `api_altaUsuario` (crea al usuario si no existe, o `{ parecidos }`). Devuelve `{ creado, nombre, puesto }` |
| `api_guardarIconoTaller(tallerId, icono, color)` | 26-dic-2026. Admin, o monitora de un grupo de ese taller (no como sustituta). `api_init` devuelve en `talleres` los elegidos |
| `api_guardarSustitucion({ grupo_id, email, desde, hasta })` · `api_quitarSustitucion(id)` | 26-dic-2026. Solo admin |
| `api_cerrarCurso(cerrar)` | 26-dic-2026. Solo admin, con el curso terminado. `false` lo vuelve a abrir |
| `api_datosRenovar()` | 26-dic-2026. Solo admin. `{ puede, fin, curso, propuesta: { curso, inicio, fin }, grupos: [{ grupo_id, nombre, taller, dias, hora, monitoras, usuarios: [{ usuario_id, nombre, ultima }] }] }` |
| `api_renovarCurso(datos)` | 26-dic-2026. Solo admin. `{ curso, inicio, fin, grupos: [{ grupo_id, sigue, dias, hora, monitoras, usuarios, vistos }] }`, con todos los grupos activos. Si los inscritos ya no son los `vistos`, no cambia nada. Devuelve `{ siguen, noSiguen, personas, personasNo }` |
| `api_usuariosEnBloque(ids, accion, datos)` | 9-nov-2026. Selección múltiple de Gestión › Usuarios (máx. 500). `accion`: `inscribir` (`{ grupo_id, fecha_alta }`; si estaba inactivo, vuelve a activo), `baja` (`{ fecha_baja, motivo, grupo_id }`, `grupo_id` vacío = todos sus grupos visibles; solo inscripciones sin baja que empiecen ese día o antes), `cambiar` (`{ grupo_id, grupo_destino, fecha }`: cambio de grupo, regla 8, de quien sigue en `grupo_id`), `inactivo` o `activo`. Monitora: inscribe solo en sus grupos, da de baja solo de ellos y cambia activo solo a usuarios de sus grupos. Devuelve `{ hechos, saltados: [{ usuario_id, nombre, motivo }] }` |
| `api_guardarDiaEspecial(datos)` / `api_borrarDiaEspecial(fecha, grupo_id)` | Días libres. Monitora: solo los de sus grupos; los de todos los grupos (`grupo_id` vacío), solo admin |
| `api_guardarEstado(datos, nuevo)` | Admin. Crea o modifica un estado |
| `api_guardarConfig(datos)` | Admin. Curso, fechas, inicio del 2.º y 3.º trimestre (`trimestre2`, `trimestre3`), días de pendientes y faltas para avisar (`faltasAviso`) |
| `api_guardarLista(lista, valores)` | Admin. Sustituye los valores de `motivo_baja`, `tipo_dia` u `obs_rapida` |
| `api_guardarMonitora(datos, nuevo)` | Admin. Crea o modifica una monitora: `{ email, nombre, rol, activa }`. Desactivarla cierra sus sesiones (devuelve `sesionesCerradas`); darle acceso (crearla activa o activarla) le envía un correo (devuelve `avisada`). `api_gestion` lleva `monitoras` |
| `api_cerrarSesionesMonitora(email)` | Admin (9-nov-2026). Cierra sus sesiones en todos los aparatos (salvo la de quien lo hace); devuelve `{ cerradas }` |

Contrato del payload de guardado:

```json
{
  "grupo_id": "YOGA-SUELO-LX",
  "fecha": "2026-11-04",
  "nota": "",
  "registros": [
    { "usuario_id": "1498", "estado": "ASI", "observaciones": "" }
  ]
}
```

Los nombres de campos del contrato se mantienen idénticos en cliente y servidor. Cualquier cambio se aplica en ambos lados a la vez.
