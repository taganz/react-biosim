# Architecture

## Two layers

```
┌──────────────────────────── React UI (components/) ────────────────────────────┐
│  Tabs, control bar, canvas component                                            │
│      │ read: useWorldValue(getter)        │ write: call methods / set fields    │
│      │       (subscribes to events)       │        on worldController           │
│      ▼                                    ▼                                     │
│  ┌───────────── Jotai store (components/simulation/store) ──────────────────┐   │
│  │ worldControllerAtom   simulationDataAtom (Scenario draft)   selected*Atom │   │
│  └──────────────────────────────┬───────────────────────────────────────────┘   │
└─────────────────────────────────┼───────────────────────────────────────────────┘
                                  │ the same WorldController instance
┌───────────────────── Engine (simulation/) ┴─────────────────────────────────────┐
│  WorldController ── loop, timing, events (EventTarget)                          │
│    ├─ Grid ── cells, objects, creatures                                         │
│    ├─ WorldGenerations ── creatures, sensors/actions config,                    │
│    │     populationStrategy, selectionMethod                                    │
│    ├─ WorldWater, GenerationRegistry (stats), SimulationLog                     │
│    └─ simData: SimulationData (the settings it is running with)                 │
│  WorldCanvas ── draws grid and creatures on the <canvas>                        │
└─────────────────────────────────────────────────────────────────────────────────┘
```

The engine is a plain, mutable object graph. React does not own its state. React holds a **reference** to the single `WorldController` and asks it for values when it re-renders.

## Startup

[SimulationCanvas.tsx](../../components/simulation/SimulationCanvas.tsx) creates everything once, when it mounts:

1. It takes the default settings, `startUpScenarioSimulationData` from [startupScenario.ts](../../simulation/startupScenario.ts).
2. It runs `new WorldController(simData)` and then `startRun(simData)`, which starts the loop.
3. It stores the controller in `worldControllerAtom` and the settings in `simulationDataAtom`.
4. It creates a `WorldCanvas` for the `<canvas>` element and stores it in `worldCanvasAtom`.
5. It listens to the `redraw` and `startGeneration` events to repaint, and to canvas clicks to select creatures or empty cells (`selectedCellAtom`).

Loading a scenario or a file does **not** create a new controller. It calls `startRun()`, `resumeRun()` or `startGeneration()` on the existing one, which rebuilds the grid, the generations and the water inside it.

## The store

[components/simulation/store/](../../components/simulation/store/):

| Atom | Holds |
|---|---|
| `worldControllerAtom` | The single `WorldController` (or `null` before mount). |
| `worldCanvasAtom` | The `WorldCanvas`. |
| `simulationDataAtom` | The **draft** `SimulationData` edited in the Scenario tab. The Simulation tab writes its options to the controller with `WorldController.setRunOptions()` and copies them into the draft. It is not the running configuration: that lives in `worldController.simData`. |
| `selectedCreatureAtom`, `selectedSpeciesAtom` | The selection made on the canvas or in the Population tab. |
| `pauseBetweenStepsAtom`, `pauseBetweenGenerationsAtom`, `immediateStepsAtom` | Speed controls in the control bar. `useSpeedSync()`, called by `ControlBar`, passes them to `worldController.setSpeed()` when they change and again on every `initializeWorld`, because starting or loading a run reads the speed from the simulation data. |
| `lens*Atom` | The magnifier: open, cells on each side, whether it follows the selected creature, and the cell in its middle when it does not. |
| `mapDesigner*Atom` | Map editor state. `mapDesignerObjectsAtom` and `mapDesignerWorldSizeAtom` read (and the first writes) `worldObjects` and `size` of the Scenario draft; selection and fullscreen are its own. |
| `gif.ts` atoms | GIF recorder state. |

## Engine → UI: events

`WorldController.events` is a DOM `EventTarget`. It dispatches these [WorldEvents](../../simulation/events/WorldEvents.ts):

| Event | When |
|---|---|
| `initializeWorld` | After `startRun()`, `resumeRun()` or `startGeneration()` rebuilds the world |
| `startGeneration` | At step 1 of every generation |
| `startStep`, `endStep` | Around every step. `endStep` can fire thousands of times per second. |
| `endGeneration` | After a generation ends: its stats are in `generationRegistry` and the next generation is populated. Used by the [headless runner](../user/headless-runner.md). |
| `redraw` | Every *Immediate steps* steps |
| `stateChange` | Pause, resume, log changes: anything outside the loop |
| `watchedCreatureBorn` | The creature whose id the Population tab is waiting for (`watchedCreatureId`) was born; the run is already paused. `SimulationCanvas` selects it |

**Reading engine values in a component:** use [useWorldValue](../../hooks/useWorldValue.ts):

```tsx
const currentGen = useWorldValue((world) => world.currentGen, 0);
```

It is built on `useSyncExternalStore`. All its uses share **one subscription per `WorldController`**: the first one registers a listener on `initializeWorld`, `startGeneration`, `endStep` and `stateChange`, and the last one to unmount removes it. The events are coalesced into a single notification per animation frame, which asks every component using the hook to re-check its value, so there is at most **one re-render per animation frame**. Two rules:

- The getter must return a primitive or a stable reference: React compares snapshots with `Object.is`. Do not build a new array or object in the getter.
- The default value must also be stable. Define it outside the component, as `NO_GENERATIONS` in `StatsPanel` does.

Heavy views, such as the species list, listen to `startGeneration` directly and compute their data once per generation.

## UI → engine: applying settings

```
Scenario tab ──edits──▶ simulationDataAtom (draft)
                          │
      "Update simulation" │  worldControllerSimDataHotChange(controller, draft)
                          │    copies the run state (generation, step, counters,
                          │    speed) into the draft, then controller.resumeRun(draft)
                          │    → rebuilds grid and generations from draft.species
                          │
      "Restart"           │  controller.startRun(draft) → generation 1
                          ▼
              worldController.simData === draft
```

The Scenario tab shows "pending changes" when `simulationDataAtom` is a different object from `worldController.simData`. Every edit creates a new object (`{...prev, …}`), so this reference comparison is enough.

The map editor in the Scenario tab edits `worldObjects` of the draft, so map changes are applied by Update simulation or Restart like any other setting.

`resumeRun(sim, creatures?)` takes its creatures from the `creatures` argument when one is given, and from `sim.species` otherwise. The hot change passes `worldController.generations.currentCreatures`, the creatures alive right now. Loading a file passes nothing, so the saved species are used.

A hot change also translates the genomes (its creatures and `startGenomes`) from the old decoding to the new one with `translateGenome()` in `simulation/creature/brain/geneTranslation.ts`, so that new sensors, actions or neurons keep the brains. See [Changing the decoding during a run](../reference/sensors-and-actions.md#changing-the-decoding-during-a-run). The Scenario tab uses `countChangedBrains()` from the same file to warn when some brains would change.

The stats history follows the same rule. A hot change keeps the history of the running simulation, because `sim.stats` in the draft is the history from load time. Loading a file replaces it with the file's `stats`, or with an empty history.

So does the water in the cells. A hot change copies it from the old grid, and loading a file takes the file's `cellWater`; `WorldWater.restoreCells()` puts it back, taken from the cloud. Only without it (an older file, or a hot change that changes the world size or leaves too little total water) do the cells get the first rain. Refilling them would give the creatures of a continuous run a window of plenty after every load.

In both cases each creature is **rebuilt** with `WorldGenerations.restoreCreature()`. The rebuilt creature belongs to the new `WorldGenerations`, so it uses the new grid and the new sensor and action configuration. It keeps the genome, position, mass and counters of the original. Creatures that fall outside the new world, or on a cell that is now solid or taken, are dropped.

Do not put the old `Creature` objects back on the new grid. They still point to the old `WorldGenerations`: they would move on the old grid and read the old settings.

`worldControllerSimDataHotChange` writes the run state into the draft object in place. After the update, the draft *is* `worldController.simData`.

Loading a file ([useSimulationLoader](../../hooks/useSimulationLoader.ts)) parses and validates the file **before** touching the running simulation. A bad file therefore leaves the current run untouched. It then calls `resumeRun` or `startRun` and replaces the draft with the loaded data.

## The loop

`WorldController.mainLoop()` runs one "tick" of up to *Immediate steps* steps (or 30 ms), then schedules the next tick (`scheduleTick()`). With a pause between steps that is `setTimeout(pauseBetweenSteps)`. Without one it is a `MessageChannel` message in the browser, because browsers make chained `setTimeout` calls wait at least ~4 ms; in Node (headless runner, Jest) it is `setImmediate`, which Jest's fake timers control. A message cannot be cancelled, so each one carries a number and only the last one scheduled runs: `pause()` and a restart clear it. `stepOnce()` runs one step outside the loop and leaves the simulation paused. A run id guards against stale ticks: `startRun`, `resumeRun` and extinction restarts increase it, and any tick from an older run stops. During the pause between generations and the wait before an extinction restart, the world is half way through a change: `isWaiting` is true, and `untilBetweenSteps()` resolves once it is complete (or a new run has started). The Files tab saves only after it. See [Generations](../model/generations.md) for what happens in a step and at the end of a generation.

## Drawing

[WorldCanvas.ts](../../simulation/world/WorldCanvas.ts) redraws the whole world on each `redraw` event: background, then one square per creature in its phenotype colour, then the objects (the obstacles always, the areas only while `WorldController.showObjects`, the **Show objects** box, is on). It only resizes the canvas when its size on screen changed, and wraps the drawing in `save()`/`restore()` so that no drawing state carries over to the next redraw. Each creature keeps its colour (`Creature.getColor()`) and only computes it again when the phenotype colour mode changes, except in the `fitness` mode, where the colour follows the value of the creature ([phenotypeMetrics.ts](../../simulation/creature/phenotypeMetrics.ts)) in a scale that `GenerationRegistry` updates with the population samples ([PhenotypeScale.ts](../../simulation/world/stats/PhenotypeScale.ts)). The selection ring is drawn on a separate overlay canvas, so it can be updated while the simulation is paused without repainting the world.

The magnifier ([WorldLens.tsx](../../components/simulation/WorldLens.tsx)) is a second `WorldCanvas` on a canvas of its own, with a `view`: the square of the world it shows, which `redraw()` applies as a transform and `mouseEventPosToWorld()` takes into account. The geometry (the sides it can have, and keeping it inside the world) is in [worldLens.ts](../../simulation/world/worldLens.ts). It draws at most once per animation frame, and its frame on the world is part of the overlay. [creatureDetails.ts](../../simulation/world/creatureDetails.ts) draws the shapes (`WorldCanvas.fillShape`), directions, mass bars and attacks. The attacks come from the `lastAttack*` fields of `Creature`, which are only for drawing and are not saved.

## Logging

[SimulationLog](../../simulation/log/SimulationLog.ts) (`worldController.simulationLog`) writes tables of species and creatures as CSV (the format is in [The log files](../reference/log-file.md)). It only reads the world: `WorldController` calls `onStepEnd()`, `onGenerationEnd()`, `onExtinction()` and `onRunReplaced()`, and the log builds the rows with the columns of [logRows.ts](../../simulation/log/logRows.ts). Species are lineages ([speciesId.ts](../../simulation/creature/speciesId.ts)): `WorldGenerations.newCreature()` gives each child its `speciesId`, and [SpeciesRegistry](../../simulation/generations/SpeciesRegistry.ts) keeps the species seen in the current generation and the creatures that died in it, so extinct species still get a row. The log is configured through the `LOG_*` constants, which *Simulation → Log* changes with `WorldController.setLogOptions()`. That method replaces `simData` with a copy instead of mutating it, because the Scenario draft may share its `constants` object. The marks of *Marked in Population* live in the log, not in the store.
