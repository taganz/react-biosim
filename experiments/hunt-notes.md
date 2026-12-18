# Caza: una manada de cazadores que aprende a cazar presas que no evolucionan

Experimento del 18 de diciembre de 2026. Script: [hunt-build.ts](hunt-build.ts), que genera [hunt.json](hunt.json).

```bash
npx tsx experiments/hunt-build.ts            # FLEE, RADIUS y PREY_RADIUS se pueden cambiar con variables de entorno
npm run sim -- experiments/hunt.json --generations 1000 --seed 2
```

`results/hunt/final.sim` se abre en la app (Files → Load .sim file) para ver cazar a la manada.

## Diseño

1. Ejecución generacional, sin metabolismo: un ataque mata a la presa al primer mordisco, así que las muertes de un cazador (`animalKillCount`) son las presas que ha cogido. Mundo de 60 × 60, 300 pasos por generación.
2. 60 criaturas por generación:
   1. **Herbívoro**: especie fija (83,3 % = 50 copias cada generación), sin mutación y nunca progenitora. Nace en manada en el centro (zona de aparición 2). Huye del cazador más cercano con los sensores de depredador (`PredatorNorth → MoveSouth`, etc., peso `FLEE` = 1, se mueve unos 2 pasos de cada 3) y si no, deambula. Solo ve a los cazadores a 6 casillas (gen DetectRadius). Su gen `Random → Attack (−4)` solo sirve para que sea un animal (pequeño), la presa de los animales grandes.
   2. **Cazador**: los 10 que crea la estrategia Lab Species, nacidos en el borde izquierdo (zona 1). La generación 1 es una semilla mínima: BirthMass 3,2 (masa ×3,0, animal grande), `Random → Attack`, `Random → RandomMove` y radio de detección 40, con el que ve la manada desde el borde. Attack está bloqueado (las mutaciones no pueden quitar su último gen). Cómo encontrar y perseguir a las presas lo tiene que descubrir la evolución.
3. Selección **Prey Caught** (`PreyCaughtSelection`, nueva): los 3 cazadores (30 %) que más presas han cogido son los padres de los 10 siguientes. Si empatan (por ejemplo, nadie ha cazado nada), gana el que acaba más cerca de una presa. La aptitud de cada generación es el total de presas cogidas por la manada, sobre 50.
4. Mutación alta para una población tan pequeña: probabilidad de mutación 0,3, inserción/borrado 0,2 (30 % borrados), deriva de pesos 0,2.

## Resultados

Presas cogidas por generación (media de 50 generaciones), 600 generaciones, 4 semillas:

| Semilla | Gen. 1–50 | 251–300 | 551–600 |
|---|---|---|---|
| 1 | 5,5 | 12,4 | 20,2 |
| 2 | 3,7 | 14,0 | 41,6 |
| 3 | 3,0 | 11,6 | 42,7 |
| 4 | 0,0 | 9,8 | 8,9 |

Con 1000 generaciones (semilla 2), media de 100 generaciones: 5,5 → 10,8 → 13,9 → 27,0 → **42,6** (gen. 401–500) y luego oscila entre 29 y 42: no hay élite, así que una generación con malos mutantes puede perder lo aprendido.

El cerebro de la semilla 2 al final usa `PreyEast → MoveEast`, `PreyNorth`/`PreySouth` hacia neuronas que mueven al norte y al sur, y ataca con `HorizontalBorderDistance` y `Oscillator`: va hacia la manada y la persigue.

## Lo que no funcionó (y por qué está así el diseño)

1. **Herbívoros que huyen con peso 4**: se mueven a cada paso, tan rápido como el cazador, y no se les alcanza nunca: 0 presas tras las primeras generaciones.
2. **Cazadores con BirthMass 2,4 (×2,3)**: con la variación de masa al nacer, algunos herbívoros pesan más de la mitad que el cazador y no se pueden comer (`ATTACK_MIN_PREY_MASS_FACTOR` = 2).
3. **Radio de detección 10 para todos**: desde el borde los cazadores no ven la manada (a unas 25 casillas) y la mayoría de semillas se quedaban cientos de generaciones en 0 capturas.
4. **Sin desempate por distancia**: con 0 capturas la selección es al azar y la manada deriva sin aprender.
5. **Mutación por defecto (0,05 y 0,015)**: con 10 hijos por generación casi no aparecen genes nuevos; la semilla 2 seguía con el genoma inicial tras 600 generaciones.

## Ideas para seguir

1. Presas más listas (`FLEE` más alto, `PREY_RADIUS` mayor) para ver si los cazadores aprenden a rodearlas o a cooperar.
2. Guardar al mejor cazador sin mutar (élite) para que no se pierda lo aprendido.
3. Activar `MoveToPrey` o `FleeOrChase`, que permiten perseguir con un solo gen, para comparar la velocidad de aprendizaje.
