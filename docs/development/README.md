# Developer guide

For people who want to change the code. Read the [simulation model](../model/README.md) first: it explains what the engine does, and these pages explain how the code is organised.

1. [Architecture](architecture.md): engine and UI, the Jotai store, events, and how settings reach the simulation
2. [Save format](serialization.md): what a `.sim` file contains and how loading works
3. [Extending](extending.md): add a sensor, an action, a population strategy, a selection filter or ranking, a map object or a scenario
4. [Testing](testing.md): running the tests, current status, writing new ones
5. [Performance](performance.md): where the engine spends its time, how to measure it, and options to make it faster

## Setup

Requirements: Node.js 20.9 or later (Next.js 16 requires it).

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # Jest
npx tsc --noEmit   # type check
npm run lint       # ESLint
npm run build      # production build
npm run sim        # headless runner, see docs/user/headless-runner.md
```

`npm run lint` runs the ESLint CLI with `eslint.config.mjs` (Next.js 16 removed `next lint`) and should report nothing. It includes the React Compiler rules: don't mutate state, props or atom values (change a clone), don't read or write refs during render, and don't call `setState` synchronously in an effect. ESLint does not type-check, so also run `npx tsc --noEmit`.

### Environment variables (optional)

`app/layout.tsx` loads Microsoft Clarity with an ID read from a `.env` file:

| Variable | Use |
|---|---|
| `REACT_APP_CLARITY_ID` | Microsoft Clarity project id |

Without it the tag loads with an empty id and does nothing. You do not need it for development.

The layout also renders `<Analytics />` from `@vercel/analytics` (Vercel Web Analytics: page views, without cookies). It needs no variable, but it only records visits on Vercel deployments where Web Analytics is enabled in the project's dashboard. In development it only logs to the browser console.

## Project layout

```
app/                     Next.js App Router: page.tsx (tabs), layout.tsx
components/
  global/                Reusable UI: Button, inputs, tabs, toggles, LinearGraph
  providers/             JotaiProvider
  simulation/            Everything tied to the simulation
    SimulationCanvas.tsx   Creates the WorldController and draws the world
    controlbar/            Top bar: generation counter, survivors, speed controls, Restart, Play / Pause
    store/                 Jotai atoms
    tabs/                  One folder per tab: files, scenario, simulation, population, lab
                           (LabPanel, GenomeEditor: the diagram and genes of a species)
hooks/                   useWorldValue, useSimulationLoader, mouse and scroll helpers
helpers/                 Coordinates, map-object geometry, random strings, user scenario storage
simulation/              The engine: plain TypeScript, no React
  world/                   WorldController (loop), Grid, WorldCanvas, objects and areas, stats
  generations/             WorldGenerations, population strategies, selection methods
  creature/                Creature, mass, attack, reproduction, genus, phenotype
    brain/                 Genome, CreatureBrain, buildNetwork, Network, sensors, actions, genomeEditing (the Lab editor)
  water/                   WorldWater, rain types
  lab/                     labSpecies: the species of the Lab tab, kept with every sensor and action enabled
  serialization/           Saved* types and the formatters that read and write them
  log/                     SimulationLog: CSV tables of species and creatures; zip.ts: the zip they are saved in
  headless/                runHeadless: runs a simulation in Node without drawing
  helpers/                 random.ts (the seeded random generator), helpers.ts
  constantsDefault.ts      Default constants and genus list
  startupScenario.ts       The default SimulationData: the app opens with it
public/                  Saved .sim files, and standalone pages: log-analysis.html
                         (report, species tree and energy lab of a log), with log-zip.js, which reads the log's zip
  demo-scenarios/        The demo scenarios of the Scenario tab and their index, scenarios.json
scripts/                 sim.ts: command line of the headless runner (npm run sim, with tsx)
__tests__/               Jest tests for the engine; support/ holds TEST_SIMULATION_DATA
```

The **engine** (`simulation/`) has no React imports and can run in Node, which is how the tests use it. The only exception is `WorldController`, which uses `window.setTimeout` for its loop. Most tests that create one never start the loop; the [headless runner](../user/headless-runner.md) runs it in Node by setting `window` to `globalThis`.

`app/api/hello/route.ts` is left over from the Next.js template and is not used.

## Keeping the docs up to date

The reference pages are lists taken from the code. Update them in the same change as the code:

| If you change… | Update |
|---|---|
| A field in `SimulationData`, a Scenario or Simulation tab input, or a startup value | [parameters.md](../reference/parameters.md) |
| A sensor, an action or the gene encoding | [sensors-and-actions.md](../reference/sensors-and-actions.md) |
| A population strategy, a selection filter or a ranking | [population-and-selection.md](../reference/population-and-selection.md) |
| A tab or a button | the matching page in [docs/user/](../user/), and its screenshot if the layout changed |
| The demo scenarios in `public/demo-scenarios/` | [scenarios.md](../user/scenarios.md) |
| The save format | [serialization.md](serialization.md) |
| A column of the log, or how species ids are made | [log-file.md](../reference/log-file.md) |
| The headless runner's options or output files | [headless-runner.md](../user/headless-runner.md), and [headless-launcher.md](../user/headless-launcher.md) if the launcher page shows them |
| The launcher page `/headless` (`components/headless/`, `simulation/headless/headless.worker.ts`) | [headless-launcher.md](../user/headless-launcher.md) |
| The Lab tab | [lab.md](../user/lab.md) |
| The home of the classroom, `/aula` (`components/aula/AulaHome.tsx`, `components/aula/experiments.ts`), or a new classroom page | [classroom-page.md](../user/classroom-page.md) and the index in [docs/README.md](../README.md) |
| The `/aula/ecosistema` page or its scenario (`simulation/aula/`, `public/aula/escenario.sim`) | [classroom-page.md](../user/classroom-page.md), and the teacher sheets [aula-ficha-docente.md](../user/aula-ficha-docente.md) and [aula-teacher-sheet.md](../user/aula-teacher-sheet.md) if the activities change |
| The pages `/aula/seleccion` and `/aula/laberinto` (`simulation/aula/evolutionScenarios.ts`, `GenerationsWorld.ts`, `components/aula/`) | [classroom-evolution-pages.md](../user/classroom-evolution-pages.md), and the teacher sheets [aula-seleccion-ficha-docente.md](../user/aula-seleccion-ficha-docente.md) and [aula-laberinto-ficha-docente.md](../user/aula-laberinto-ficha-docente.md), and their English versions (`*-teacher-sheet.md`), if the activities change |
| The page `/aula/poblaciones` (`simulation/aula/growthScenario.ts`, `components/aula/GrowthApp.tsx`), or `public/aula/escenario.sim`, which it shares with `/aula/ecosistema` | [classroom-growth-page.md](../user/classroom-growth-page.md), and the teacher sheets [aula-poblaciones-ficha-docente.md](../user/aula-poblaciones-ficha-docente.md) and [aula-poblaciones-teacher-sheet.md](../user/aula-poblaciones-teacher-sheet.md) if the activities change |
| The page `/aula/oasis` (`simulation/aula/oasisScenario.ts`, `components/aula/OasisApp.tsx`), or `public/aula/escenario.sim`, which it shares with `/aula/ecosistema` | [classroom-oasis-page.md](../user/classroom-oasis-page.md), and the teacher sheets [aula-oasis-ficha-docente.md](../user/aula-oasis-ficha-docente.md) and [aula-oasis-teacher-sheet.md](../user/aula-oasis-teacher-sheet.md) if the activities change |
| The page `/aula/deriva` (`simulation/aula/driftScenario.ts`, `components/aula/DriftApp.tsx`) or the Random ranking | [classroom-drift-page.md](../user/classroom-drift-page.md), and the teacher sheets [aula-deriva-ficha-docente.md](../user/aula-deriva-ficha-docente.md) and [aula-deriva-teacher-sheet.md](../user/aula-deriva-teacher-sheet.md) if the activities change |
| The page `/aula/genes` (`simulation/aula/genesScenario.ts`, `components/aula/GenesApp.tsx`) | [classroom-genes-page.md](../user/classroom-genes-page.md), and the teacher sheets [aula-genes-ficha-docente.md](../user/aula-genes-ficha-docente.md) and [aula-genes-teacher-sheet.md](../user/aula-genes-teacher-sheet.md) if the activities change |
| The page `/aula/especies` (`simulation/aula/speciationScenario.ts`, `components/aula/SpeciationApp.tsx`) | [classroom-speciation-page.md](../user/classroom-speciation-page.md), and the teacher sheets [aula-especies-ficha-docente.md](../user/aula-especies-ficha-docente.md) and [aula-especies-teacher-sheet.md](../user/aula-especies-teacher-sheet.md) if the activities change |
| The page `/aula/competencia` (`simulation/aula/competitionScenario.ts`, `components/aula/CompetitionApp.tsx`) | [classroom-competition-page.md](../user/classroom-competition-page.md), and the teacher sheets [aula-competencia-ficha-docente.md](../user/aula-competencia-ficha-docente.md) and [aula-competencia-teacher-sheet.md](../user/aula-competencia-teacher-sheet.md) if the activities change |
| The gallery `/galeria` (`simulation/gallery/`, `components/gallery/`, `public/galeria/`), or a simulation added to it | [gallery.md](../user/gallery.md) |
| A text of the interface | write it in English, Spanish and Catalan: see [Translate the interface](extending.md#translate-the-interface) |
| What a genome does: a sensor's range or meaning, an action, energy, metabolism, reproduction, gene decoding | raise the minor version and add an entry to [changelog.md](../changelog.md) |
| The log analysis page (`public/log-analysis.html`) or the log files it reads | [log-analysis.md](../user/log-analysis.md) |
