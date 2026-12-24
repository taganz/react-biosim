# ¿Cuántos caben? El crecimiento de las poblaciones: ficha para el docente

Página: `/aula/poblaciones` del simulador. Descripción técnica: [classroom-growth-page.md](classroom-growth-page.md). Versión en inglés de la página: `/en/aula/poblaciones`; de esta ficha: [aula-poblaciones-teacher-sheet.md](aula-poblaciones-teacher-sheet.md).

## Encaje curricular

- **Materia:** Biología y Geología, 1.º y 3.º de ESO (LOMLOE). Saberes básicos del bloque *Ecología y sostenibilidad*.
- **Contenidos:** crecimiento de las poblaciones (curva J o exponencial, curva S o logística); factores limitantes; capacidad de carga (K); factores abióticos (el agua); poblaciones que sobrepasan la capacidad de carga.
- **Competencias:** formular hipótesis y comprobarlas, leer e interpretar gráficas, tomar datos y hacer una tabla, distinguir un modelo de la realidad.
- **Duración:** una sesión de 50 minutos, en parejas, con un ordenador o una tableta por pareja. Con la velocidad *Rápida* cada prueba dura menos de un minuto.

## Cómo funciona el modelo

- Cada cuadrado verde es una **planta**. Absorbe el agua de su casilla y, cuando ha crecido, tiene descendencia en una casilla cercana. Las plantas viven 1.000 días.
- En el simulador los seres vivos están **hechos de agua**, y el agua total del mundo no cambia: la lluvia solo devuelve a las casillas el agua que se evapora o que sueltan los seres vivos al morir. Por eso la población deja de crecer cuando casi toda el agua está dentro de las plantas, **aunque queden casillas libres**. El factor limitante es el agua, no el espacio.
- La opción **Lluvia** cambia el agua total del mundo. Más agua, más plantas caben: K sube con la lluvia.
- Los **herbívoros** (azules) se mueven al azar y se comen las plantas que tienen al lado. Aquí no hay carnívoros.
- Una prueba dura 2.000 días con solo plantas y 3.000 con herbívoros. La línea gris de la gráfica es la prueba anterior.

Valores aproximados de K (solo plantas): lluvia poca, 3.000–3.500; normal, 5.000–5.700; mucha, 6.000–7.000. Cada prueba sale un poco distinta.

## Actividades y qué buscar

| Actividad | Qué hace el alumno | Qué debería observar | Concepto |
|---|---|---|---|
| 1. ¿Crece sin parar? | Solo plantas, lluvia Normal, Pocos | Al principio la población crece cada vez más deprisa (más plantas, más descendencia); después frena y se queda estable hacia el día 700 | **Curva J** y **curva S** |
| 2. La capacidad de carga | Marca K en la gráfica | K ≈ 5.000–5.700. Quedan casillas vacías: lo que se acaba es el agua | **Capacidad de carga**, **factor limitante** |
| 3. La lluvia, un factor limitante | Repite con lluvia Poca y Mucha y hace una tabla | K sube con la lluvia (≈ 3.200, 5.400, 6.900). Con más lluvia también crecen más deprisa al principio | **Factor abiótico** como factor limitante |
| 4. ¿Importa cuántas hay al empezar? | Lluvia Normal, Muchos | Llegan antes, se pasan un poco de K y bajan hacia el día 1.000 a una K parecida a la de la prueba con pocas | K depende del **ambiente**, no de la población inicial |
| 5. Cuando una población se pasa | Plantas y herbívoros, lluvia Normal, Pocos | Los herbívoros crecen mientras hay plantas, se las comen todas y después mueren de hambre. No se quedan en una K | **Rebasamiento** de la capacidad de carga y colapso |

En la actividad 5, con lluvia Poca y Pocos al empezar, los 4 herbívoros suelen morir antes de que haya plantas suficientes para ellos, y después las plantas crecen solas. También es un buen ejemplo: una población demasiado pequeña puede desaparecer aunque el ambiente acabe siendo bueno.

## Preguntas para la puesta en común

- ¿Por qué la población crece cada vez más deprisa al principio? ¿Por qué después frena?
- En el mundo quedan casillas vacías. ¿Por qué no se llenan?
- ¿Qué otros factores limitantes conoces en la naturaleza (luz, nutrientes, espacio, alimento, depredadores)?
- ¿Por qué los herbívoros no se quedan en una K, como las plantas? ¿Qué falta en este ecosistema que sí hay en `/aula/ecosistema`? (Los carnívoros.)
- El caso real de los renos de la isla de St. Matthew (Alaska): 29 renos llevados en 1944, unos 6.000 en 1963 y 42 en 1966, después de agotar los líquenes de la isla. ¿En qué se parece a la actividad 5?
- ¿En qué se diferencia el modelo de la realidad? (Por ejemplo: las plantas solo necesitan agua, no hay estaciones y los herbívoros no buscan comida.)

## Consejos

- Pide que escriban la predicción **antes** de pulsar *Empezar*. La página tiene un recuadro en cada actividad, pero **no guarda nada**: que lo copien en el cuaderno.
- Para marcar K, mejor con la prueba terminada o en pausa: haz clic en la gráfica a la altura donde la curva se queda plana. El número se puede corregir en la casilla de debajo.
- La línea gris sirve para comparar dos pruebas sin apuntar números, por ejemplo lluvia Normal y Mucha.
- Esta página usa el mismo escenario que `/aula/ecosistema` (`public/aula/escenario.sim`). Si lo cambias, comprueba también esta página.
