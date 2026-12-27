# Rediseño 1: aspecto parecido a Tareas

_Inicio: 26-dic-2026. Estado: todo decidido en prototipo e implementado en la app el mismo día. Falta verlo en el móvil._

Prototipos: `docs/prototipos/aspecto.html` (Inicio, Pasar lista y Grupo) y `docs/prototipos/pantallas.html` (las demás). «Actual» usa los estilos y las pantallas reales de la app, con usuarios inventados.

## 1. Punto de partida

Qué hace que Tareas se vea mejor:

- **Listas sin cajas**: fondo blanco y una raya fina entre filas. Aquí, cada fila es una tarjeta sobre gris.
- **El círculo para marcar, a la izquierda**, y se mueve al tocarlo. Aquí, a la derecha.
- **Un icono y un color por proyecto.** Aquí, todos los grupos se ven iguales.
- **Lo secundario, debajo del título y en pequeño.** Aquí, «Pendiente» va a la derecha y parte los nombres largos en cuatro líneas.
- **Títulos de sección con contador y raya.**

Se mantiene: solo tema claro, color tinta, letra del sistema, tamaños para usar con una mano (nombres de 17 px, toques de 48 px), y un bloque protagonista por pantalla. No se traen los temas de color, el modo oscuro ni las letras de 12 y 15 px de Tareas.

## 2. Decisiones del sistema

Cerradas el 26-dic-2026.

| Área | Decisión |
|---|---|
| Fondo y listas | Fondo blanco, sin tarjetas ni sombras. Raya de 1 px `#e9ebef` entre filas, que empieza donde empieza el texto |
| Marca al pasar lista | A la izquierda, círculo de 28 px con borde de 2 px. Asiste: borde verde y fondo al 12 %. Falta: rojo lleno, fila teñida al 6 % y «Falta» debajo del nombre. Rebote de 280 ms al tocar |
| Icono del taller | 24 px dentro de un círculo de 44 px, con el color al 13 % de fondo. La hora pasa debajo del nombre |
| Origen del icono | Automático por el nombre y cambiable en Gestión › Grupos y talleres. Dos columnas nuevas al final de la hoja Talleres |
| Bloque oscuro | Bajo, con aro: 14 × 16 px de relleno y radio de 16 px. Desde el 27-dic-2026, turquesa pastel `#d3eaec` con letra oscura (el tinta resultaba demasiado sobrio y el turquesa lleno `#0f7480`, demasiado fuerte); se descartaron azul vivo, violeta, ciruela, azul a violeta, turquesa a azul, azul claro y lavanda clara |
| Estado de la clase | «Hecha» o «Pendiente» debajo del nombre, con icono |
| Títulos de sección | 17 px, peso 700, contador al lado y raya debajo |
| Barra de abajo y pie | Blancos, con una raya de 1 px arriba |
| Botones | Radio de 14 px en lugar de pastilla |
| Iniciales | Suaves, como hasta ahora |

| Menús de Gestión y Ajustes | Todos los iconos en pizarra `#5B6B8C` sobre su color al 13 % |
| Campos para escribir | Fondo gris suave `#f3f4f7`, sin borde |
| Casillas del Historial | ✓ y ✕; los demás estados, con su letra |
| Cifras del Informe | Juntas en una rejilla, sin una tarjeta por cifra |
| Elegir el estado de una persona | Botones grandes, 2 por fila y 64 px de alto, con círculo relleno y su marca. Fondo al 8 %; el elegido, al 18 % con borde de 2 px |
| Cargando | Siluetas de círculo y dos líneas, sin cajas |
| Sin clases y sin conexión | Dibujo de línea, frase corta y, sin conexión, botón «Reintentar» lleno |

Descartes: marco alrededor de cada lista (añade cajas), marca verde llena (las faltas destacan menos), icono suelto y color lleno en las iniciales (compite con los iconos de los talleres), un color por menú, tinta en los menús, azul `#4A6FB5` (casi el de Pilates) y lavanda `#6B70B8` (cerca de Yoga) para los menús, estados en lista, letras en todas las casillas del Historial y cifras del Informe en tarjetas.

## 3. Colores de los talleres

| Taller | Color | Contraste sobre blanco |
|---|---|---|
| Yoga | `#7650C4` | 5,7 |
| Pilates | `#1A78B4` | 4,8 |
| Memoria | `#0E7C86` | 5,0 |
| Costura | `#B03A8C` | 5,5 |

El color es solo una pista: con daltonismo, Memoria y Costura (1,7) y Pilates y Memoria (2,4) casi no se distinguen. Siempre van el icono y el nombre. La pizarra de los menús tiene un contraste de 5,35 sobre blanco y 4,69 sobre su fondo; con daltonismo se parece a Memoria (1,6), pero no salen en la misma lista. Un taller que no se reconoce por el nombre va en gris `#4A5568` hasta que se elige. Descartado un marrón para Memoria: se confundía con el rojo de «Falta».

## 4. Hoja de ruta (hecha el 26-dic-2026)

1. **Sistema**: variables, fondo, listas, botones, campos e iconos de los talleres.
2. **Inicio, Pasar lista y Grupo.**
3. **Las demás pantallas**, cargando, sin clases y sin conexión.

Resuelto al implementar: el aro lleva el color del nivel también en el Historial, y los pendientes pierden la franja ámbar (queda el círculo ámbar con el número).

No visto en vivo: el móvil de verdad, las dos columnas nuevas de la hoja Talleres, la vibración, el movimiento reducido y las letras grandes del sistema.

## 5. Ideas para más adelante

Ninguna por ahora.
