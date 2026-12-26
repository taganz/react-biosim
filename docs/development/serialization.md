# Save format

**Save to file** in the Files tab writes one JSON document, which [serializeSimulationData](../../simulation/serialization/formatters/simulationDataSerialization.ts) builds from the running controller. Its type is [SavedSimulationData](../../simulation/serialization/data/SavedSimulationData.ts). The `.sim` extension is only a convention.

## Structure

```jsonc
{
  "version": 8,                      // SAVE_FORMAT_VERSION; missing in older files (version 1)
  "appVersion": "0.1.0",             // the version of the app (package.json); missing in files saved before 0.1.0
  "constants": { ... },              // SimulationData.constants, as is
  "worldGenerationsData": {          // SavedWorldGenerationData
    "simulationType": "generational", "maxAge": 1000,
    "populationStrategy": "AsexualZonePopulation",        // class name
    "selectionMethod": { "filter": "ReproductionAreaFilter", "ranking": "NoRanking" }, // names
    "initialPopulation": 500,
    "initialGenomeSize": 4, "maxGenomeSize": 30, "maxNumberNeurons": 15,
    "mutationMode": "wholeGene", "mutationProbability": 0.05,
    "deletionRatio": 0.5, "geneInsertionDeletionProbability": 0.015,
    "enabledSensors": ["HorizontalPosition", ...],
    "enabledActions": ["MoveNorth", ...],
    "metabolismEnabled": false, "phenotypeColorMode": "genome", "phenotypeMetric": "food",
    "plantGenes": [-2071543808, -2071486464],      // a JSON string in version 1
    "lastCreatureIdCreated": 500, ...              // run state
  },
  "worldControllerData": { ... },    // WorldControllerData, as is (size, steps, metabolism constants, speed, run state)
  "waterData": { ... },              // WaterData, as is
  "worldObjects": [                  // SavedWorldObject[]
    { "type": "RectangleReproductionArea",
      "data": { "x": 0.25, "y": 0.25, "width": 0.5, "height": 0.5, "relative": true } }
  ],
  "species": [                       // SavedSpecies[], largest first
    { "genes": [ -1234567, ... ],
      "creatures": [ { "position": [x, y], "lastPosition": [x, y],
                       "lastMovement": [dx, dy], "mass": 1, "massAtBirth": 1, "age": 120, "maxAgeFactor": 1.04 } ] }
  ],
  "cellWater": [ 50, 49.873, ... ],  // water of each cell, row by row (y, then x), 3 decimals
  "cellRadiation": [ 0, 3.512, ... ], // radiation above the normal level of each cell, only while a pulse lasts
  "stats": {                         // SavedGenerationRegistry
    "generations": [ { "g": 1, "sC": 120, "sP": 500, "fV": 24, "b": 0, "d": 0 } ],  // generation, survivors, population, fitness, births, deaths
    "minSurvivorCount": 0, "maxSurvivorCount": 0, "maxFitnessValue": 0
  },
  "startGenomes": [                  // SavedStartGenome[], only in a "generation start" (see below)
    { "genes": [ -1234567, ... ], "count": 12 }
  ],
  "lab": {                           // SavedLab, only with "Include the lab species" (see below)
    "sensors": [ "HorizontalPosition", ... ], "actions": [ "MoveNorth", ... ],
    "species": [ { "id": "lab-…", "name": "…", "genes": [ ... ], "originalGenes": [ ... ], "maxNeurons": 4, "source": "…" } ]
  }
}
```

Notes:

- **`appVersion`** is the `version` of `package.json` when the file was saved (`APP_VERSION` in [appVersion.ts](../../simulation/appVersion.ts)). Unlike `version`, loading does not depend on it: it tells which rules the creatures evolved under. The Lab import warns when a file comes from an older version (`isOlderVersion()`; a file without it counts as 0.1.0). When to raise it is in the [changelog](../changelog.md).
- **Strategies and methods** are saved by their `name`, and loading looks the name up in `populationMap`, or in `selectionFilters` and `selectionRankings`. An unknown name falls back to *Asexual Random* or *Inside Reproduction Area*, with a console warning.
- **Older files** are brought to the current format by [migrateSavedSimulationData](../../simulation/serialization/migrateSavedSimulationData.ts) before anything else reads them (see [Compatibility](#compatibility)).
- **Map objects** are saved by class name. Each type needs an entry in `objectFormatters` in [objectsSerialization.ts](../../simulation/serialization/formatters/objectsSerialization.ts): `RectangleObject`, `EllipseObject`, the reproduction, rain and radiation areas in both shapes (`RectangleHealthArea` and `EllipseHealthArea`, from older files, load as rain areas), and `RectangleSpawnArea`, which saves its `zone` number when it has one (areas without it take one by drawing order, see `spawnZoneNumbers()`).
- **Creatures** are grouped by species, because creatures of a species share a genome. Each species saves its `id`, `parentId` and `firstGen` (see [species](../reference/log-file.md#species)); species of older files load as roots with an id computed from their genes. Only position, movement, mass, age and `maxAgeFactor` (its own maximum age over **Maximum age**; files without it draw a new one) are saved for each creature, and for a creature with stamina below 1 its `thinkCharge` and `urgeToMove`, so a resumed run thinks in the same steps and keeps its inertia. Ids, health and `distanceCovered` are not saved: they restart when the file is loaded. Files saved before October 2026 have no `age`, so their creatures start again at age 0: in a continuous run none of them dies of old age until `maxAge` steps have passed.
- **`cellWater`** is saved with the creatures, so a resumed run continues with the water the cells had. Files without it (older files, setups, generation starts) give the cells the first rain. Resuming checks that it fits the world (same number of cells, and no more water than the total): otherwise it also falls back to the first rain.
- **`cellRadiation`** is the radiation the [pulses](../model/world.md#radiation) added and has not decayed, saved only while some is left. Resuming adds it to the normal levels of the file's map; a file of another size ignores it. Setups and generation starts drop it.
- `stats` is left out when **Include the stats history** is unchecked (`serializeSimulationData(worldController, false)`).
- **`lab`** holds the species of the [Lab tab](../user/lab.md) when *Files → Save* ticks **Include the lab species**. It does not change the simulation: `useSimulationLoader` empties the lab on every load and reads this field apart to fill it (`loadLab()` in [labSpecies.ts](../../simulation/lab/labSpecies.ts)). Their genes are read with every sensor and action of the tables, listed in `sensors` and `actions` in table order, so a file saved before a sensor was added is still read right. The migration keeps the field as it is. The Lab tab also reads it, without loading the simulation, with **Import species** (`readImportFile()` in [importSpecies.ts](../../simulation/creature/importSpecies.ts)).

  **Species files** (`.species.json`), written by **Export selected** in the Lab, are a `lab` entry alone with a format mark: `{ "format": "biosim-lab-species", "version": 1, "appVersion": "0.1.0", "sensors": [...], "actions": [...], "species": [...] }` (`saveSpeciesFile()`). `version` is that of the format; `appVersion` is the `version` of `package.json` when the file was written, as in a `.sim` (see below). `readImportFile()` tells them from a `.sim` by `format` and reads them with `loadLab()`.
- The run state in `worldControllerData` (`simCode`, `currentGen`, `currentStep`, times and speed) is read from the controller when saving, so a file records where the run is now.
- **Random generator.** `seed` is a setting: the seed to start every run with, or missing for a random one. `runSeed` is the seed the saved run used, and `rngState` the [generator](../../simulation/helpers/random.ts) state at save time. Resuming a file (or a generation start) restores `rngState`, so loading the same file twice gives the same simulation. It is not the same as never having stopped: creatures are restored species by species, so they act in a different order and draw the random numbers in a different order. A setup (**Setup only**) keeps `seed` and drops `runSeed` and `rngState`. Files without `rngState` (older ones) get a new seed on resume. **Update simulation** keeps the generator running.
- `constants` is copied as is, so a file keeps its own `LOG_*`, `DETECT_RADIUS` and other constants.
- The JSON is always indented with two spaces. The old constants `PRETTIFY_OUTPUT_TO_COPY` and `PRETTIFY_OUTPUT_TO_FILE`, which turned that off, are dropped from files of any version when loaded.

## Loading

[loadWorld.ts](../../simulation/world/loadWorld.ts) offers two entry points. Both parse and deserialize first, and only then touch the controller:

| Function | Used by | Effect |
|---|---|---|
| `loadSavedWorldAndResumeRun` | Scenario → Load .sim file, scenarios marked `resumeRun` | `resumeRun()`: same generation, same creatures, same stats |
| `loadSavedSimulationAndStartRun` | Scenarios marked `startRun` | `startRun()`: same settings and map, from generation 1, new simulation code |

`loadSavedWorldAndResumeRun` checks for `startGenomes` first: a file that has them calls `startGeneration()` instead of `resumeRun()` (see below).

`species`, `stats` and `startGenomes` are optional. A hand-written scenario that starts from scratch can leave them out. A file without `stats` starts an empty history; it does not keep the history of the run that was running before.

When a run resumes, every saved creature is rebuilt for the new world (see [Architecture](architecture.md#ui--engine-applying-settings)). A creature whose cell is outside the world, an obstacle or already taken is dropped.

## Setup and generation start

Two other serializers write the same format, in [simulationDataSerialization.ts](../../simulation/serialization/formatters/simulationDataSerialization.ts):

| Serializer | Content | Loaded with |
|---|---|---|
| `serializeSetup` (**Save → Setup only**) | Settings and map; no `species`, `stats` or `startGenomes`; run state at generation 1 | `loadSavedSimulationAndStartRun` → `startRun()`; `loadSavedWorldAndResumeRun` (Load .sim file) also calls `startRun()` for a file with neither `species` nor `startGenomes` |
| `serializeGenerationStart` (not in the UI; tests and scripts) | Settings, map, `startGenomes`, and `stats` if asked; `currentStep` is 1 | `loadSavedWorldAndResumeRun` → `startGeneration()` |

`serializeSetup` takes the full file and drops what belongs to the run with `setupOf()` ([setupData.ts](../../simulation/serialization/setupData.ts)).

A file saved from the Files tab, full or setup, also has `viewOptions`: `showObjects`, `showWater`, `showRadiation`, `showMutations` and `showBittenPlants`, true or false, and `bittenPlantsColor`, `#rrggbb`. They are UI state (Jotai atoms, and `WorldController.showObjects`), so `SavePanel` adds them, not `serializeSetup`, and `useSimulationLoader` sets them after loading any file that has them, with `loadViewOptions()` ([viewOptions.ts](../../simulation/serialization/viewOptions.ts)), which skips missing or invalid values. The deserializers ignore the field.

`startGenomes` are the genomes of the creatures that started the current generation. `WorldGenerations.startGenomes` records them each time a generation is populated (`populate`, `selectionAndRepopulate`, `populateWithGenomes`), and `resumeRun` keeps or rebuilds them. Creatures that share a genome are saved once with a `count`.

`WorldController.startGeneration(sim)` builds the world like `startRun`, keeps `simCode` and `currentGen` from the file, copies `stats` if present, and calls `WorldGenerations.populateWithGenomes()`. That places one creature per genome, without mutation, split among the spawn areas by size if there are any and at random otherwise, the same way the first generation of *Asexual Zone* does. The population strategy is not called, so a strategy with its own placement rules (plants and animals, for example) is not followed for that one generation.

The **My scenarios** list, which stored these in the browser's IndexedDB, was removed with the Export tab. Scenarios saved there are left in the `biosim` database but the app no longer reads them.

## Compatibility

Every file has a `version`, `SAVE_FORMAT_VERSION` when it was saved; a file without one is version 1. `deserializeSimulationData` first calls [migrateSavedSimulationData](../../simulation/serialization/migrateSavedSimulationData.ts), which turns a file of any older version into the current format, so the deserializers only read the current one. A file from a newer version is refused with a message.

Version 1 files are changed like this:

- `plantGenes` is parsed from its JSON string. Files older than the setting get none.
- The old **Touch** sensor (until June 2024) becomes **TouchNorth**, **TouchEast**, **TouchSouth** and **TouchWest** in `enabledSensors`: it had those four values, in that order and in that place, so the genes keep reading the same ones without being rewritten.
- Files without `simulationType` or `maxAge` load as generational runs with a maximum age of 1000. A file with the removed `ContinuousSelection` loads as a continuous run, with *Inside Reproduction Area* in its place.
- Files with a removed population strategy, `PlantHerbivorePopulation`, `RandomFixedGenePopulation` or `ContinuousPopulation`, are refused with a message that says why (version 0.3.0). `POPULATION_DEFAULT_GENUS`, which only Random Fixed Genera read, is dropped from files of any version.
- A creature that does not mutate is saved with `mutates: false`; others have no `mutates`.
- A creature with [locked sensors and actions](../user/lab.md#locking-sensors-and-actions) is saved with `locks: { "sensors": [...], "actions": [...] }` (names); others have no `locks` (version 0.9.0). Lab species keep theirs in `locks` and `originalLocks`.
- The `genes` of a species are its reference genome (`Creature.speciesGenes`). A creature whose own genes differ from them, after weight drift below the **Species weight threshold**, also has its own `genes`; others have none and take the genes of their species (version 0.4.0).
- The removed `ATTACK_MULTIPLE_MASS_AT_BIRTH` and `MASS_COST_PER_EXECUTE_ACTION` are dropped. A missing `ACTION_ATTACK_OFFSET` takes `ACTION_REPRODUCTION_OFFSET`.
- The constants of the old event logger (`LOG_ENABLED`, `LOG_LEVEL`, `LOG_CREATURE_ID`, `LOG_STEP_TOTALS`, `LOG_EVENTLOGGER_MAX_EVENTS`, `LOG_ALLOWED_EVENTS`) are dropped from files of any version (see `migrateLogConstants`).
- `DETECT_RADIUS_PLANTS`, the old radius for plants, is dropped from files of any version, and `DETECT_RADIUS` keeps the larger of the two (see `withOneDetectRadius`). The headless runner does the same with its base file and its overrides.
- `GREATEST_MASS_SELECTION_TOP_SURVIVORS` is renamed `SELECTION_TOP_SURVIVORS` in files of any version (see `withRenamedConstants`); the new name wins if a file has both. The headless runner renames it in its base file, and in its overrides before applying them, so `--set constants.GREATEST_MASS_SELECTION_TOP_SURVIVORS=…` still sets the share.
- The `selectionMethod` of files up to version 7 is one name for the filter and the ranking. It is split in files of any version, with the share that its method had of its own (see [legacySelection.ts](../../simulation/serialization/legacySelection.ts) and the [table of names](../reference/population-and-selection.md#selection-methods-of-older-files)). The headless runner does the same with its base file and its overrides. The generations of older files have no `p`, the creatures that passed the filter (version 0.9.12).
- The oldest files, from before metabolism and water, have no `constants` and no `waterData`, and keep `worldObjects` (and `waterFirstRainPerCell`) inside `worldControllerData`. Those are moved to their place, and any missing `constants`, water or `worldControllerData` setting takes the startup value.

Version 2 files are changed like this (version 1 files go through both steps):

- The actions AttackPlant and AttackAnimal, which did the same, are now one **Attack** action in the place of AttackPlant, and the carnivore genus (`attack_animal`) is gone. `enabledActions` lists Attack instead of either of them. When the file has one of them, every gene that drives an action, in `species`, `startGenomes` and `plantGenes`, is rewritten to point to the same action under its new position; with only AttackPlant the positions do not change and the genes are left as they are. A gene that drove AttackAnimal now drives Attack, so former carnivores load as animals.
- Files with the older **Attack** action, which versions 1 and 2 ignored because the name no longer existed, get it back in the same position (after Reproduction) and keep their genes. Their brains are again the ones they were saved with.
- `MASS_AT_BIRTH_ATTACK_ANIMAL` and the `attack_animal` entry of `ASSIMILATION_EFFICIENCY` are dropped. In `ACTION_COSTS` the cost of AttackPlant (or else of AttackAnimal) becomes the cost of Attack.

Version 3 files are changed like this (older files go through every earlier step first):

- The metabolism constants that did nothing are dropped: `MASS_AT_BIRTH_ATTACK` (the old "attack" genus), `ACTION_REPRODUCTION_OFFSET` and the `prey` efficiency of plants, which never eat.
- `MOVE_COST_PER_MASS_TRY` and `MOVE_COST_PER_MASS_DO`, which every move attempt paid together, become `MOVE_COST_PER_MASS`, their sum.
- `ATTACK_COST_PER_MASS_TRY`, an absolute mass, becomes `ATTACK_COST_PER_MASS`, divided by `MASS_AT_BIRTH_ATTACK_PLANT` so that attacks cost the same. `ATTACK_COST_PER_MASS_DO` is dropped.
- The general `MASS_COST_PER_SENSOR` and `MASS_COST_PER_ACTION` are dropped. When they are not 0, every enabled sensor or action (except Stamina) without a cost in `SENSOR_COSTS` or `ACTION_COSTS` gets it there, so brains cost the same.

Version 4 files are changed like this (older files go through every earlier step first):

- The genus `attack_plant` is split into small and large animals (see [Creatures → Genus and trophic level](../model/creatures.md#genus-and-trophic-level)). Its entry in `ASSIMILATION_EFFICIENCY` becomes the entry of both `animal_small` and `animal_large`.
- `ATTACK_SAME_GENUS` is dropped: animals of the same trophic level never eat each other now.

Version 5 files are changed like this (older files go through every earlier step first):

- The basal consumption per gene, `MASS_BASAL_CONSUMPTION_PER_BRAIN_SIZE` and `MASS_BASAL_CONSUMPTION_PER_BRAIN_PRIMARY` (for the primary genes; missing, it took the other), is dropped. The basal consumption is now a share of the creature's mass, `MASS_BASAL_CONSUMPTION_PER_MASS`, and there is no exact equivalent: the file gets the share that makes a plant of `initialGenomeSize` genes, two of them primary, pay what it paid before when its mass is halfway between its birth mass and its maximum mass (`MASS_AT_BIRTH_PLANT × (1 + MASS_MAX_MULTIPLE_MASS_AT_BIRT) / 2`). Lighter creatures now pay less and heavier ones more, and the genes no longer matter, so these files do not continue exactly as before. With both costs at 0 the share is 0. See `basalShareFromGeneCosts`.

Version 6 files are changed like this (older files go through every earlier step first):

- The **Pain** sensor is gone: nothing lowered health, so it was always 0. So is **PredatorDirection**, which was never computed. **PredatorDistance**, never computed either, is now **PredatorProximity**, in the same place: `enabledSensors` and `SENSOR_COSTS` get the new name. Files that enabled Pain or PredatorDirection lose it from `enabledSensors` and from `SENSOR_COSTS`, and every gene in `species`, `startGenomes`, `plantGenes` and the genomes of `POPULATION_DEFAULT_SPECIES` is rewritten for the list without it (with `translateGenome`): genes that read a removed sensor are deleted and the others keep reading the same sensor. A brain that had a gene from Pain can change, since the neuron it fed loses an input. The species of the lab keep the sensor list they were saved with, and `loadLab` rewrites them the same way, with the renamed sensor (`RENAMED_SENSORS`) under its new name.

Fields are read by name, so:

- **Adding** a field to `SimulationData`: older files leave it `undefined`. Give it a default in the migration, or make it optional.
- **Changing the format** of a saved field: increase `SAVE_FORMAT_VERSION` and add a step to the migration (`fromVersion7`, and so on) that converts the files of the previous version. Add a test to [migrateSavedSimulationData.test.ts](../../__tests__/migrateSavedSimulationData.test.ts).
- **Renaming** a sensor, action, strategy, method or object class breaks every file that uses the old name.
- **Reordering** sensors or actions does not change what saved genes mean, because a gene points to a position in the *enabled* list (see [gene encoding](../reference/sensors-and-actions.md#gene-encoding)). The enabled list follows the order of the `data` table in `CreatureSensors` and `CreatureActions`. So reordering that table *does* change what every saved genome means.

Before changing any of these, check that the files in `public/` still load: they are the scenarios users see first. `migrateSavedSimulationData.test.ts` loads each of them.
