# Extending the simulation

## Randomness

Never call `Math.random()` or a shuffle from a library in `simulation/`. Use `random()`, `randomInt()` and `shuffle()` from [simulation/helpers/random.ts](../../simulation/helpers/random.ts): they come from the seeded generator, so runs with the same seed repeat. Any new call changes the sequence, so results for a given seed change between code versions. The UI and `generateRandomString` (simulation codes) use `Math.random()` on purpose, so they do not consume the simulation's numbers.

## Add a sensor

Sensors live in [CreatureSensors.ts](../../simulation/creature/brain/CreatureSensors.ts). Three parts must agree:

1. **Name.** Add it to the `SensorName` union type.
2. **Definition.** Add an entry to the `data` table:
   ```ts
   MySensor: {
     name: "MySensor",
     enabled: false,
     neuronCount: 1,                        // always 1
     compatibleGenus: ["plant", "animal"],
     mainGenus: null,                       // always null for sensors
   },
   ```
3. **Code.** Add the sensor to the `SensorCode` enum at the top of the file, at the same position as its entry in `data`.
4. **Value.** In `writeOutputs()`, add a `case` that computes the value:
   ```ts
   case SensorCode.MySensor:
     value = /* a number, ideally in [0, 1] */;
     break;
   ```

`writeOutputs()` writes each sensor at its id, its position among the enabled sensors in the order of the `data` table, and computes only the sensors the brain reads (`CreatureBrain.sensorIds`). The network reads inputs by id, so `SensorCode` must follow the order of `data`. A sensor with no `case` gets `NaN`, so every sensor needs one. A sensor that draws random numbers must draw them only in its `case`, so that brains that do not read it leave the random sequence alone.

Add the sensor **at the end** of `data`. Inserting it in the middle changes the position of the sensors after it. Saved genomes then point to different sensors, but only in simulations where the new sensor is enabled.

The Scenario tab checkboxes and the network diagram labels are generated from `data`, so they need no change. Add the sensor to `enabledSensors` in a scenario or in [startupScenario.ts](../../simulation/startupScenario.ts) to switch it on by default. Then document it in [sensors-and-actions.md](../reference/sensors-and-actions.md).

**Test it** the way [CreatureSensors.test.ts](../../__tests__/CreatureSensors.test.ts) does: build a small world, place a creature and check `calculateOutputs()`, which computes every enabled sensor with `writeOutputs()`.

## Add an action

Actions live in [CreatureActions.ts](../../simulation/creature/brain/CreatureActions.ts), and follow the same pattern:

1. Add the name to `ActionName`.
2. Add an entry to `data` (at the end). `mainGenus` is the genus that the action gives to a creature (see [genus](../model/creatures.md#genus-and-trophic-level)): `"plant"`, `"animal"` or `null`. Leave it `null` unless the action defines a trophic level.
3. In `executeActions()`, handle it **in the same order** and always advance the index, whether or not the action fired:
   ```ts
   if (this.data.MyAction.enabled) {
     if (input > 0) {
       creature.doSomething(input);
     }
     currentIndex++;
     input = values[currentIndex];
   }
   ```

If the action has a cost, use `creature._mass.consume(...)` so the water stays balanced (see [World → Water](../model/world.md#water)).

## Add a population strategy, a filter or a ranking

**Population strategy:** create a class that implements [PopulationStrategy](../../simulation/generations/population/PopulationStrategy.ts) (`name`, `populate(generations, parents?)`) and register it in [populationStrategyOptions.ts](../../simulation/generations/population/populationStrategyOptions.ts): an entry in the options list (the Scenario tab dropdown) and one in the map (used when loading files). The map key must equal the class's `name`.

**Filter** or **ranking** of the [selection method](../reference/population-and-selection.md#selection-methods):

1. Add an object to the list of [selectionFilters.ts](../../simulation/generations/selection/selectionFilters.ts) (`name`, `label`, `passes(creature, generations)`) or of [selectionRankings.ts](../../simulation/generations/selection/selectionRankings.ts). The list is both the dropdown of the Scenario tab and what files are loaded with. For a ranking by one number, use `valueRanking({ name, label, value })` of [SelectionRanking.ts](../../simulation/generations/selection/SelectionRanking.ts), with `lowest` to keep the smallest and `onlyPositive` to leave out the creatures at 0. Names are saved in files, so do not change them later.
2. Write its texts in the three languages: `FILTER_TEXT` or `RANKING_TEXT` in `components/i18n/engineText.ts`, and `FILTER` or `RANKING` in `simulation/gallery/describeSimulation.ts`. A test checks that the first ones exist.

Useful helpers:

- `generations.newCreature(position, firstGeneration, genome?, parent?)`: creates a creature and puts it on the grid. With `firstGeneration = false` and a genome, the genome is mutated, unless the parent does not mutate (`Creature.mutates`, which the child inherits). The child also inherits `Creature.locks`, and its mutations never take the last gene of a locked sensor or action (`lockRulesFor()` in `geneLocks.ts`, passed to `Genome.clone()`).
- `generations.grid.getRandomAvailablePosition()`, `getCenteredAvailablePosition(...)` and `getNearByAvailablePosition(...)`: find free cells. They can return `null` when the world is full. A cell holds a plant and an animal (`cell.plant`, `cell.animal`): without a kind these functions want an empty cell, and with one (`animal` true or false, as `creature.inAnimalSlot`) only that place free, as `grid.hasRoom(x, y, animal)` checks. `grid.occupant(x, y)` gives the animal of a cell, or else its plant.

[SelectionMethod](../../simulation/generations/selection/SelectionMethod.ts) puts them together: `getSurvivors()` returns `{ survivors, fitnessMaxValue, passedCount }`. It chooses among `generations.selectableCreatures`, not `currentCreatures`: the copies of [fixed species](../reference/population-and-selection.md#fixed-species-every-strategy) are never survivors. It is called once per generation, on the last step and before `currentGen` goes up, so the log can write the `GENERATION_END survivors` row; it must not change the creatures. The fitness chart plots the `fitness()` of the ranking, or the survival rate if it has none. Set `keepsWater` in a filter only if the water should not be reset between generations.

## Add a map object

1. Create the class in [simulation/world/objects/](../../simulation/world/objects/) or [simulation/world/areas/](../../simulation/world/areas/). Implement [WorldObject](../../simulation/world/objects/WorldObject.ts), or extend an existing shape. An object with no `areaType` is **solid**. Areas use 0 (reproduction), 1 (health) and 2 (spawn). Use `areaEffectOnCreature(creature)` for an effect on the creatures standing in it, but note that `WorldGenerations.step()` does not call it at present.
2. Add a formatter to `objectFormatters` in [objectsSerialization.ts](../../simulation/serialization/formatters/objectsSerialization.ts), keyed by the class `name`, so maps can be saved.
3. Add a preset to `addPresets` in [MapDesignerFooter.tsx](../../components/simulation/tabs/scenario/map/MapDesignerFooter.tsx), so the map editor can create it.

## Add a scenario

1. Set the scenario up in the app, then save it with **Files → Save to file**.
2. Put the file in [public/demo-scenarios/](../../public/demo-scenarios/).
3. Add an entry to [scenarios.json](../../public/demo-scenarios/scenarios.json) in the same folder. The menu lists the descriptions in the order of the file:
   ```json
   {
     "file": "my scenario.sim", "description": "My scenario", "action": "resumeRun",
     "translations": { "es": "Mi escenario", "ca": "El meu escenari" }
   }
   ```
   `description` is the English name; `translations` gives it in Spanish and Catalan, and the menu uses the one of the chosen language (English when one is missing). `action` is optional. Leave it out (or use `startRun`) to start from generation 1 with the file's settings, or use `resumeRun` to show an evolved population. No code changes or rebuild are needed: the app reads the list when the Files tab opens. [demoScenarios.ts](../../components/simulation/tabs/files/demoScenarios.ts) checks it, and a test checks that every listed file exists.
4. Describe it in [scenarios.md](../user/scenarios.md).

## Translate the interface

The simulator, the gallery and the headless launcher are in English, Spanish and Catalan. The chosen language is `langAtom` ([components/i18n/langAtom.ts](../../components/i18n/langAtom.ts)); `LangSync` sets it when a page opens, from the choice saved in the browser (`localStorage`, key `biosim-lang`) or the browser's language, and `LangSelect` is the selector. A page that follows the language renders `<LangSync title={...} />` once, with the title of the browser tab in the three languages (the `metadata` of the page give only the one search engines see).

A component writes each text in the three languages where it uses it:

```tsx
const t = useT(); // components/i18n/useLang.tsx
<button title={t({ en: "Delete gene {n}", es: "Borrar gen {n}", ca: "Esborra el gen {n}" }, { n: index + 1 })} />
```

The type of `t()` asks for the three languages, so a missing one does not compile. `{name}` places are filled from the second argument. A text used outside a component, or by several, goes in a constant of type `Words` ([lang.ts](../../components/i18n/lang.ts)) and is shown with `t(words)`.

- **The engine stays in English.** `simulation/` has no texts for the interface in other languages: the UI translates what the engine names by its key (the class name of a selection method, the value of an option) with the tables of [engineText.ts](../../components/i18n/engineText.ts), and the water checks return codes with their numbers (`errorIssues`, `warningIssues`) that [waterText.ts](../../components/i18n/waterText.ts) writes in each language. The gallery's own texts live with its catalog, in the three languages.
- **Data stays in English.** The names of sensors and actions, the names of species, keys and values saved in files are not translated. Texts kept in state (a status message, the name of a new species) are written in the language of the moment and do not change when the language changes.
- **The classroom pages are separate.** They take their language from their address (`/aula`, `/en/aula`, `/ca/aula`) through `AulaLangProvider`, and keep their texts in tables per language in each page ([components/aula/](../../components/aula/)).

## Change the startup scenario

The app opens with `startUpScenarioSimulationData` from [startupScenario.ts](../../simulation/startupScenario.ts). It is the only set of default settings: the headless runner starts from it too, and the tests build `TEST_SIMULATION_DATA` from it. The constants (log options, colors, `DETECT_RADIUS`…) are in [constantsDefault.ts](../../simulation/constantsDefault.ts).

When you change a default, update the **Startup** column of [parameters.md](../reference/parameters.md).
