# Classroom pages about evolution (/aula/seleccion, /aula/laberinto)

Two pages for secondary-school students, in Spanish (with English versions at `/en/aula/seleccion` and `/en/aula/laberinto`, and Catalan ones under `/ca/aula/`), like the [classroom page](classroom-page.md) `/aula/ecosistema`, but about evolution instead of ecology. Their runs go **by generations**: random creatures move about, and at the end of each generation a rule picks which ones have children. The student picks an option or two, presses **Empezar** and watches a value per generation grow.

| Page | Question | Options | Selection | Teacher sheet |
|---|---|---|---|---|
| `/aula/seleccion` | *¿Quién sobrevive?* Natural selection: variation, inheritance and selection | Where the safe zone is (*Izquierda*, *Derecha*, *Esquinas*), its size (*Grande*, *Pequeña*) and the mutations (*Ninguna*, *Normales*, *Muchas*); during a run, a *Cambio climático* button | Inside Reproduction Area: those in the zone have children | [aula-seleccion-ficha-docente.md](aula-seleccion-ficha-docente.md), in English [aula-seleccion-teacher-sheet.md](aula-seleccion-teacher-sheet.md) |
| `/aula/laberinto` | *¿Puede la evolución resolver un laberinto?* Cumulative selection is not chance; local optima | The maze (*Fácil*, *Medio*, *Difícil*) | Goal Distance: the 10 % that got closest to the exit along the corridors | [aula-laberinto-ficha-docente.md](aula-laberinto-ficha-docente.md), in English [aula-laberinto-teacher-sheet.md](aula-laberinto-teacher-sheet.md) |

They fit the *Evolución* block of Biología y Geología in 4.º de ESO (LOMLOE).

## What the student sees

The layout and controls are those of `/aula/ecosistema`, so a student who has used one page knows the others. Links at the top lead from one experiment to the others.

| Part | What it does |
|---|---|
| **1. Prepara el experimento** | The options, as rows of buttons. Before a run the world is a **preview**: generation 1, paused, which follows the options as the student picks them. **Empezar** runs that same world; **Preparar otra prueba** ends a run and shows a new preview. Changing an option during a run shows a note. |
| **The world** | The creatures, coloured by their genes (the *genome* colour mode), so a variant that spreads paints the world one colour. The goal (safe zone or exit) is green, the start of the maze yellow, the walls dark grey. Below it, the legend and three boxes: the generation and the two values of the last generation. |
| **2. Observa** | The generation (*Generación 12 de 40*), the speed (*Lenta*, *Normal*, *Rápida*), a bar with the progress of the generation in the world, and the charts: one value per generation on a 0–100 % scale, on an axis that goes to the last generation from the start. |
| **Previous run** | When the student prepares another test, the run before stays on the charts as a dashed grey line, with its options written below. That is how the activities compare two options. |
| **Cambio climático** (seleccion only) | During a run, until the student presses it, a button moves the safe zone to the other side (from the corners, to the left) in the middle of the generation, without starting again: the creatures stay where they are with their genes. Once per run. The charts mark the generation of the change with a dashed orange line (grey for the previous run), and the messages say when half reached the new zone again, or that the population died out |
| **Messages** | Milestones: what chance gave in generation 1, the generation where half (or 9 in 10) reached the zone, the first creature out of the maze, and how the run ended. |
| **Ver a la mejor** (maze only) | When the run is paused or over, a button shows the **best creature**: the one that got closest to the exit, counted along the corridors as the selection counts it, and of those that got out the first to get out. Its path is drawn over the world, as a white line from a white dot (its birth cell) to a ring (where it is). A box below the world says how far it got and when, and runs **15 copies of its genome**, without mutations, from the yellow start area, in a small world of its own and at the slow speed, then says how many got out; **↺ Repetir** runs them again. The copies may not all do the same, because they start in other cells and some sensors (Random, Oscillator) vary: that tells genes from luck. Paused in the middle of a generation it is the best so far; between generations, and when the run is over, the best of the last generation. The box closes when the run goes on or the student prepares another test. The run of the page is not touched. |
| **Actividades** | Four to six activities with questions, each with a box to write the prediction and what happened. **Nothing is saved**: the page says so and asks to copy it to the notebook. |
| **Para el profesorado** | A folded section with the model, its settings, what to expect and its limits. |

A run stops after a fixed number of generations (40 in *seleccion*, 100 in *laberinto*), keeping the world as the last generation ended, or when no creature is left to have children. Every run has a new seed.

The speeds: *Lenta* draws every step with a pause, and stops 1.2 s at the end of each generation to see who made it; *Normal* draws every 2 steps and stops 0.4 s; *Rápida* draws every 25 steps without stops. On a laptop, *Normal* runs a generation of *seleccion* in about half a second, and *Rápida* the 100 generations of *laberinto* in under 10 seconds.

## The scenarios

Unlike `/aula/ecosistema`, these pages do not load a `.sim` file: their scenarios are built in [simulation/aula/evolutionScenarios.ts](../../simulation/aula/evolutionScenarios.ts) from the startup settings with [overrides](headless-runner.md), and the options change the map. The values were tuned with [experiments/evolution-tune.ts](../../experiments/evolution-tune.ts), which runs them in Node and prints the score of each generation:

```bash
npx tsx experiments/evolution-tune.ts exp=selection zone=corners size=small generations=60
npx tsx experiments/evolution-tune.ts exp=maze maze=hard seed=3 generations=150 quiet=1 \
  tuning='{"worldControllerData":{"stepsPerGen":200}}'
```

### ¿Quién sobrevive?

64 × 64 world, 300 creatures, 100 steps per generation, no metabolism. Random genomes of 4 genes (up to 6), 1 inner neuron, whole-gene mutations at 0.02 (*Normales*; *Ninguna* is 0, *Muchas* 0.15, with gene insertions and deletions at 0.01, 0 and 0.05). Sensors: positions, Age, Oscillator, Random and the border distances; actions: the four moves, RandomMove and MoveForward.

| Zone | Large | Small | What happens (seeds 1–3) |
|---|---|---|---|
| Left or right | a 12-column strip | 6 columns | About 20 % (large) or 12 % (small) by chance in generation 1; half in generation 3–4; over 90 % soon after |
| Corners | four 14 × 14 squares | 10 × 10 | Half in generation 6–20 (large), and it levels off at 50–70 %; the small ones stay at 35–55 % |

Even the small zones hold the whole population. A zone in the centre is not offered: with these sensors and genome sizes, it did not evolve in 150 generations.

The mutations and the climate change, tuned with [experiments/climate-tune.ts](../../experiments/climate-tune.ts), which moves the zone at the start of a given generation as the button does (left and large zone, change in generation 21, seeds 1–8):

| Mutations | Before the change | After the change |
|---|---|---|
| Ninguna | As fast as *Normales*: the variation of generation 1 is enough; over 95 % | Hardly any get to the new zone: it stays at 1–2 % or dies out |
| Normales | Over 95 % | Dies out in more than half of the runs; otherwise half get there again after 8–25 generations |
| Muchas | A little slower, and it stays at 80–90 % | Always recovers: half get there again after 5–10 generations, then 85–90 % |

```bash
npx tsx experiments/climate-tune.ts zone=left size=large mutation=high change=21 generations=60 seed=1
```

### ¿Puede la evolución resolver un laberinto?

40 × 40 world, 150 creatures born in the left strip (a spawn area, *Asexual Zone* strategy), the exit is the right strip, 300 steps per generation. Genomes of 10 genes (up to 16) and 3 inner neurons, since a maze needs a turn, which 4 genes cannot express (see `experiments/turning-notes.md`); single-hex-digit mutations at 0.05. Sensors: positions, Age, Oscillator, Random, the last move and the four touch sensors.

| Maze | Walls | What happens (seeds 1–6, 150 generations) |
|---|---|---|
| Fácil | one, gap at the bottom (30 %) | A few creatures out by chance in generation 1, half or more by generation 25 |
| Medio | two, gaps at the bottom and at the top (40 %) | The first out within 20 generations, a fifth to a half by generation 50 |
| Difícil | the same, with narrow gaps (25 %) | Stuck in front of the second wall in about half of the runs: the creatures that go down and right pass the first wall and cannot turn up. The page tells the student so after 40 generations without an exit |

With fewer steps the creatures that find the way have no time to finish it; with more creatures they jam against the first wall; narrower gaps or a third wall got stuck in every run.

## Code

| File | Role |
|---|---|
| [app/aula/seleccion/page.tsx](../../app/aula/seleccion/page.tsx), [app/aula/laberinto/page.tsx](../../app/aula/laberinto/page.tsx), and the same under [app/en/aula/](../../app/en/aula/) and [app/ca/aula/](../../app/ca/aula/) | The routes in Spanish, English and Catalan, and their titles |
| [components/aula/EvolutionApp.tsx](../../components/aula/EvolutionApp.tsx) | The page of an experiment by generations, from a config: texts, options, scenario, measure, chart series, counters, messages, activities and teachers' section. Keeps the previous run for the chart |
| [components/aula/SelectionApp.tsx](../../components/aula/SelectionApp.tsx), [components/aula/MazeApp.tsx](../../components/aula/MazeApp.tsx) | The config of each page in each language (`ES` and `EN`), with all its text |
| [components/aula/GenerationChart.tsx](../../components/aula/GenerationChart.tsx) | The charts: one line per value, 0–100 %, with the previous run dashed in grey, and optional markers at a generation (the climate change) |
| [components/aula/AulaUi.tsx](../../components/aula/AulaUi.tsx) | Shared with `/aula/ecosistema`: option buttons, panels, notes, the links between experiments and an activity with its writing box |
| [simulation/aula/GenerationsWorld.ts](../../simulation/aula/GenerationsWorld.ts) | The engine for these pages, without React: one `WorldController` and one `WorldCanvas`, preview (a new run paused before its first step), start, pause, speed, one score per generation (measured at the last step of the generation, while its creatures are still in the world), and the stop after the last generation or an extinction. With a `best` rule it records the paths (`getBest()`), and `startCopies()` starts a run whose first generation is copies of one genome (`WorldController.startGeneration`). `changeMap()` replaces the map during a run (`changeWorldObjects()`, a hot change as *Update simulation* does, whose `initializeWorld` it does not take as an extinction) |
| [components/aula/BestCreatureView.tsx](../../components/aula/BestCreatureView.tsx) | *Ver a la mejor*: the path drawn on a canvas over the world (`BestTrail`) and the world of the copies (`CopiesReplay`, a `GenerationsWorld` of one generation) |
| [simulation/aula/bestCreature.ts](../../simulation/aula/bestCreature.ts) | `TrailRecorder`: the cell of every creature after each step and the step its score last rose; picks the best of the generation in the world or of the last finished one |
| [simulation/aula/evolutionScenarios.ts](../../simulation/aula/evolutionScenarios.ts) | The scenarios and maps (`selectionOverrides`, `mazeOverrides`), the measures (`measureSelection`, `measureMaze`), the rule for the best creature of the maze (`MAZE_BEST`) and the conversion to a run (`evolutionSimulationData`). Shared by the pages, the tests and the tuning script |
| [__tests__/evolutionScenarios.test.ts](../../__tests__/evolutionScenarios.test.ts) | The overrides are valid settings, the zones are symmetric and reach the edge, every maze can be solved, with seed 1 the share in the zone and out of the maze grows, and the climate change moves the zone and keeps the creatures |
| [__tests__/bestCreature.test.ts](../../__tests__/bestCreature.test.ts) | The best creature of the maze is the one the measure ranks first, with its whole path from the start area, and its copies start there with its genome unchanged |

When a run finishes, the engine has already made the next generation, which never runs; and when it dies out, the engine has started a new run. In both cases `GenerationsWorld` reports the last finished generation and does not redraw the world, so that it shows how that generation ended.
