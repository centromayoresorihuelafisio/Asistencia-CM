# Plan de mejoras de Asistencia

_19-dic-2026. Propuestas de funcionamiento: qué podría hacer la app que hoy no hace. Nada de la lista está aplicado._

**Ya hecho el 19-dic-2026:** horario de un grupo desde una fecha, no pisar la lista de otra persona, copia de seguridad semanal, primeras pruebas automáticas y `CLAUDE.md` corto.

**Esfuerzo:** pequeño = cambio suelto; medio = una conversación; grande = varias.

## 1. Resumen

| # | Propuesta | Idea sacada de | Impacto | Esfuerzo |
|---|---|---|---|---|
| 1 | Seguimiento de quien falta: «Ya he hablado» | Tareas, Fisioterapia | Alto | Medio |
| 2 | Asistente de un día (prueba o visita) | Propia | Alto | Pequeño |
| 3 | WhatsApp junto a «Llamar» | Fisioterapia | Medio | Pequeño |
| 4 | Buscar a una persona desde Inicio | Tareas | Medio | Pequeño |
| 5 | Plazas por grupo y lista de espera | Propia | Alto | Grande |
| 6 | Sustituciones con fecha de inicio y fin | Pendiente de la Fase 3 | Medio | Medio |
| 7 | Recados del grupo | Tareas, Alimentación | Medio | Pequeño |
| 8 | Evolución de la asistencia en la ficha | Entrenamiento | Medio | Medio |
| 9 | Filtros en Usuarios | Fisioterapia | Medio | Medio |
| 10 | Unir usuarios duplicados | Propia | Medio | Medio |
| 11 | Excursiones y eventos con su lista | Propia | Por decidir | Grande |
| 12 | Renovar grupos para otro curso | Pendiente de la Fase 3 | Alto (junio) | Grande |
| 13 | Correos: recordatorio e informe del mes | Contabilidapp, Tareas | Medio | Medio |

## 2. Pasar lista y seguir a los usuarios

### 1. Seguimiento de quien falta
- **Ahora:** «A vigilar» dice quién lleva 3 faltas o más, pero sigue ahí aunque ya hayas llamado, y nadie sabe qué dijo.
- **Propuesta:** botón **«Ya he hablado»** con motivo rápido (Enfermedad, Viaje, Vuelve el…, Se da de baja) y nota corta. La persona sale de «A vigilar» hasta la fecha que elijas o hasta que vuelva a faltar. En su ficha queda «12 dic · Lucía: vuelve en enero».
- «Se da de baja» abre la baja con el motivo puesto.
- **Ojo:** la nota puede tocar la salud; mejor motivos generales que detalles médicos.

### 2. Asistente de un día
- **Ahora:** si alguien viene a probar o de visita, hay que inscribirlo y acordarse de darle de baja.
- **Propuesta:** en el «⋮» del pase, **«Añadir a alguien solo hoy»**. Se busca o se crea, y queda apuntado solo ese día. Después, «¿Se queda en el grupo?» lo inscribe con un toque.
- En el Informe no cuenta como alta ni como baja, pero sí como persona atendida.

### 3. WhatsApp junto a «Llamar»
- En «A vigilar», el pase y la ficha. Abre WhatsApp con un texto corto que puedes cambiar antes de enviar. Solo con móviles y nunca envía nada sola.

### 7. Recados del grupo
- Una nota fija del grupo que se ve al abrir el pase: «La llave está en recepción», «Traer esterillas el jueves». Con fecha opcional para que desaparezca sola. Útil sobre todo para una sustituta.

## 3. Personas y grupos

### 4. Buscar a una persona desde Inicio
- Una lupa en Inicio: escribes un nombre y ves sus grupos, días, teléfono y cuándo vino por última vez. Hoy hay que entrar en Gestión › Usuarios y abrir la ficha.
- Cada monitora, con los mismos permisos que ahora.

### 5. Plazas y lista de espera
- Plazas máximas por grupo («18 de 20»), aviso al inscribir en uno lleno y lista de espera por orden. Al dar una baja: «Hay una plaza libre. ¿Inscribir a Ana Pérez, la primera?».
- El Informe diría cuánta gente espera en cada taller, un dato útil para pedir más grupos.

### 6. Sustituciones con fechas
- **Ahora:** hay que marcar a la sustituta en el grupo y acordarse de quitarla.
- **Propuesta:** «Lucía sustituye a Carmen en Yoga suelo del 7 al 18 de enero». Ve el grupo solo esos días y después deja de verlo sola.

### 10. Unir duplicados
- **Ahora:** la app avisa de nombres parecidos, pero no permite juntarlos.
- **Propuesta:** eliges qué ID se queda, ves cuántas clases y grupos pasan de uno a otro y confirmas. El otro queda inactivo, sin borrar nada. Solo administración.

### 9. Filtros en Usuarios
- «Sin grupo», «Sin teléfono», «Inactivos» y por taller. Con la selección múltiple: filtrar «Sin grupo» e inscribir a varios de una vez.

## 4. Ver cómo va

### 8. Evolución en la ficha
- Columnas con su % de cada mes, comparación con la media del grupo y los días que faltó. Sirve para ver quién va a menos antes de que llegue a 3 faltas seguidas.

### 13. Correos automáticos
- Los viernes, a cada monitora, sus listas sin pasar (nada si está al día). El día 1, a administración, el PDF del mes. Cada uno con su interruptor.
- Necesita que aceptes un permiso nuevo de Google.

## 5. Grandes, para decidir

### 11. Excursiones y eventos
- Crear «Excursión a Murcia · 15 mar», apuntar a gente de varios grupos, pasar lista ese día y que cuente en la memoria. A los apuntados se les pondría solo «Evento» en su clase de ese día.

### 12. Renovar para otro curso
- Asistente: eliges los grupos que siguen, revisas días, hora y monitora, y desmarcas a quien no continúa. Resumen antes de escribir. Los grupos antiguos conservan su historial.
- Hace falta en junio o septiembre, no antes: para un cambio de horario en enero ya basta con el horario desde una fecha.

## 6. Orden recomendado

1. **2 + 3 + 4:** pequeñas y se notan desde el primer día.
2. **1:** completa «A vigilar».
3. **7 + 6:** para cuando haya sustituciones.
4. **9 + 10:** limpiar la base de usuarios.
5. **8** y **13**.
6. **5** y **11**, si el centro las quiere en esta app. **12**, hacia mayo.

## 7. Técnicas, sin prisa

- Aviso «Hay una versión nueva · Actualizar» (Tareas).
- Inicio al instante, guardando en el móvil solo grupos y horas, sin nombres ni teléfonos.
- Avisar en Inicio de las listas hechas con usuarios sin marcar.

## 8. Lo que no propongo

- **Notificaciones en el móvil:** Tareas las envía con Firebase; aquí rompería la regla de no tener dependencias.
- **Rachas, logros, temas y gestos a medida:** en una app de trabajo distraen, y conviene que todas vean lo mismo.
- **Modo oscuro:** sigue en pie tu decisión de solo tema claro.
