# Classroom pages about evolution (/aula/seleccion, /aula/laberinto)

Two pages for secondary-school students, in Spanish, like the [classroom page](classroom-page.md) `/aula`, but about evolution instead of ecology. Their runs go **by generations**: random creatures move about, and at the end of each generation a rule picks which ones have children. The student picks an option or two, presses **Empezar** and watches a value per generation grow.

| Page | Question | Options | Selection | Teacher sheet |
|---|---|---|---|---|
| `/aula/seleccion` | *¿Quién sobrevive?* Natural selection: variation, inheritance and selection | Where the safe zone is (*Izquierda*, *Derecha*, *Esquinas*) and its size (*Grande*, *Pequeña*) | Inside Reproduction Area: those in the zone have children | [aula-seleccion-ficha-docente.md](aula-seleccion-ficha-docente.md) |
| `/aula/laberinto` | *¿Puede la evolución resolver un laberinto?* Cumulative selection is not chance; local optima | The maze (*Fácil*, *Medio*, *Difícil*) | Goal Distance: the 10 % that got closest to the exit along the corridors | [aula-laberinto-ficha-docente.md](aula-laberinto-ficha-docente.md) |

They fit the *Evolución* block of Biología y Geología in 4.º de ESO (LOMLOE).

## What the student sees

The layout and controls are those of `/aula`, so a student who has used one page knows the others. Links at the top lead from one experiment to the others.

| Part | What it does |
|---|---|
| **1. Prepara el experimento** | The options, as rows of buttons. They apply on **Empezar** / **Empezar de nuevo**; changing one during a run shows a note. |
| **The world** | The creatures, coloured by their genes (the *genome* colour mode), so a variant that spreads paints the world one colour. The goal (safe zone or exit) is green, the start of the maze yellow, the walls dark grey. Below it, the legend and three boxes: the generation and the two values of the last generation. |
| **2. Observa** | The generation (*Generación 12 de 40*), the speed (*Lenta*, *Normal*, *Rápida*), a bar with the progress of the generation in the world, and the charts: one value per generation on a 0–100 % scale, on an axis that goes to the last generation from the start. |
| **Previous run** | When the student starts again, the run before stays on the charts as a dashed grey line, with its options written below. That is how the activities compare two options. |
| **Messages** | Milestones: what chance gave in generation 1, the generation where half (or 9 in 10) reached the zone, the first creature out of the maze, and how the run ended. |
| **Actividades** | Four activities with questions, each with a box to write the prediction and what happened. **Nothing is saved**: the page says so and asks to copy it to the notebook. |
| **Para el profesorado** | A folded section with the model, its settings, what to expect and its limits. |

A run stops after a fixed number of generations (40 in *seleccion*, 100 in *laberinto*), keeping the world as the last generation ended, or when no creature is left to have children. Every run has a new seed.

The speeds: *Lenta* draws every step with a pause, and stops 1.2 s at the end of each generation to see who made it; *Normal* draws every 2 steps and stops 0.4 s; *Rápida* draws every 25 steps without stops. On a laptop, *Normal* runs a generation of *seleccion* in about half a second, and *Rápida* the 100 generations of *laberinto* in under 10 seconds.

## The scenarios

Unlike `/aula`, these pages do not load a `.sim` file: their scenarios are built in [simulation/aula/evolutionScenarios.ts](../../simulation/aula/evolutionScenarios.ts) from the startup settings with [overrides](headless-runner.md), and the options change the map. The values were tuned with [experiments/evolution-tune.ts](../../experiments/evolution-tune.ts), which runs them in Node and prints the score of each generation:

```bash
npx tsx experiments/evolution-tune.ts exp=selection zone=corners size=small generations=60
npx tsx experiments/evolution-tune.ts exp=maze maze=hard seed=3 generations=150 quiet=1 \
  tuning='{"worldControllerData":{"stepsPerGen":200}}'
```

### ¿Quién sobrevive?

64 × 64 world, 300 creatures, 100 steps per generation, no metabolism. Random genomes of 4 genes (up to 6), 1 inner neuron, whole-gene mutations at 0.02. Sensors: positions, Age, Oscillator, Random and the border distances; actions: the four moves, RandomMove and MoveForward.

| Zone | Large | Small | What happens (seeds 1–3) |
|---|---|---|---|
| Left or right | a 12-column strip | 6 columns | About 20 % (large) or 12 % (small) by chance in generation 1; half in generation 3–4; over 90 % soon after |
| Corners | four 14 × 14 squares | 10 × 10 | Half in generation 6–20 (large), and it levels off at 50–70 %; the small ones stay at 35–55 % |

Even the small zones hold the whole population. A zone in the centre is not offered: with these sensors and genome sizes, it did not evolve in 150 generations.

### ¿Puede la evolución resolver un laberinto?

40 × 40 world, 150 creatures born in the left strip (a spawn area, *Asexual Zone* strategy), the exit is the right strip, 300 steps per generation. Genomes of 10 genes (up to 16) and 3 inner neurons, since a maze needs a turn, which 4 genes cannot express (see `experiments/turning-notes.md`); single-hex-digit mutations at 0.05. Sensors: positions, Age, Oscillator, Random, the last move and the four touch sensors.

| Maze | Walls | What happens (seeds 1–6, 150 generations) |
|---|---|---|
| Fácil | one, gap at the bottom (30 %) | A few creatures out by chance in generation 1, half or more by generation 25 |
| Medio | two, gaps at the bottom and at the top (40 %) | The first out within 20 generations, a fifth to a half by generation 50 |
| Difícil | the same, with narrow gaps (25 %) | Stuck in front of the second wall in about half of the runs: the creatures that go down and right pass the first wall and cannot turn up. The page tells the student so after 40 generations without an exit |

With fewer steps the creatures that find the way have no time to finish it; with more creatures they jam against the first wall; narrower gaps or a third wall got stuck in every run.

Rectangles that reach the right or bottom edge are made a little wider than the map, because of a [known issue](../known-issues.md): otherwise they miss the last column.

## Code

| File | Role |
|---|---|
| [app/aula/seleccion/page.tsx](../../app/aula/seleccion/page.tsx), [app/aula/laberinto/page.tsx](../../app/aula/laberinto/page.tsx) | The routes and their titles |
| [components/aula/EvolutionApp.tsx](../../components/aula/EvolutionApp.tsx) | The page of an experiment by generations, from a config: texts, options, scenario, measure, chart series, counters, messages, activities and teachers' section. Keeps the previous run for the chart |
| [components/aula/SelectionApp.tsx](../../components/aula/SelectionApp.tsx), [components/aula/MazeApp.tsx](../../components/aula/MazeApp.tsx) | The config of each page, with all its Spanish text |
| [components/aula/GenerationChart.tsx](../../components/aula/GenerationChart.tsx) | The charts: one line per value, 0–100 %, with the previous run dashed in grey |
| [components/aula/AulaUi.tsx](../../components/aula/AulaUi.tsx) | Shared with `/aula`: option buttons, panels, notes, the links between experiments and an activity with its writing box |
| [simulation/aula/GenerationsWorld.ts](../../simulation/aula/GenerationsWorld.ts) | The engine for these pages, without React: one `WorldController` and one `WorldCanvas`, start, pause, speed, one score per generation (measured at the last step of the generation, while its creatures are still in the world), and the stop after the last generation or an extinction |
| [simulation/aula/evolutionScenarios.ts](../../simulation/aula/evolutionScenarios.ts) | The scenarios and maps (`selectionOverrides`, `mazeOverrides`), the measures (`measureSelection`, `measureMaze`) and the conversion to a run (`evolutionSimulationData`). Shared by the pages, the tests and the tuning script |
| [__tests__/evolutionScenarios.test.ts](../../__tests__/evolutionScenarios.test.ts) | The overrides are valid settings, the zones are symmetric and reach the edge, every maze can be solved, and with seed 1 the share in the zone and out of the maze grows |

When a run finishes, the engine has already made the next generation, which never runs; `GenerationsWorld` reports the last finished generation and does not redraw the world, so that it shows how that generation ended.
