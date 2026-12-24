# Classroom page about genetic drift (/aula/deriva)

*¿Azar o selección? La deriva genética*: a page for secondary-school students, in Spanish, with an English version at `/en/aula/deriva` and a Catalan one at `/ca/aula/deriva`. It is built like the [classroom pages about evolution](classroom-evolution-pages.md) (same layout, controls and engine, by generations), so a student who has used `/aula/seleccion` knows how to use it. It fits the *Evolución* block of Biología y Geología in 4.º de ESO (LOMLOE). Teacher sheets: [aula-deriva-ficha-docente.md](aula-deriva-ficha-docente.md), in English [aula-deriva-teacher-sheet.md](aula-deriva-teacher-sheet.md).

## What the student sees

The population starts with **four kinds of creature**, a quarter each, coloured red, blue, yellow and purple. They never mutate, so every child has its parent's colour. Two options:

| Option | Values | What it does |
|---|---|---|
| *Tamaño de la población* | *Pequeña (20)*, *Mediana (100)*, *Grande (1000)* | The creatures in every generation |
| *Quién tiene hijos* | *La mitad, por sorteo*; *Las de la zona segura* | At the end of each generation: half of them drawn at random (selection method [Random](../reference/population-and-selection.md#selection-methods)), or those in a green strip on the left (*Inside Reproduction Area*). Either way each one that has children has two |

The chart has the four colours in one panel (the share of the population of each, 0–100 %), with the previous run in grey. The boxes under the world give the generation, the colours left (*3 de 4*) and the share of the most common one. The messages say when a colour disappears and when only one is left: by chance (*No eran mejores: les ha tocado por azar*) or, with the safe zone, because they go to it. A run lasts 40 generations.

## The scenario

Built in [simulation/aula/driftScenario.ts](../../simulation/aula/driftScenario.ts) from the startup settings with overrides, as the other pages about evolution: a 40 × 40 world, 40 steps per generation, no metabolism, the *Lab Species* strategy with four species in `POPULATION_DEFAULT_SPECIES` (`mutates: false`, a quarter each). Each one has one gene, from the Random sensor to one action: MoveWest (red), MoveEast (blue), MoveNorth (yellow) and RandomMove (purple). The lineage of a creature is read from that gene, and the page colours the creatures by it (`colorOf`, which replaces the colour of the genes on the canvas).

What it gives, from [experiments/drift-tune.ts](../../experiments/drift-tune.ts) (8–10 seeds each):

| Population | Drawn at random | Safe zone |
|---|---|---|
| 20 | One colour left between generations 9 and 27 in 8 runs out of 10, a different one each time | Only red after 2–5 generations |
| 100 | Usually 2–3 colours left after 40 generations, one of them above 50 % | Red takes over |
| 1000 | All four still there, each between about 5 and 40 % | Red 80–90 % after 10 generations, nearly 100 % after 20 |

```bash
npx tsx experiments/drift-tune.ts population=small selection=random generations=40 seeds=1-10 quiet=1
```

## Code

| File | Role |
|---|---|
| [app/aula/deriva/page.tsx](../../app/aula/deriva/page.tsx), [app/en/aula/deriva/page.tsx](../../app/en/aula/deriva/page.tsx), [app/ca/aula/deriva/page.tsx](../../app/ca/aula/deriva/page.tsx) | The routes |
| [components/aula/DriftApp.tsx](../../components/aula/DriftApp.tsx) | The config of the page for [EvolutionApp](../../components/aula/EvolutionApp.tsx), in Spanish and English |
| [simulation/aula/driftScenario.ts](../../simulation/aula/driftScenario.ts) | The scenario, the lineages, their colour and the measure |
| [simulation/generations/selection/RandomSelection.ts](../../simulation/generations/selection/RandomSelection.ts) | The Random selection method |
| [components/aula/GenerationChart.tsx](../../components/aula/GenerationChart.tsx) | `together`: every line in one chart |
| [__tests__/driftScenario.test.ts](../../__tests__/driftScenario.test.ts) | Random keeps half; generation 1 has a quarter of each colour; with seed 1 a small population ends with one colour, and with the safe zone red wins |
