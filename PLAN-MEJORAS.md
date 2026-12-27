# Plan de mejoras de Asistencia

_19-dic-2026. Propuestas de funcionamiento: qué podría hacer la app que hoy no hace. Nada de la tabla está aplicado._

**Ya hecho el 19-dic-2026:** horario de un grupo desde una fecha, no pisar la lista de otra persona, copia de seguridad semanal, buscar a una persona desde Inicio, primeras pruebas automáticas y `CLAUDE.md` corto.

**Ya hecho el 26-dic-2026:** registro de cambios, borrado de datos personales, cierre de curso y preparar el siguiente, «Ya he hablado», alguien solo un día, plazas y lista de espera, y sustituciones con fechas.

**Esfuerzo:** pequeño = cambio suelto; medio = una conversación; grande = varias.

## Pendiente del dueño, desde el ordenador

- [ ] **Clave de Google en GitHub** (apuntado el 27-dic-2026). Sin ella, cada publicación sale en rojo y el servidor hay que subirlo a mano. No afecta a la app. En PowerShell, uno detrás de otro (la clave no se ve ni se pega en ningún sitio):
  1. `gh auth switch --user centromayoresorihuelafisio`
  2. `$OutputEncoding=[Text.ASCIIEncoding]::new(); @{tokens=@{default=(Get-Content -Raw "$HOME\.clasprc.json" | ConvertFrom-Json).tokens.default}} | ConvertTo-Json -Depth 5 -Compress | gh secret set CLASPRC_JSON --repo centromayoresorihuelafisio/Asistencia-CM`
  3. `gh auth switch --user fabio291090`
  4. Repetir la publicación (`gh workflow run pwa.yml`) y comprobar que acaba en verde.
- [ ] **Ver el rediseño 2 en el móvil**: la franja de arriba, gris clara (si sigue azul marino, desinstalar y volver a instalar), y la entrada con Google.

## 1. Resumen

| # | Propuesta | Idea sacada de | Impacto | Esfuerzo |
|---|---|---|---|---|
| 3 | WhatsApp junto a «Llamar» | Fisioterapia | Medio | Pequeño |
| 7 | Recados del grupo | Tareas, Alimentación | Medio | Pequeño |
| 8 | Evolución de la asistencia en la ficha | Entrenamiento | Medio | Medio |
| 9 | Filtros en Usuarios | Fisioterapia | Medio | Medio |
| 10 | Unir usuarios duplicados | Propia | Medio | Medio |
| 11 | Excursiones y eventos con su lista | Propia | Por decidir | Grande |
| 13 | Correos: recordatorio e informe del mes | Contabilidapp, Tareas | Medio | Medio |

## 2. Pasar lista y seguir a los usuarios

### 3. WhatsApp junto a «Llamar»
- En «Faltas», el pase y la ficha. Abre WhatsApp con un texto corto que puedes cambiar antes de enviar. Solo con móviles y nunca envía nada sola.

### 7. Recados del grupo
- Una nota fija del grupo que se ve al abrir el pase: «La llave está en recepción», «Traer esterillas el jueves». Con fecha opcional para que desaparezca sola. Útil sobre todo para una sustituta.

## 3. Personas y grupos

### 10. Unir duplicados
- **Ahora:** la app avisa de nombres parecidos, pero no permite juntarlos.
- **Propuesta:** eliges qué ID se queda, ves cuántas clases y grupos pasan de uno a otro y confirmas. El otro queda inactivo, sin borrar nada. Solo administración.

### 9. Filtros en Usuarios
- «Sin grupo», «Sin teléfono», «Inactivos» y por taller. Con la selección múltiple: filtrar «Sin grupo» e inscribir a varios de una vez.

## 4. Ver cómo va

### 8. Evolución en la ficha
- Columnas con su % de cada mes, comparación con la media del grupo y los días que faltó. Sirve para ver quién va a menos antes de que llegue a 3 faltas en el trimestre.

### 13. Correos automáticos
- Los viernes, a cada monitora, sus listas sin pasar (nada si está al día). El día 1, a administración, el PDF del mes. Cada uno con su interruptor.
- Necesita que aceptes un permiso nuevo de Google.

## 5. Grandes, para decidir

### 11. Excursiones y eventos
- Crear «Excursión a Murcia · 15 mar», apuntar a gente de varios grupos, pasar lista ese día y que cuente en la memoria. A los apuntados se les pondría solo «Evento» en su clase de ese día.

## 6. Orden recomendado

1. **3:** pequeña y se nota desde el primer día.
2. **7:** útil para las sustitutas.
3. **9 + 10:** limpiar la base de usuarios.
4. **8** y **13**.
5. **11**, si el centro la quiere en esta app.

## 7. Técnicas, sin prisa

- Aviso «Hay una versión nueva · Actualizar» (Tareas).
- Inicio al instante, guardando en el móvil solo grupos y horas, sin nombres ni teléfonos.
- Avisar en Inicio de las listas hechas con usuarios sin marcar.

## 8. Lo que no propongo

- **Notificaciones en el móvil:** Tareas las envía con Firebase; aquí rompería la regla de no tener dependencias.
- **Rachas, logros, temas y gestos a medida:** en una app de trabajo distraen, y conviene que todas vean lo mismo.
- **Modo oscuro:** sigue en pie tu decisión de solo tema claro.
