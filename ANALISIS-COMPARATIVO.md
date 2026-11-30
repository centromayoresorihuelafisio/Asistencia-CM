# Análisis comparativo con Contabilidapp y la app de entrenamiento

_30-nov-2026. Estado: mejoras 1 a 6 hechas el 30-nov-2026 (sección 16 de `CLAUDE.md`); la 7 y la 8 esperan una decisión del dueño; la 9 y la 10, para más adelante._

**Cómo se ha hecho:** lectura de la documentación y el historial de las tres apps (`Contabilidapp`: `CONTEXTO.md`, `docs/PROGRESS.md` y `docs/REDISENO2_ANALISIS.md`; `fabio-training-app`: `CLAUDE.md`, `docs/PROGRESS.md`, `docs/REDISENO3_ANALISIS.md` y `docs/ANALISIS_APP.md`) y del código de Asistencia (`Cliente.html`, `Estilos.html`, `Servicio.gs`, `Repo.gs`, `pwa/`). No se han abierto las otras dos apps con datos reales.

**Escala:** impacto y esfuerzo como **A** (alto), **M** (medio) o **B** (bajo). Esfuerzo B son menos de 2 h, M media sesión y A una sesión o más.

## 1. Resumen

En **aspecto, movimiento y navegación**, Asistencia ya está al nivel de las otras dos: el 30-nov-2026 recibió el mismo acabado premium que Contabilidapp (color tinta, bloque protagonista, siluetas, cifras que cuentan, pulsación, hoja con rebote, vibración) y el mismo deslizamiento entre pestañas.

Donde se queda por detrás:

- **Enseñar los datos:** el Informe son tablas. Contabilidapp los enseña con barras y columnas y los compara con la media.
- **App conectada:** en Contabilidapp, tocar un dato lleva a lo que hay detrás. En Asistencia, el Informe y el bloque protagonista no llevan a ningún sitio.
- **Avisar sin que se lo pidan:** las otras dos avisan de lo que importa (categorías cerca del límite, zona del cuerpo que va a peor, resumen de la semana, correos y recordatorios automáticos). Asistencia solo avisa de las faltas seguidas dentro del pase de lista.
- **Sin red:** la app de entrenamiento funciona entera sin conexión. Asistencia guarda sin red las listas pasadas, pero no puede abrirse sin red.
- **Red de seguridad:** la app de entrenamiento tiene pruebas automáticas de sus cálculos. Asistencia no.

## 2. Comparación por áreas

| Área | Contabilidapp | Entrenamiento | Asistencia | ¿Al nivel? |
|---|---|---|---|---|
| Color y jerarquía | Tinta, un bloque protagonista, color con significado fijo | Acento elegible, «color = tipo, relleno = estado» | Tinta, bloque protagonista, ámbar = por hacer, gris = día libre | Sí |
| Carga | Siluetas, memoria mientras está abierta, caché en el servidor | Datos en el móvil (Firestore sin conexión) | Siluetas, memoria, precarga de todas las pestañas, caché en el servidor (`Repo.gs`) | Sí, salvo sin red |
| Movimiento | Cifras que cuentan, barras que crecen, pulsación, rebote, vibración | Igual de sobrio, con anillos y tramos | Igual que Contabilidapp | Sí |
| Navegación | Atrás de Android, deslizar entre pestañas sin fin | Atrás, deslizar | Atrás, deslizar sin fin (30-nov-2026) | Sí |
| Cabecera | El mes como título, se encoge al bajar | El día o el mes como título | La fecha o el mes como título; el título pasa a la barra al bajar | Sí |
| Gráficos | Barras finas con «% del gasto» y comparación con la media; columnas de 12 meses | Gráficas propias en SVG (peso, volumen, tiempos) | Solo cifras y tablas en el Informe | **No** |
| Tocar un dato y ver lo de detrás | Sí, en Inicio y Análisis | Parcial | Solo de la cuadrícula a la ficha | **No** |
| Avisos útiles en la pantalla principal | Categorías por encima del 80 % | Resumen semanal, recordatorio mensual, zona en aumento | Pendientes; faltas seguidas solo dentro del pase | **Parcial** |
| Automático por correo | Correos y recordatorios con activadores | No aplica | Solo exportar a mano | **No** |
| Deshacer | Sí | Sí, al borrar | Sí (bajas, inscripciones) | Sí |
| Tema oscuro | Sí | Solo oscuro | Solo claro (decisión del 3-nov-2026) | A propósito |
| Pruebas automáticas | No | Sí (`node --test`) | Simulación, sin pruebas de los cálculos | **Parcial** |
| Ayuda de gestos | No | Anotada (U8) | No, y ya hay seis gestos | **No** (ninguna) |
| Modo de pruebas sin datos reales | Modo demo | Emuladores | Simulación `sim/` | Sí |

## 3. Mejoras propuestas

Ordenadas de más impacto y menos esfuerzo a menos. Cada una dice de qué app sale la idea.

| # | Mejora | Inspirada en | Impacto | Esfuerzo |
|---|---|---|---|---|
| 1 | ~~hecho~~ **Tocar lleva a lo que hay detrás.** En el Informe, tocar un mes, taller o grupo abre su Historial (grupo y mes); tocar el bloque protagonista de Inicio despliega los pendientes o lleva a la primera lista sin pasar. | Contabilidapp («App interconectada») | A | B |
| 2 | ~~hecho~~ **Informe con gráficos.** «Por mes» como columnas que crecen con el % de cada mes; por taller y grupo, barras finas de 4 px con el % y, debajo, la comparación con el periodo anterior («↑ 3 puntos que el trimestre pasado» o «como siempre»). Las tablas quedan debajo, plegadas, para el PDF y la memoria. | Contabilidapp (Análisis) | A | M |
| 3 | ~~hecho~~ **«A vigilar» en Inicio.** Sección plegable con los usuarios de tus grupos que llevan N faltas seguidas (el número de Ajustes › Curso), con el grupo y un toque para abrir su ficha y llamar. Hoy solo se ve dentro del pase de lista. | Contabilidapp (categorías cerca del límite) y entrenamiento (zona que va a peor) | A | M |
| 4 | ~~hecho~~ **Resumen de la semana pasada** los lunes en Inicio, plegado: clases hechas, % de asistencia, altas y bajas, y cuántas listas se pasaron tarde. El día 1, lo mismo del mes. | Entrenamiento (resumen semanal) | M | B |
| 5 | ~~hecho~~ **Pendientes con el día pegado arriba** al bajar, como los días de Movimientos. | Contabilidapp (lista continua) | B | B |
| 6 | ~~hecho~~ **Ayuda de gestos:** una pantalla corta en Gestión con los gestos (deslizar la fila, mantener pulsado, deslizar entre pestañas, deslizar sobre la fecha, tirar hacia abajo). Útil sobre todo para una monitora nueva o una sustituta. | Entrenamiento (U8, anotada) | B | B |
| 7 | **Informe del mes por correo** el día 1 (PDF al administrador) y **recordatorio** a cada monitora con sus listas sin pasar (por ejemplo, el viernes). Necesita que el dueño autorice los activadores una vez. | Contabilidapp (correos automáticos y recordatorio del extracto) | M | M |
| 8 | **Texto para la memoria con IA:** un párrafo redactado a partir de las cifras del Informe, sin nombres de usuarios, para copiar en la memoria anual. Con Gemini gratuito, como Contabilidapp. | Contabilidapp (resumen del mes con IA) | M | M |
| 9 | **Pruebas automáticas de los cálculos** (% de asistencia, pendientes, faltas seguidas, días libres) con la simulación que ya existe. No se ve en pantalla, pero evita romper una cifra al tocar otra cosa. | Entrenamiento (fase 3 de su análisis) | M | M |
| 10 | **Abrir sin red y al instante:** guardar en el móvil la última copia de Inicio y de los pases del día, enseñarla al abrir mientras llega la nueva y pasar lista sin conexión desde el principio. **Antes hay que decidir** si se quieren datos de los usuarios (nombres, teléfonos) guardados en el móvil de cada monitora. | Entrenamiento (sin conexión) | A | A |

**Recomendación:** primero la 1, la 2 y la 3 (lo que más se nota y más se usa), después la 4, la 5 y la 6 (cortas). La 7 y la 8 necesitan una decisión o una autorización del dueño. La 9, cuando se toquen los cálculos. La 10 solo si de verdad hace falta abrir la app sin red.

## 4. Lo que no se propone, y por qué

- **Tema oscuro:** «solo tema claro» es una decisión tomada el 3-nov-2026 (sección 2 de `CLAUDE.md`).
- **Elegir el color de acento** (entrenamiento): es una app de trabajo compartida con las monitoras; un solo color mantiene el «un color, un significado».
- **Rachas, logros y anillos semanales** (entrenamiento): motivan en una app personal, pero en una app de trabajo distraen.
- **Notificaciones en el móvil:** necesitan un servidor de avisos que Apps Script no tiene; los correos de la mejora 7 cubren lo mismo.
- **Bloques que entran escalonados:** descartado en Contabilidapp porque se repite en cada cambio de pestaña.
