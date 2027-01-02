# Mapa de la app

Qué ve la persona, qué archivos lo controlan y qué vigilar al tocarlo. Máximo, 2 páginas. El detalle está en `docs/`.

**Cómo está hecha.** Lo que se ve son los archivos `Cliente….html` (qué hace) y `Estilos.html` (colores y tamaños). Lo que decide y guarda son los `.gs`, que viven en Google. Los datos están en la hoja de cálculo.

**Pedir un cambio a un chat.** Pégale este mapa, `CLAUDE.md` y los archivos de la fila que toque. Pídele «el texto exacto que busco y el que pongo en su lugar», no el archivo entero: los largos los corta.

## Pantallas

| Lo que ve la persona | Archivos | Cuidado con |
|---|---|---|
| **Entrar** con Google | `pwa/api.js`, `Auth.gs` | Un fallo aquí deja a todas fuera. Solo entran los correos activos de Ajustes › Monitoras |
| **Inicio**: arriba, la fecha con sus flechas y la lupa; una tarjeta con lo que toca ahora («Pasar lista», «Ponerme al día» o, sin nada por hacer, un dibujo y la próxima clase); clases de hoy con el icono de su taller; avisos (listas sin pasar de otros días, que se pueden marcar «No hubo clase» varias a la vez, y personas con faltas, una fila cada una que abre su panel); resumen de la semana; mis grupos | `ClienteInicio.html`, `Servicio.gs` | Una lista «sin pasar» de otro día tiene una regla exacta («Pendiente», en `CLAUDE.md`). Una lista por enviar cuenta como hecha; una rechazada o recuperada, no |
| **Pasar lista**: tocar = Asistido o Falta, «⋮», nota; abajo, cuántos asisten y faltan, y Guardar (o Guardar y seguir: primero las de hoy). Si la fecha no es hoy, banda ámbar arriba. Justificada y otros dejan el panel abierto para apuntar el motivo | `ClientePase.html`, `Servicio.gs` | Es lo más usado: 2 o 3 toques y Guardar. Guardar dos veces no puede duplicar |
| **«Ya he hablado»**, alguien solo un día, lista de espera y sustituciones | `ClienteSeguimiento.html`, `Seguimiento.gs` | Sin detalles médicos en las notas. Una sustituta deja de ver el grupo sola al acabar sus fechas |
| **Envío de listas**: «Guardando…», «Por enviar», «1 lista no se llegó a enviar» (con «Enviar ahora»), «No hubo clase» (una o varias) | `ClientePorGuardar.html`, `Servicio.gs` | Si se rompe, se pierden listas. Probar también sin conexión |
| **Altas y bajas** de un grupo: «Lista» (tocar a alguien para darle de baja o cambiarle) y «Alta» | `ClienteGrupo.html`, `Servicio.gs` | No se borra a nadie: se pone fecha de baja, y ese día aún cuenta. Si hay asistencia después de esa fecha, o no quedan plazas, pregunta |
| **Historial**: cuadrícula del mes, se corrige tocando. Abre el grupo de la clase de hoy o, si no hay, el último con lista pasada. Los nombres largos salen abreviados; enteros, en la ficha | `ClienteHistorial.html`, `Informes.gs` (ver), `Servicio.gs` (guardar) | Se guarda solo a los 1,5 s. No pisa la casilla que haya cambiado otra persona |
| **Informe**: porcentajes, gráficos, PDF y Excel, correo | `ClienteInforme.html`, `Informes.gs` | El % es presentes ÷ (presentes + ausentes); «Justificada» va aparte |
| **Icono y color de cada taller**: tocando su icono en Gestión › Grupos y talleres | `ClienteTalleres.html`, `Admin.gs` | Sale solo por el nombre del taller. La lista de dibujos y colores está también en `Config.gs` y tiene que ser igual |
| **Color de la app**: siete colores en Gestión, a un toque; cada móvil recuerda el suyo | `ClienteColor.html`, `Estilos.html` | También es el color de «Asistido». Que no se parezca al rojo, al ámbar ni al gris, que ya significan otra cosa |
| **Guía rápida**: cómo se hace cada cosa, paso a paso, con buscador, un ejemplo para practicar y botones «Ir a…» que llevan a la pantalla (Gestión) | `ClienteGuia.html` | Nombra los botones tal como salen: si cambia uno, cambiarlo también ahí. Las palabras que entiende el buscador están junto a cada tarea. Al volver de un «Ir a…» se sigue en la guía |
| **Gestión**: menú, grupos y horarios (arriba, «Ver inscritos»), «Gestos» | `ClienteGestion.html`, `Admin.gs` | Un horario nuevo vale desde una fecha; lo anterior no cambia |
| **Gestión › Usuarios**: buscar, ficha (teléfono; grupos, que al tocarlos permiten cambiar o dar de baja; asistencia en tres cifras con las últimas faltas; los datos se cambian con «Editar») y varios a la vez. La ficha también se abre desde el Historial, los avisos de faltas, la lupa, el Registro de cambios y tocando el nombre de arriba en el panel de una persona (Pasar lista, un grupo, lista de espera) | `ClienteUsuarios.html`, `Admin.gs` | El ID es el del centro. Una monitora solo abre los de sus grupos. Al volver de la ficha se está donde se estaba, con las marcas sin guardar. Las fichas y los grupos se cargan solos al abrir la app; justo tras un cambio puede verse un instante el dato anterior. «Borrar sus datos personales» (solo admin) no tiene vuelta atrás; las cifras quedan |
| **Gestión › Días libres** y **Tu cuenta** | `ClienteConfiguracion.html`, `Admin.gs`, `Auth.gs` | Un día libre quita ese pendiente |
| **Gestión › Importar** desde Excel | `ClienteImportar.html`, `Importar.gs` | Lo más delicado: probar antes con pocos datos |
| **Ajustes** (solo admin): curso, periodos no lectivos, estados, listas, monitoras, «Ver como» | `ClienteConfiguracion.html`, `Admin.gs`, `Auth.gs` | Cambiar cómo cuenta un estado cambia todos los porcentajes |
| **Ajustes › Curso › Fin de curso**: cerrar el curso y preparar el siguiente, grupo por grupo | `ClienteCurso.html`, `Curso.gs` | Solo al terminar el curso. No se deshace desde la app: hace una copia antes |
| **Ajustes › Registro de cambios**: quién corrigió qué y qué ponía antes | `ClienteCambios.html`, `Cambios.gs` | Nunca guarda teléfonos ni observaciones |
| **Ajustes › Copias de seguridad** | `ClienteGestion.html`, `Copias.gs` | Se hace sola cada semana al guardar una lista |
| **Menú «Asistencia» de la hoja**: configuración inicial, importar, validar | `Main.gs`, `Setup.gs`, `Importar.gs` | Las columnas nuevas, siempre al final |

## Lo que se usa en todas

| Qué es | Archivos | Cuidado con |
|---|---|---|
| Colores, letra, tamaños | `Estilos.html` | Cambiar las variables del principio (`:root`), no colores sueltos. La línea larguísima del principio es la letra de los títulos: no tocarla |
| Iconos | `ClienteIconos.html` (los de talleres, en `ClienteTalleres.html`) | Todos son de la misma colección, Lucide. No mezclar con otros |
| Título de arriba, barra de abajo, paneles, avisos, botón atrás, memoria | `Cliente.html` | Afecta a todas las pantallas |
| Qué hace cada botón | `ClienteEventos.html` | Un botón nuevo necesita su línea `case` aquí |
| Deslizar, mantener pulsado, tirar para actualizar | `ClienteGestos.html` | Apuntarlo también en `GESTOS` (`ClienteGestion.html`) |
| Lista de peticiones al servidor, correo si falla algo | `Api.gs` | Una nueva va también en `accionesPWA_`, o no funciona en el móvil. El correo de error llega como mucho una vez al día |
| Leer y escribir en la hoja | `Repo.gs` | Afecta a todo. Mejor no tocarlo |
| Nombres de hojas y columnas, administradoras fijas | `Config.gs` | Tienen que coincidir con la hoja |
| **Página para instalar la app** (`…/Asistencia-CM/instalar.html`): pasos para Android o iPhone, código QR y cartel. Se manda con «Enviar la app» (Ajustes › Monitoras) y en el correo de acceso | `pwa/instalar.html`, `ClienteConfiguracion.html`, `Auth.gs` | Los pasos de «Pasar lista» salen de la guía. El código QR lleva esa dirección: si cambia, hay que rehacerlo |
| Nombre, icono, instalación y franjas del móvil (gris la de arriba, blanca la de abajo) | `pwa/`, `Main.gs` | El icono está en los dos sitios y tiene que ser igual. El color de la de abajo (`pwa/manifest.json`) tarda en cambiar en las apps ya instaladas |
| Permisos de Google | `appsscript.json` | Un permiso nuevo hay que aceptarlo a mano en el editor de Apps Script o la app se para |
| Pruebas y publicación | `comprobar/reglas.js`, `.github/workflows/pwa.yml` | Si una prueba falla, no se publica |

Un archivo `Cliente….html` nuevo necesita su línea `// @incluir` en `Cliente.html`. Un `.gs` nuevo hay que añadirlo a las listas de `pwa/build.js`, `sim/build.js` y `comprobar/reglas.js`.

## Publicar y volver atrás

- **Publicar**: guardar en `main` (*Commit changes* en GitHub, o *Commit* y *Push* en GitHub Desktop). En la pestaña **Actions**, verde = publicado y rojo = no (sigue la versión de antes; si lo único rojo es «Falta publicar el servidor», falta la clave de Google). Después, cerrar y abrir la app.
- **Si el cambio toca varios archivos**, guardarlos juntos con GitHub Desktop: de uno en uno se publicaría a medias.
- **Volver atrás**: GitHub Desktop › *History* › botón derecho sobre el cambio › *Revert changes in commit* › *Push origin*. Se publica solo. Si hay varios, del más nuevo al más antiguo.
- **Los datos no vuelven atrás**: están en la hoja (*Archivo › Historial de versiones*, o Ajustes › Copias de seguridad).
- **Nunca** guardar en GitHub contraseñas, claves ni datos de usuarios: el repositorio es público.
