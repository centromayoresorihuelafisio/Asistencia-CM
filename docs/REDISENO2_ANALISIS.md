# Rediseño 2: una app más tranquila

_Inicio: 27-dic-2026. Estado: todo decidido en prototipo; aplicado en toda la app (fases 1 a 6). Falta verlo en el móvil._

Prototipo: `docs/prototipos/rediseno2.html` (Inicio, Historial y Pasar lista). «Actual» sale del código real de la app con datos inventados.

## 1. Punto de partida

- **Se contradice**: `htmlProtagonistaDia` solo mira las clases del día y dice «Sin listas que pasar» aunque haya pendientes de otros días.
- **Se repite**: «No hay clases este día» sale en el bloque de arriba y en «Clases de hoy»; el 18, en el círculo, en el texto y en el globo.
- **«Pendiente» significa dos cosas**: una clase de hoy sin pasar y una lista de otro día. El contador solo cuenta las segundas.
- **«Faltas»**: el número es cuántos casos hay (una persona en un grupo) con N faltas o más este trimestre, seguidas o no, sin contar justificadas ni a quien ya se ha llamado. N es `faltasAviso`. Quien llega en dos grupos sale dos veces: el título propuesto cuenta personas distintas.
- **Franja azul marino**: era el `theme_color` `#1f2a44`, que pasó a blanco en 47cee5f (27-dic-2026). Lo más probable es que la app instalada aún no se haya actualizado. Comprobar en el móvil.
- **Iconos**: mezcla de rellenos y de línea, con grosores distintos.

## 2. Decisiones (27-dic-2026)

| Área | Decisión |
|---|---|
| Color de marca | Turquesa `#0e6670`; suave `#d9ebed` con letra `#0b3f46`. Desde el 27-dic-2026 es el de fábrica: el dueño pidió que cada persona pueda elegir otro (`ClienteColor.html`) |
| Fondo | «Hoja»: cabecera `#eeefef`, hoja blanca con esquinas de 28 px, tarjetas `#f5f5f5` con radio de 24 px, sin sombra ni rayas; barra de abajo sin color |
| Avisos | Ámbar `#fbe6bd` / `#754700`; rojo `#fadedb` / `#a3211b`; falta `#b3261e` |
| Letra del título | Figtree 600 (11 KB, dentro de la app), 23 px y cabecera de 60 px |
| Iconos | Lucide, línea de 1,75. La pestaña activa se tiñe por dentro (Lucide no tiene rellenos); Historial, `calendar-check` |
| Talleres | Cada uno con su color de ahora (`COLORES_TALLER`), en círculo de 40 px con el mismo color al 13 %. También en la siguiente lista (círculo blanco), en el selector de Historial (36 px) y en la cabecera de Pasar lista |
| «Asistido» | Color de marca |
| Pestaña Inicio | Punto ámbar, solo desde las demás pestañas |
| Inicio | Fecha y lupa en una fila; tarjeta principal; clases; Avisos; Mis grupos |

Contraste de los textos: de 5,4 a 9,4 con el turquesa. Botones de 48 px de alto o más. Cabe a 360 px.

**Descartado**

- Todos los talleres de un color: cada monitora reconoce sus grupos por el color.
- Bricolage: ocupa demasiado y no convence. Fuera también Newsreader y Nunito: se busca algo moderno y sencillo.
- Fondo «Tenue»: teñía de turquesa el fondo y la barra de abajo.

## 3. Choca con decisiones anteriores

Si se aprueba, hay que cambiar en `CLAUDE.md`: color tinta, fondo blanco sin tarjetas y «ni fuentes» (la letra iría dentro de la app, sin descargas). El selector de color de los talleres se queda como está. El color de «Asistido» sale hoy de la hoja Estados.

## 4. Fases propuestas

1. Sistema: colores, fondo, tarjetas, botones, letra, iconos y barra de abajo.
2. Inicio.
3. Pasar lista.
4. Historial e Informe.
5. Gestión, Ajustes, paneles, entrada, cargando y sin conexión.
6. Guía rápida, `MAPA.md`, `CLAUDE.md` y prueba en el móvil.
