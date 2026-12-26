# react-biosim

Browser evolution simulator (Next.js 16, React 19, TypeScript, Jotai, Tailwind 4). Fork of carlo697/react-biosim, based on David R. Miller's biosim4.

## Commands

- `npm run dev`: dev server on http://localhost:3000
- `npm test`: Jest. Every suite must pass.
- `npm run sim -- [config.json] [--generations N] [--set path=value] ...`: headless runner, results in `results/<name>/`. See `docs/user/headless-runner.md`; use it when asked to run simulations.
- `npx tsc --noEmit`: type check. `npm run lint`: ESLint CLI with `eslint.config.mjs`, must report nothing.

## Layout

- `simulation/` is the engine: plain TypeScript with no React, testable in Node. `WorldController` owns the loop.
- `components/simulation/` is the UI. The store is in `components/simulation/store/`.
- `docs/` is the documentation. Start at `docs/README.md`. The architecture is in `docs/development/architecture.md`.

## Things that are easy to get wrong

- Genes address sensors and actions by their **position in the enabled list**, which follows the order of the `data` table in `CreatureSensors` / `CreatureActions`.
  - Add new sensors and actions at the end of that table.
  - Sensors also need a `SensorCode` in the same order and a `case` in `writeOutputs()`, which computes only the sensors a brain reads. `executeActions()` must advance the index for every enabled action.
- `simulationDataAtom` is the Scenario tab **draft**. The running configuration is `worldController.simData`.
- Read engine values in components with `useWorldValue(getter, default)`. The getter must return a primitive or a stable reference.
- Population strategies, selection filters and rankings, and map objects are saved by `name`. Register new ones in `populationMap`, `selectionFilters` / `selectionRankings` and `objectFormatters` respectively.
- Engine code draws random numbers only with `random()`, `randomInt()` and `shuffle()` from `simulation/helpers/random.ts`, never `Math.random()`, or seeded runs stop repeating.
- Lab species (`simulation/lab/labSpecies.ts`) keep their genes with every sensor and action enabled; translate them with `fromLabSpecies()` / `toLabSpecies()` whenever they go to or come from the scenario or the running world.
- The species of generation 1 (`POPULATION_DEFAULT_SPECIES`) are marked in the Lab. Each entry has the `labId` of its lab species, and `syncGeneration1Atom` (`simulation/lab/labGeneration1.ts`) rewrites linked entries from the lab. So write new entries through the lab, or without `labId`, and they are added to the lab.
- Tailwind only scans `app/` and `components/` for class names (`@source` in `styles/globals.css`). Scanning the whole repo, with its large data files in `public/`, ran the Vercel build out of memory. Add an `@source` line if classes ever live elsewhere.
- The UI is in English, Spanish and Catalan: write every new text of the simulator, gallery or launcher with `t({ en, es, ca })` (`components/i18n/useLang.tsx`), not as a bare string. The engine and saved data stay in English; the UI translates engine names by key (`components/i18n/engineText.ts`). The classroom pages keep their own tables per language. See `docs/development/extending.md#translate-the-interface`.
- Known bugs are listed in `docs/known-issues.md`. Check it before assuming something works.
- The app version (`package.json`) is written in saved files. A change to what a genome does (a sensor's range or meaning, what an action does or costs, energy, metabolism, reproduction, gene decoding) raises the minor version (`npm version minor --no-git-tag-version`) and adds an entry at the top of `docs/changelog.md`, in the same commit. Fixes and UI changes may raise the patch. `__tests__/appVersion.test.ts` checks the two match.

## Documentation

The docs are in English, while the user writes in Spanish. When a change affects behaviour that is documented, update the docs in the same change. The table in `docs/development/README.md` ("Keeping the docs up to date") says which page covers what. In short:
- settings and defaults go in `docs/reference/parameters.md`;
- sensors and actions go in `docs/reference/sensors-and-actions.md`;
- strategies and selection methods go in `docs/reference/population-and-selection.md`;
- UI changes go in `docs/user/`;
- fixed or new bugs go in `docs/known-issues.md`.

Commit messages follow the existing style: short imperative subject in English.
