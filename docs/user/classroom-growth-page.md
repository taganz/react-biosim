# Classroom page about population growth (/aula/poblaciones)

`/aula/poblaciones`, *¿Cuántos caben? El crecimiento de las poblaciones*, is a page for secondary-school students, in Spanish, with an English version at `/en/aula/poblaciones` and a Catalan one at `/ca/aula/poblaciones`. A few plants grow into a population: first faster and faster (a J curve), then more slowly until the population levels off (an S curve) at the **carrying capacity K**, which the student marks on the chart. The rain sets K. With herbivores and no predators, the herbivores overshoot what the plants can feed, eat every plant and die out.

It fits the *Ecología y sostenibilidad* block of Biología y Geología in 1.º and 3.º de ESO (LOMLOE): population growth, limiting factors, carrying capacity. It is the continuous companion of the [classroom page](classroom-page.md) `/aula/ecosistema`: same layout, same world, no carnivores. Teacher sheets: [aula-poblaciones-ficha-docente.md](aula-poblaciones-ficha-docente.md), in English [aula-poblaciones-teacher-sheet.md](aula-poblaciones-teacher-sheet.md).

## What the student sees

| Part | What it does |
|---|---|
| **1. Prepara la prueba** | Three settings: *Quién vive* (Solo plantas, Plantas y herbívoros), *Lluvia* (Poca, Normal, Mucha) and *Cuántos al empezar* (Pocos: 20 plants and 4 herbivores; Muchos: 1,500 plants and 150 herbivores). Before a run the world is a **preview** that follows the settings; **Empezar** runs it, **Pausa** / **Seguir** pause it, **Preparar otra prueba** ends it. |
| **The world** | Plants green, herbivores blue, the rock in the middle dark grey. Below it, how many plants and herbivores are alive, and the day. |
| **2. Observa** | The day (*Día 640 de 2.000*), the speed, and a chart per kind on a fixed time axis: 2,000 days with only plants, 3,000 with herbivores, which take long to starve. The previous run stays in grey, dashed, on the same scale, with its settings written under the chart. A run stops by itself at its last day. |
| **3. Marca la capacidad de carga (K)** | A click on a chart puts a dashed line at that height, labelled *K ≈ 5.100*; a box per kind takes the number too, for the keyboard, and **Borrar** removes it. The marks are cleared by the next run. |
| **Messages** | When a kind dies out, when every living thing has died (the world is then hidden behind a message), and when the run is over. |
| **Actividades** | Five activities with a box to write in, which is never saved: the J and S curves, reading K, rain as a limiting factor, K does not depend on the start, and herbivores overshooting K. |

Every run is different: the seed is new each time.

## The scenario

The page uses the base of `/aula/ecosistema`, [public/aula/escenario.sim](../../public/aula/escenario.sim), or the built-in one of `/aula/ecosistema` when it is missing (the page then says it is not tuned for this activity). [`applyGrowthOptions()`](../../simulation/aula/growthScenario.ts) turns it into a run:

| What | Value |
|---|---|
| Species of generation 1 | The plant species with 20 or 1,500 creatures, the herbivore species with 4 or 150 (none with *Solo plantas*), no carnivores. With several species of a kind, the number is shared out as their counts in the base. |
| Water | `waterTotalPerCell`, `waterRainMaxPerCell` and `waterFirstRainPerCell` of the base × 0.06 (Poca), × 0.1 (Normal) or × 0.13 (Mucha) (`GROWTH_TUNING.rain`) |
| Plant assimilation | `ASSIMILATION_EFFICIENCY.plant.photosynthesis` 1: a plant keeps all the water it takes (`GROWTH_TUNING.plantEfficiency`) |
| Reproduction | `REPRODUCTION_MULTIPLE_MASS_AT_BIRTH` 2 for every creature: a plant reproduces at twice its birth mass (`GROWTH_TUNING.reproductionMultiple`) |
| Everything else | As on `/aula/ecosistema`: the base's settings and map, a new seed every run, trophic level colours |

### Why K depends on the rain

In the simulator living things are made of water and the water of a world is fixed ([World](../model/world.md)): rain only gives back to the cells the water that evaporates, or that creatures release when they spend mass and when they die. With the water of `/aula/ecosistema` the plants fill every free cell (about 9,170 of the 10,000 cells of the 100 × 100 world; the rest is the rock) with any rain, so K would be the space. With a tenth of it, the water runs out first: the population stops growing when nearly all the water is inside plants, with free cells left. K is then about the water of the world over the water of a plant, and the rain setting, which scales the water, sets it.

With so little water a plant gets little from its cell at each step, so it keeps all of it (efficiency 1 instead of 0.15) and reproduces sooner, or the J phase would take thousands of days.

### Measured values

Only plants, seeds 1 to 3 ([experiments/growth-tune.ts](../../experiments/growth-tune.ts)):

| Lluvia | K | Day K is reached, *Pocos* | With *Muchos* |
|---|---|---|---|
| Poca | 3,000–3,500 | ~1,300 | ~3,500, then falls and settles in the same range |
| Normal | 5,000–5,700 | ~700 | ~6,600, falls to ~5,600 near day 1,000 |
| Mucha | 6,000–7,000 | ~500 | ~7,300, falls to ~6,950 near day 1,000 |

With *Muchos* the population overshoots K a little and comes down near day 1,000, when the first plants die of old age (`maxAge` 1,000).

With herbivores (efficiency 0.2, from the base), the herbivores grow while the plants do, eat every plant (by day 1,100–1,600) and starve, all of them gone by day 2,500–3,000. With *Poca* lluvia and *Pocos* the 4 herbivores usually die before there are enough plants for them, and the plants then grow alone. Lowering the herbivores' efficiency to 0.05 and starting with *Muchos* gave a population that lasted, oscillating, but it took the tuning of two settings that hold only for that case, and the overshoot is a lesson of its own, so the page keeps the base's herbivores.

### Trying settings from the command line

```bash
npx tsx experiments/growth-tune.ts life=plants rain=low start=few steps=2000 every=100
npx tsx experiments/growth-tune.ts life=herbivores rain=normal quiet=1 seed=2
npx tsx experiments/growth-tune.ts rainf=0.2 wc='{"REPRODUCTION_MULTIPLE_MASS_AT_BIRTH":3}'
```

To open the scenario of the page in the main app, write it as `.sim` files and load one with **Files → Load .sim file**. Without options it writes the 12 combinations to `results/poblaciones/` (`poblaciones-<life>-<rain>-<start>.sim`); `life=`, `rain=` and `start=` pick one value each, and `out=` another folder:

```bash
npx tsx experiments/growth-export.ts
npx tsx experiments/growth-export.ts life=plants rain=normal start=few out=.
```

`rainf` replaces the water factor of the chosen rain and `wc` sets settings of `worldControllerData`. If you change `public/aula/escenario.sim` for `/aula/ecosistema`, run it again: this page depends on the same file.

## The code

| File | What |
|---|---|
| [simulation/aula/growthScenario.ts](../../simulation/aula/growthScenario.ts) | The options and how they change the base |
| [simulation/aula/AulaWorld.ts](../../simulation/aula/AulaWorld.ts) | The engine of the continuous classroom pages; this page gives it its scenario (`AulaScenario`): no pause when only plants are left, and a last day |
| [components/aula/GrowthApp.tsx](../../components/aula/GrowthApp.tsx) | The page, its texts in both languages, the activities |
| [components/aula/AulaChart.tsx](../../components/aula/AulaChart.tsx) | The charts, with the previous run, the fixed time axis and the K marks |
| [app/aula/poblaciones/page.tsx](../../app/aula/poblaciones/page.tsx), [app/en/aula/poblaciones/page.tsx](../../app/en/aula/poblaciones/page.tsx), [app/ca/aula/poblaciones/page.tsx](../../app/ca/aula/poblaciones/page.tsx) | The routes |
