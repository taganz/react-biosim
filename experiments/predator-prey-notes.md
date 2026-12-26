# Depredador–presa: plantas, herbívoros y carnívoros

> **Aviso (12 de diciembre de 2026):** los cerebros de este experimento no eran los descritos. `predator-prey-build.ts` codifica el peso +4 desbordando los 16 bits del gen, así que `Threat → FleeOrChase (+4)` se convirtió en `Threat → BirthMass (−4)`: ni herbívoros ni carnívoros huían ni perseguían, y nacían con masa ×0,25. El script ya está corregido y los `predator-prey*.json` se han vuelto a generar, así que ya no son las configuraciones de estos resultados. Además, el motor ha cambiado desde entonces (consumo basal como fracción de la masa, costes de búsqueda). Los resultados de abajo no se reproducen con el motor actual.

Experimento del 9 de diciembre de 2026. Scripts: [predator-prey-build.ts](predator-prey-build.ts) (genera `predator-prey.json` y `predator-prey-nocarn.json`) y [predator-prey-analyze.py](predator-prey-analyze.py).

## Diseño

- Ejecución continua, mundo de 60×60, 900 criaturas iniciales (12 : 3 : 1), sin mutaciones: solo ecología.
- **Planta**: `Random → Photosynthesis`, `Random → Reproduction`.
- **Herbívoro** (animal pequeño): `Threat → FleeOrChase (+4)` (huye de los carnívoros y persigue plantas), `Threat → Attack (−4)`, `Random → RandomMove`, `Oscillator → Reproduction`.
- **Carnívoro**: el mismo cerebro más un gen `BirthMass` de peso 2,2 (masa al nacer ×2,1, animal grande): come herbívoros y no tiene depredador.
- Animales sin fotosíntesis (`ASSIMILATION_EFFICIENCY`), `ATTACK_MIN_PREY_MASS_FACTOR` 0,5, `MOVE_COST_PER_MASS` 0,04, `MASS_BASAL_CONSUMPTION_PER_BRAIN_SIZE` 0,005, agua por defecto.
- Control: el mismo mundo sin carnívoros. 5 semillas por condición.

## Resultados (semillas 1–5)

Las ejecuciones se cortaron por el límite de 30 min (87–95 generaciones) al correr 10 a la vez.

| | Con carnívoros (mientras viven) | Sin carnívoros |
|---|---|---|
| Herbívoros | ≈ 680 (618–763) | ≈ 1.200 |
| Plantas | ≈ 2.420 (2.270–2.530) | ≈ 1.510 |
| Variación de los herbívoros (CV) | 0,36–0,46 | 0,05 |
| Carnívoros | ≈ 140, extinguidos en las gen. 17–38 | — |

1. **Cascada trófica** en 5 de 5 semillas: los carnívoros reducen los herbívoros a la mitad y las plantas aumentan un 60 %.
2. **Ciclos con desfase**: los cambios de los carnívoros siguen a los de los herbívoros con 1 generación de retraso (r ≈ 0,4 en las 5 semillas; a desfase 0, r entre −0,2 y −0,7).
3. **Inestabilidad**: los carnívoros se extinguen en todas las semillas, a menudo justo después de un pico (semilla 3: 245 → 308 → 36 → 0). Tras la extinción el sistema converge al del control. Es lo que observó Gause con *Paramecium* y *Didinium* en un medio homogéneo.

## Refugios espaciales (obstáculos)

El motor no tiene zonas en las que solo puedan entrar los herbívoros, así que probé la heterogeneidad espacial de Huffaker con obstáculos que bloquean a todos:

- `predator-prey-walls.json`: paredes que dividen el mundo en 3 × 3 habitaciones con puertas de 3 casillas.
- `predator-prey-cover.json`: bloques de 2 × 2 cada 6 casillas (11 % del mundo).

5 semillas, con `--set worldControllerData.restartWhen=noLargeAnimals --max-restarts 0` para parar cuando mueren los carnívoros.

Resultados anteriores a la versión 0.10.0: entonces los animales veían a través de los obstáculos. Desde la 0.10.0 los obstáculos tapan la visión, así que repetir estas pruebas dará otros números.

| Mapa | Generaciones que duran los carnívoros | Carnívoros | Herbívoros | Plantas | CV herbívoros |
|---|---|---|---|---|---|
| Sin obstáculos | 17, 26, 29, 35, 38 | ≈ 140 | ≈ 680 | ≈ 2.420 | 0,43 |
| Habitaciones | 2, 9, 10, 10, 11 | ≈ 70 | ≈ 910 | ≈ 1.870 | 0,12 |
| Bloques | 1, 2, 10, 17, 18 | ≈ 40 | ≈ 980 | ≈ 1.470 | 0,07 |

(Medias mientras viven los carnívoros, desde la generación 4.)

**Los obstáculos aceleran la extinción.** Protegen a los herbívoros, pero tanto que los carnívoros cazan poco: son menos, los herbívoros apenas bajan y oscilan menos. Los carnívoros mueren por escasez (pocos individuos, deriva demográfica), no por sobreexplotación como sin obstáculos. La causa probable es que `FleeOrChase` va en línea recta hacia la presa y se atasca contra los obstáculos, y esto penaliza más al que persigue que al que huye, que solo necesita alejarse.

Un refugio estabilizador necesitaría proteger solo a una parte de las presas sin entorpecer la caza fuera de él: por ejemplo, un tipo de zona donde `Attack` no funcione (cambio en el motor).

## Descartado

- Herbívoros con `Random → MoveToPrey` que no huyen: se comen todas las plantas en dos generaciones y se extinguen (sobreexplotación).
- Poca agua (1–4 por casilla): las plantas no cubren su coste basal y todo muere en la generación 1.
- Mundo de 100×100 con el agua por defecto y `ATTACK_MIN_PREY_MASS_FACTOR` 1: las plantas llenan el mundo, crecen hasta pesar más que un herbívoro y los animales mueren.

## Ideas para seguir

- Estabilizar la coexistencia: una zona-refugio donde no se pueda atacar (cambio en el motor), un mundo mayor (más parches asíncronos, como Huffaker) o carnívoros menos eficientes (`prey` < 1).
- Activar las mutaciones para ver coevolución (por ejemplo, de la masa al nacer o de la huida).
