# Classroom page (/aula/ecosistema)

> **The home of the classroom is `/aula`** (`/en/aula` in English, `/ca/aula` in Catalan): a card for each classroom experiment, with a picture of its world, a sentence and its topics, in the format of the [gallery](gallery.md). Each card opens its experiment, and every experiment has a link back to the home at the top (*← Aula*). An experiment that is not in the language of the page yet would be shown too, with a label that gives the language it opens in; now all of them are in the three languages. The cards and the links at the top come from one list, [components/aula/experiments.ts](../../components/aula/experiments.ts); the pictures are in `public/aula/miniaturas/`. This page describes the first experiment, the ecosystem.

`/aula/ecosistema` is a separate page for secondary-school students: a food chain of plants, herbivores and carnivores that a student can run without help. It is in Spanish, with an English version at `/en/aula/ecosistema` and a Catalan one at `/ca/aula/ecosistema`, has three settings, and shows the world, a chart per kind and a guide with four activities. It fits the *Ecología y sostenibilidad* block of Biología y Geología in the ESO (LOMLOE): trophic levels, relations between species, population dynamics and abiotic factors.

It uses the same engine as the main app, without its tabs, its store or its settings. The page is at `http://localhost:3000/aula/ecosistema` in development and at `/aula/ecosistema` wherever the app is deployed; the English version is at `/en/aula/ecosistema` and the Catalan one at `/ca/aula/ecosistema`. The links at the top right of each page go to the same page in the other two languages. The tables below give the Spanish labels; the English and Catalan pages have the same parts. These pages keep their language in their address, so they do not follow the language chosen in the simulator.

A sheet for teachers with the aims, the activities and what to look for, in Spanish ([aula-ficha-docente.md](aula-ficha-docente.md)) and in English ([aula-teacher-sheet.md](aula-teacher-sheet.md)).

Links at the top lead to the other classroom experiments: population growth and carrying capacity, with this page's world and scenario ([Classroom page about population growth](classroom-growth-page.md)), the same food chain in a desert with oases ([Classroom page about deserts and oases](classroom-oasis-page.md)), and evolution ([Classroom pages about evolution](classroom-evolution-pages.md)).

> **The scenario is not tuned yet.** With its current values the herbivores eat most of the plants and the chain does not last long. It is a `.sim` file that can be tuned in the main app: see [The scenario](#the-scenario).

## What the student sees

| Part | What it does |
|---|---|
| **1. Prepara el ecosistema** | Three settings: *Carnívoros al empezar* (Ninguno, Pocos, Muchos), *Herbívoros al empezar* (Pocos, Normal, Muchos) and *Lluvia* (Poca, Normal, Mucha). Before a run the world is a **preview**: it shows how the ecosystem starts with these settings, paused, and changes as soon as the student picks another option. During a run, changing one shows a note saying so. |
| **Empezar / Pausa / Seguir / Preparar otra prueba** | **Empezar** runs the world of the preview, the same one the student saw. **Pausa** and **Seguir** pause and continue it. **Preparar otra prueba** ends the run and shows a new preview with the settings. |
| **The world** | One square per creature: plants green, herbivores blue, carnivores red (the *trophic level* colour mode). Below it, how many of each are alive now, with the colour of each; in the preview, how many start. The rain does not show in the preview. The areas of the map (rain, spawn…) are not drawn, as with *Show objects* off in the main app. |
| **2. Observa** | The day (one step of the simulation is a day), the speed (*Lenta*, *Normal*, *Rápida*) and three charts on the same time axis, one per kind, each with its own scale, so ten carnivores show as clearly as a thousand plants. |
| **Messages** | When a kind dies out: *No queda ningún carnívoro: se han extinguido el día 300*. When only plants are left (no herbivore and no carnivore), the run pauses once and says so (*Solo quedan plantas…*); **Seguir** goes on. When every creature has died the run stops and the world is hidden behind a message. |
| **Actividades** | Four activities with questions: the trophic pyramid, removing the carnivores (trophic cascade), predator and prey cycles, and rain as an abiotic factor. |

Every run is different: the seed is new each time, so the creatures are placed and move differently. The page says so, and invites the student to repeat a test that surprises them.

## The scenario

The page starts from a saved simulation, [public/aula/escenario.sim](../../public/aula/escenario.sim), which it loads when it opens. It is an ordinary `.sim` file, so it is tuned in the main app: settings, species, map and all.

1. In the main app, **Files → Load** `public/aula/escenario.sim` (Start a new run).
2. Change what you want in the Scenario and Lab tabs, and try it there.
3. **Files → Save**, and replace `public/aula/escenario.sim` with the saved file. A file saved in the middle of a run is fine: the page takes its settings and species and always starts from generation 1.
4. Reload `/aula/ecosistema`. The teachers' section at the bottom of the page (*Para el profesorado: el escenario*) shows the file in use and its species.

To try a file without replacing the published one, load it with **Cargar un archivo .sim** in the teachers' section: the page uses it until it is reloaded, in that browser only.

### What the file must have

- The **Lab Species** population strategy: generation 1 is made of the species of the scenario (`POPULATION_DEFAULT_SPECIES`). Other files are refused, and the teachers' section says why.
- One species or more of each kind. The page tells them apart **by their genes**, not by their names: a plant (Photosynthesis, no Attack), a small animal (Attack) or a large animal (Attack and a BirthMass gene that reaches `ANIMAL_LARGE_BIRTH_FACTOR`). The teachers' section lists each species with its kind and how many start.
- A continuous run (*Simulation type: continuous*) with metabolism, for the chain to make sense. The page does not check this.

### What the settings of the page change

The base file is the *normal* setting of everything (and *Pocos* for the carnivores). The settings scale it; [`applyAulaOptions()`](../../simulation/aula/aulaScenario.ts) does it:

| Setting | Changes | Factors |
|---|---|---|
| *Herbívoros al empezar* | The count at the start of every small-animal species | Pocos ×⅓, Normal ×1, Muchos ×2.2 |
| *Carnívoros al empezar* | The count at the start of every large-animal species | Ninguno ×0, Pocos ×1, Muchos ×3.75 |
| *Lluvia* | `waterTotalPerCell`, `waterRainMaxPerCell` and `waterFirstRainPerCell` | Poca ×0.5, Normal ×1, Mucha ×2 |

A species that starts with some creatures keeps at least one, except with factor 0. The *initial population* becomes the sum of the counts. A setting that leaves too little water for the creatures of generation 1 cannot start: the page shows a message and keeps the run on screen.

The page also forces a few settings: **a new random seed every run** (the file's seed is ignored), a restart only when every creature has died (`restartWhen: extinct`, which the page turns into a stop), and the *trophic level* colours. The creatures, stats and cell water of the file are not used.

### The built-in scenario

When `public/aula/escenario.sim` is missing or cannot be used, the page runs the scenario written in [simulation/aula/aulaScenario.ts](../../simulation/aula/aulaScenario.ts), and the teachers' section says so. [experiments/aula-build.ts](../../experiments/aula-build.ts) writes that scenario to `public/aula/escenario.sim`; it is how the file was made, and running it again overwrites the file.

> **It is not tuned yet.** With its values the herbivores eat most of the plants and the chain does not last long.

A continuous run on a 40 × 40 world, without mutations, so what changes is ecology, not evolution, with three species of generation 1:

| Species | Genes | Does |
|---|---|---|
| Planta | Random → Photosynthesis, Random → Reproduction | Grows with the water of its cell and reproduces |
| Herbivoro | Threat → Attack (−4), Random → RandomMove, Oscillator → Reproduction, BirthMass 0 | Grazes: walks at random and bites the plant next to it. It does not look for plants: herbivores that chase plants eat them all in a few dozen steps |
| Carnivoro | Threat → FleeOrChase (+4), Threat → Attack (−4), Random → RandomMove, Oscillator → Reproduction, BirthMass 2.2 | Hunts: heads for the closest herbivore. Its BirthMass gene makes it a large animal (×2.1), which eats small animals |

Animals live only from what they eat (`ASSIMILATION_EFFICIENCY`), a prey may weigh up to twice its attacker (`ATTACK_MIN_PREY_MASS_FACTOR` 0.5), and every connection of a brain costs a fixed `THINK_COST_PER_CONNECTION` per step, so that animals that do not eat die sooner. It was chosen when starving animals never died; since version 0.2.0 they starve below `MASS_MIN_MULTIPLE_MASS_AT_BIRTH × birth mass` (see [Creatures](../model/creatures.md#death)), so it may be lowered.

### Trying settings from the command line

[experiments/aula-tune.ts](../../experiments/aula-tune.ts) runs the scenario in Node, as the page would, and prints the plants, herbivores and carnivores every few steps. It is faster than watching the page to compare many settings:

```bash
npx tsx experiments/aula-tune.ts sim=public/aula/escenario.sim carnivores=none rain=high steps=3000 every=100
npx tsx experiments/aula-tune.ts carnivores=none quiet=1 \
  tuning='{"worldControllerData":{"THINK_COST_PER_CONNECTION":0.01},"brain":{"herbivoreMove":0.3}}'
```

`sim` is a base file. Without it the script runs the built-in scenario with `tuning` on top, written as the overrides of the [headless runner](headless-runner.md); its `brain` key changes the weights of the animal genes (`herbivoreMove`, `carnivoreMove`, `reproduction`). `quiet=1` prints only a summary line: whether everything died, the smallest number of each kind and the last samples.

## Code

| File | Role |
|---|---|
| [app/aula/page.tsx](../../app/aula/page.tsx) | The route and its title |
| [app/aula/page.tsx](../../app/aula/page.tsx), [app/en/aula/page.tsx](../../app/en/aula/page.tsx), [app/ca/aula/page.tsx](../../app/ca/aula/page.tsx) | The route in Spanish, English and Catalan, with its title |
| [components/aula/AulaApp.tsx](../../components/aula/AulaApp.tsx) | The page: loads the scenario file; settings, buttons, counts, messages, activities and the teachers' section. All its text, in both languages, is in `TEXT` |
| [components/aula/AulaChart.tsx](../../components/aula/AulaChart.tsx) | The three stacked SVG charts |
| [components/aula/AulaUi.tsx](../../components/aula/AulaUi.tsx) | Pieces shared with the other classroom pages: the option buttons, the links between the experiments and to the other language |
| [components/aula/aulaLang.tsx](../../components/aula/aulaLang.tsx) | The language of the classroom pages (a context) and the route of a page in each language |
| [simulation/aula/AulaWorld.ts](../../simulation/aula/AulaWorld.ts) | The engine for the page, without React: one `WorldController` and one `WorldCanvas`, preview (a new run paused before its first step), start, pause, speed, the history of counts (a point every 10 steps) and the extinctions. The page subscribes to it and gets at most one new state per animation frame |
| [simulation/aula/aulaScenario.ts](../../simulation/aula/aulaScenario.ts) | Reading a base file (`readAulaBase`), telling its species apart (`aulaSpecies`), applying the settings (`applyAulaOptions`) and the built-in scenario. Shared by the page and the scripts |
| [public/aula/escenario.sim](../../public/aula/escenario.sim) | The scenario the page loads |
| [experiments/aula-build.ts](../../experiments/aula-build.ts), [experiments/aula-tune.ts](../../experiments/aula-tune.ts) | Write the built-in scenario to the file; run a scenario in Node |

`AulaWorld` starts from the base it is given (`setBase()`; the built-in scenario until then). Each run reads the base as **Load** does: `migrateSavedSimulationData()`, the missing constants from the defaults (`withDefaultConstants()`, shared with the headless runner), then the settings of the page and the same deserializer. When every creature has died the engine starts the run again by itself; `AulaWorld` stops it at its first step and keeps the history, which is what the class wants to see.
