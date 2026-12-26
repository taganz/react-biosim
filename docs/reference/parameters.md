# Parameters reference

Every value that defines a simulation lives in a `SimulationData` object ([simulation/SimulationData.ts](../../simulation/SimulationData.ts)). It has five parts:

| Part | Type | What it holds |
|---|---|---|
| `worldControllerData` | [WorldControllerData](../../simulation/world/WorldControllerData.ts) | World size, generation length, speed, metabolism constants, run state |
| `worldGenerationsData` | [WorldGenerationsData](../../simulation/generations/WorldGenerationsData.ts) | Population, selection, genome, mutations, sensors, actions |
| `waterData` | [WaterData](../../simulation/water/WaterData.ts) | Water and rain |
| `worldObjects` | `WorldObject[]` | The map: obstacles and areas (see the [Map editor](../user/map-editor.md), in the Scenario tab) |
| `constants` | object | Advanced options, edited under **Constants** at the end of the Scenario tab |

The **Startup** column below shows the values loaded when the app opens ([simulation/startupScenario.ts](../../simulation/startupScenario.ts)). Loading a scenario from the **Scenario** tab or a file with **Load .sim file** replaces all of them.

## How changes are applied

The **Scenario** tab edits a draft. The running simulation keeps its own copy until you apply the draft with one of these buttons:

- **Update simulation** applies the changes and keeps the current creatures, generation number and stats.
- **Restart** applies the changes and starts again from generation 1. All evolution so far is lost. A paused simulation stays paused, with the first generation on the map.
- **Discard changes** puts the draft back to the values of the running simulation.

The **Simulation** tab has no draft: its options apply at once to the running simulation, and the draft gets them too, so they never show as pending changes. The seed is stored at once too, but it only matters when a run starts, so it takes effect at the next **Restart**.

## Scenario tab

The scenario list at the top loads a bundled scenario (see [Scenarios](../user/scenarios.md)). The settings below it are grouped in these sections.

### World

| UI label | Key | Allowed values | Startup | Notes |
|---|---|---|---|---|
| World size | `worldControllerData.size` | integer, 10–1000 | 100 | The world is a square grid of `size × size` cells. |

The World section also holds the water settings and the map editor.

#### Water

| UI label | Key | Startup | Notes |
|---|---|---|---|
| Cell water capacity | `waterData.waterCellCapacity` | 400 | Maximum water one cell can hold. |
| Total water (per cell) | `waterData.waterTotalPerCell` | 130 | Total water in the world, expressed per cell. |
| Rain max per cell | `waterData.waterRainMaxPerCell` | 50 | Maximum rain one cell receives in one generation, spread over its steps: each step rains `1 ÷ steps per generation` of it. A cloud with less water shares what it has. |
| Initial water per cell | `waterData.waterFirstRainPerCell` | 50 | Water in each cell when the simulation starts. The creatures take their mass from the total first, so if less is left the cells get an equal share of it. With the `rainTypeZones` rain type the total is shared among the rain areas by their weights, like the rain. |
| Evaporation | `waterData.waterEvaporationPerCellPerGeneration` | 10 | Water lost by each cell in each generation. |
| Rain type | `waterData.rainType` | `rainTypeUniform` | How rain is spread over the map: `rainTypeUniform` (shown as *Uniform*), `rainTypeUniformNE` (*North-east*), `rainTypeSinSin` (*Centre*) or `rainTypeZones` (*Zones*: only on the rain areas of the map, see [World](../model/world.md#water)) or `rainTypeSine` (*Sine*: the same everywhere, rising and falling over time). |
| Rain period | `waterData.rainSinePeriod` | 1 | Only with `rainTypeSine`, and only shown then. Period of the rain wave, in generations: a fraction (1/16, 1/8, 1/4, 1/3, 1/2) or a multiple (1, 2, 3, 4, 5, 10, 20) of the steps of a generation. The list also shows it in steps. Any value above 0 can be set in a file or with `--set`; a missing value counts as 1. With a period under 4 steps the Scenario tab and the headless runner warn. |

Water only matters when metabolism is on and creatures use the **Photosynthesis** action.

The first generation takes its mass from the total water (`size² × waterTotalPerCell`) before the first rain. If the initial population times the smallest mass at birth does not fit, `startRun()` refuses the settings with an error, and the Scenario tab disables **Update simulation** and **Restart** (see `simulation/water/checkWaterSettings.ts`).

#### Map

The map editor, at the end of the World section: obstacles and areas. See [Map editor](../user/map-editor.md).

### Generations

| UI label | Key | Allowed values | Startup | Notes |
|---|---|---|---|---|
| Initial population | `worldGenerationsData.initialPopulation` | integer, 1 – size² − 1 | 1000 | Number of creatures created in each generation. Each creature needs its own cell, and the world cannot be full. |
| Steps per generation | `worldControllerData.stepsPerGen` | integer ≥ 1 | 300 | Steps that make up one generation. |
| Metabolism | `worldGenerationsData.metabolismEnabled` | checkbox | `false` | When on, creatures gain mass by photosynthesis or by eating prey, and spend it every step and when they move, attack or reproduce; they die at 0. When off, mass never changes, so the Reproduction action never succeeds. See [Creatures → Mass and metabolism](../model/creatures.md#mass-and-metabolism). |
| Simulation type | `worldGenerationsData.simulationType` | `generational`, `continuous` | `generational` | Generational: selection and a new generation at the end of each one. Continuous: creatures carry on and a generation is only a time window (see [Continuous runs](../model/generations.md#continuous-runs)). |
| Maximum age (steps) | `worldGenerationsData.maxAge` | integer ≥ 1 | 1000 | A creature older than this dies. Each creature gets its own limit at birth, this value ± up to `BIRTH_VARIATION` (20%; saved with the creature), so creatures born together do not all die in the same step. In generational runs it only applies when it is shorter than *Steps per generation*, since creatures are replaced at the end of the generation. The Age sensor uses it only in continuous runs. |
| Population strategy | `worldGenerationsData.populationStrategy` | see [Population strategies](population-and-selection.md#population-strategies) | Asexual Random | Continuous runs use it only for generation 1. |
| Selection: filter | `worldGenerationsData.selectionMethod.filter` | see [Filters](population-and-selection.md#filters) | Inside Reproduction Area | Which creatures can survive. Generational runs only; hidden in continuous runs. |
| Selection: ranking | `worldGenerationsData.selectionMethod.ranking` | see [Rankings](population-and-selection.md#rankings) | No ranking | How those that pass the filter are sorted. With a ranking, only the first `SELECTION_TOP_SURVIVORS` survive. |

### Neural networks

| UI label | Key | Allowed values | Startup | Notes |
|---|---|---|---|---|
| Initial genome size | `worldGenerationsData.initialGenomeSize` | integer, 1 – max genome size | 4 | Number of genes in the random genomes of generation 1. Each gene is one connection in the brain. With the Stamina or BirthMass action enabled, they also get a gene of each. |
| Max genome size | `worldGenerationsData.maxGenomeSize` | integer ≥ initial genome size | 4 | Insertion mutations cannot grow a genome beyond this size. |
| Max neurons | `worldGenerationsData.maxNumberNeurons` | integer ≥ 1 | 1 | Number of internal (hidden) neurons a gene can point to. |

### Mutations

Every time a child is created from a parent, its genome is copied and may mutate.

| UI label | Key | Allowed values | Startup | Notes |
|---|---|---|---|---|
| Mutation mode | `worldGenerationsData.mutationMode` | `wholeGene`, `singleBit`, `singleHexDigit` | `wholeGene` | What a mutation changes in a randomly chosen gene: the whole gene, one of its 32 bits, or one of its 8 hexadecimal digits. |
| Mutation probability (0 - 1) | `worldGenerationsData.mutationProbability` | 0–1 | 0.05 | Chance that a child has one mutated gene. |
| Insertion/Deletion probability (0 - 1) | `worldGenerationsData.geneInsertionDeletionProbability` | 0–1 | 0.015 | Chance that a child gains or loses one gene. |
| — | `worldGenerationsData.deletionRatio` | 0–1 | 0.5 | Not in the UI. Share of insertion/deletion events that are deletions. |
| Radiation half-life (steps) | `worldGenerationsData.radiationHalfLife` | ≥ 1 | 100 | Steps for the radiation a pulse adds to fall to half. Files without it use 100. See [Radiation](../model/world.md#radiation). |
| Weight drift probability (0 - 1) | `worldGenerationsData.weightDriftProbability` | 0–1 | 0 | Chance that a child has the weight of one gene moved a small random step, without changing its connection. Trait genes do not drift. Files without it use 0. See [Mutation](../model/brain.md#mutation). |
| Weight drift step (0 - 8) | `worldGenerationsData.weightDriftStep` | 0–8 | 0.25 | Largest change of a weight drift, uniform between −step and +step. Weights go from −4 to 4. Files without it use 0.25. |
| Species weight threshold (0 = any change) | `worldGenerationsData.speciesWeightThreshold` | 0–8 | 0 | A child that differs from the genome of its parent's species only in weights, each by less than this, keeps the species. 0: any change of the genes starts a new species, as before. Files without it use 0. See [Species and weight drift](../model/brain.md#species-and-weight-drift). |

The mutation, insertion/deletion and weight drift probabilities are multiplied by the radiation of the parent's cell, which is 1 on maps without radiation areas and pulses.

To have large changes (genes that appear or disappear) together with gradual ones, raise **Insertion/Deletion probability** and **Max genome size** for the first, and **Weight drift probability** for the second, with a small step. Set **Mutation probability** to 0 if connections should never be rewired, and a **Species weight threshold** above 0 to keep the drifted children in their species.

### Sensors and actions

One checkbox for each [sensor](sensors-and-actions.md#sensors) (`worldGenerationsData.enabledSensors`) and each [action](sensors-and-actions.md#actions) (`worldGenerationsData.enabledActions`). At least one of each must stay enabled.

Below each enabled sensor and action, **Cost** is the mass a brain that reads that sensor, or is connected to that action, spends in every step it runs. It is saved in `worldControllerData.SENSOR_COSTS` or `ACTION_COSTS`, by name; a sensor or action without one costs 0, and a cost set to 0 is not saved. The Stamina and BirthMass actions have no cost, since their genes are not connections.

The startup scenario enables the first 10 sensors (positions, age, oscillator, random, speeds and border distances) and the six movement actions.

> **Changing sensors, actions or Max neurons during a run.** Genes point to sensors and actions by their position in the list of enabled items, and to neurons modulo Max neurons. **Update simulation** rewrites the genes of the living creatures (and the genomes the generation started with) for the new lists, so their brains stay the same; see [Changing the decoding during a run](sensors-and-actions.md#changing-the-decoding-during-a-run). Only two changes alter a brain: a gene whose sensor or action is disabled is deleted, and a neuron not below a lower Max neurons connects to another neuron. **Restart** starts from random genomes, so none of this applies.

## Simulation tab

Options of the running simulation. They apply at once (see [How changes are applied](#how-changes-are-applied)).

### Run

| UI label | Key | Allowed values | Startup | Notes |
|---|---|---|---|---|
| Simulation code | `worldControllerData.simCode` | 1–20 letters, digits, `-` or `_` | random, 3 characters | A name for the run, used in the names of saved files, GIFs and logs. A change renames the running simulation at once. **Restart** and the restart after an extinction keep a code you chose; otherwise they pick a new random code. A loaded file, setup or scenario keeps its code until the next restart. A restart with a fixed seed and no pending changes repeats the same simulation, so it keeps the code; changes applied with **Update simulation** since the run started count as changes, the Simulation tab options and logger options do not, unless the seed is changed to a different one. |
| Fixed seed, Seed | `worldControllerData.seed` | not set, or an integer from 0 to 4294967295 | not set | See [Random seed](#random-seed-worldcontrollerdata). Turning **Fixed seed** on fills in the seed of the running simulation, and **fix it**, next to the running seed, does the same later. Takes effect at the next **Restart**. |
| Restart when | `worldControllerData.restartWhen` | `extinct` (No creatures are alive), `noAnimals` (No animals are alive), `noLargeAnimals` (No large animals are alive) | `extinct` | When the run starts again from generation 1, after a one-second wait, as after an [extinction](../model/generations.md). Every criterion also restarts when no creature is alive. `noAnimals` restarts when no animal is alive at the start of a step (plants and `unknown` creatures may be left); `noLargeAnimals` when no large animal is. Each applies only once the run has had such animals (counted from its start, or from a loaded file), so a run without them is not restarted. Files without it restart only on extinction. Applies at once; it does not count as a change for the code of a restart with a fixed seed. **Automatic restarts**, next to it, counts the restarts the run made by itself (extinctions and this criterion) since the user last pressed **Restart** or loaded a simulation; it is not saved. |

### Display

| UI label | Key | Allowed values | Startup | Notes |
|---|---|---|---|---|
| Phenotype mode | `worldGenerationsData.phenotypeColorMode` | `genome` (Genome), `trophicLevel` (Trophic level), `greenPlants` (Green plants), `mobility` (Mobility), `genus` (Genus), `fitness` (Fitness) | `genome` | How creatures are coloured. `genome`: colour from the genome, so each species has its own colour. `trophicLevel`: green for plants, blue for small animals and red for large animals, with the shade taken from the genome. `greenPlants`: a shade of green for each plant species and a non-green colour for each species of any other genus, both from a hash of the genome, so related species do not look alike. `mobility`: green for plants, orange for animals whose brain has no connection to a movement action and blue for animals that have one, each species with its own shade of that colour taken from a hash of its species id ([list](sensors-and-actions.md#genus)). `genus`: one colour for each [genus](../model/creatures.md#genus-and-trophic-level), green for plants, orange for still small animals, blue for mobile small animals, purple for still large animals, red for mobile large animals and grey for `unknown`, each species with its own shade as in `mobility`. `fitness`: green for plants, blue for small animals, red for large animals and grey for `unknown`, with a shade for each creature from its **Fitness variable**. A change recolours the running creatures at once, also while paused. |
| Fitness variable | `worldGenerationsData.phenotypeMetric` | `food` (Food gained), `children` (Children), `stamina` (Stamina), `birthMass` (Mass at birth), `detectRadius` (Detect radius) | `food` | Only shown, and only used, in the `fitness` phenotype mode: what the shade of a creature means ([details](../user/settings-and-stats.md#fitness-phenotype-mode)). Older files have none and take `food`. |

## Control bar: speed controls

They open from the **Speed** button in the control bar. They change the running simulation immediately and are saved with the simulation. They are a viewer preference: Restart, loading a file or scenario, and **Update simulation** keep the values chosen in the control bar, and the values saved in a file are not used.

| Control | Key | Options | Startup | Effect |
|---|---|---|---|---|
| Pause between steps (ms) | `worldControllerData.pauseBetweenSteps` | 0, 10, 50, 200 | 10 | Wait after each batch of steps. |
| Pause between generations (ms) | `worldControllerData.pauseBetweenGenerations` | 0, 1000, 4000 | 0 | Wait at the end of each generation. |
| Immediate steps | `worldControllerData.immediateSteps` | 1, 20, 200 | 1 | Steps computed before the canvas is redrawn. Use 200 to run at full speed. Choosing 20 or 200 sets both pauses to 0. A batch of steps also ends after 30 ms, so when steps are slow (large worlds or populations) 20 and 200 run at the same speed. Compare them with **Steps per second** under the chart in the Simulation tab. |

## Not in the UI

The metabolism constants and the `constants` object are edited under **Constants**, at the end of the Scenario tab, one per line. The `LOG_*` constants there apply at once; the rest are applied with **Update simulation** or **Restart**. The other values of this section can only be changed by editing a saved simulation file and loading it again.

### Metabolism constants (`worldControllerData`)

Mass is only consumed when metabolism is enabled. The mass thresholds ("needs more than…") are always checked for reproduction, and only with metabolism for moving. Attacking has no mass threshold. The costs of moving, attacking and reproducing are multiples of birth mass. "Birth mass" means the creature's own mass at birth.

| Key | Startup | Meaning |
|---|---|---|
| `PHOTOSYNTHESIS_WATER_UPTAKE_PER_STEP` | 0.1 | Water a creature takes from its cell in one photosynthesis step, multiplied by the action's output. Only its photosynthesis [assimilation efficiency](../model/creatures.md#assimilation-efficiency) becomes mass; the rest goes to the cloud. Called `MASS_WATER_TO_MASS_PER_STEP` before; files with the old name load with it. |
| `MASS_AT_BIRTH_PLANT` | 1 | Birth mass of a plant. With the BirthMass action, the birth mass of a plant whose BirthMass gene has weight 0. |
| `MASS_AT_BIRTH_ATTACK_PLANT` | 3 | Birth mass of an animal. With the BirthMass action, the birth mass of an animal whose BirthMass gene has weight 0. |
| `MASS_MAX_MULTIPLE_MASS_AT_BIRT` | 5 | Maximum mass, as a multiple of birth mass. |
| `MASS_MIN_MULTIPLE_MASS_AT_BIRTH` | 0.1 | Minimum mass, as a multiple of the creature's own birth mass: a creature whose mass falls below it starves and dies out of mass (`basalConsumption`), and its remaining mass goes back to its cell. It applies to plants and animals, after any cost or bite. Without it a starving creature never died, since the basal consumption, a share of the mass, never takes the last of it. 0: a creature dies only when it has no mass left. Kept between 0 and 1; files saved without it take 0.1. |
| `BIRTH_VARIATION` | 0.2 | Each creature's own maximum age and birth mass are **Maximum age** and the birth mass of its genus (after the BirthMass gene) times two factors drawn at birth, independently, each between 1 − this and 1 + this, all values equally likely. With 0.2 a creature lives 800–1200 steps when **Maximum age** is 1000, and a plant is born with 0.8–1.2 when `MASS_AT_BIRTH_PLANT` is 1. Everything measured in birth masses (maximum mass, the mass needed to reproduce or move, the costs) follows the creature's own birth mass. 0: every creature gets the settings. Kept between 0 and 0.9. Files saved without it take 0.2; before it existed, maximum age varied by ±10% and birth mass did not vary. |
| `MASS_BASAL_CONSUMPTION_PER_MASS` | 0.01 | Basal consumption: a creature spends this × mass ^ `MASS_BASAL_EXPONENT` in every step, whether its brain runs or not, with the mass it has in that step. With the exponent at 1 it is a share of the mass (0.01: 1% per step). It is the upkeep of the body, so heavier creatures pay more, and it does not depend on the genes. Kept between 0 and 1; files saved without it take 0. It replaces `MASS_BASAL_CONSUMPTION_PER_BRAIN_SIZE` and `MASS_BASAL_CONSUMPTION_PER_BRAIN_PRIMARY`, a cost per gene: files saved with those get the share that makes a plant of *Initial genome size* genes, halfway between its birth mass and its maximum mass, pay what it paid before (see [Save format](../development/serialization.md)). |
| `MASS_BASAL_EXPONENT` | 1 | Exponent of the mass in the basal consumption. 1: proportional to mass. Below 1, heavier creatures spend less per unit of mass: 0.75 is Kleiber's law, where with a rate of 0.01 a creature of mass 15 pays 0.076 per step instead of 0.15, and one of mass 1 pays the same 0.01. Kept between 0 and 2; files saved without it take 1. |
| `SENSOR_COSTS` | `{}` | Mass spent in every step the brain runs for each sensor it reads, by sensor name, counted once however many genes read it. Set below each sensor in the Sensors section. A sensor without one costs 0. Without the Stamina action the brain runs every step. Files saved before format 4 also had a general `MASS_COST_PER_SENSOR` for the sensors without one: each enabled sensor without a cost gets it. |
| `ACTION_COSTS` | `{}` | Mass spent in every step the brain runs for each action it is connected to, by action name, counted once and whether the action fires or not. Set below each action in the Actions section. An action without one costs 0, and the Stamina, BirthMass, DetectRadius and OscillatorPeriod actions have none. Files saved before format 4 also had a general `MASS_COST_PER_ACTION`: each enabled action without a cost gets it. |
| `THINK_COST_PER_CONNECTION` | 0.002 | Mass spent in every step the brain runs for each connection of its network, after pruning: the work of running the network. Pruned genes and the Stamina, BirthMass, DetectRadius and OscillatorPeriod genes are not connections. Files saved without it take 0. |
| `SEARCH_COST_PER_CELL` | 0.0001 | Mass spent for each cell the searches of the brain read, in every step it runs: the prey search (prey sensors and MoveToPrey), the threat search (Threat and FleeOrChase) and the predator search (predator sensors), each made once per thought. A search goes ring by ring and stops at the first ring with a match, so it reads few cells when a match is near and up to (2R + 1)² − 1 when there is none (440 with a radius of 10). A brain that searches nothing pays nothing. Counted as thinking. Files saved without it take 0. See [Detection radius](sensors-and-actions.md#detection-radius). |
| `STAMINA_DEFAULT` | 1 | With the Stamina action enabled, the stamina of a genome without a Stamina gene: only creatures restored from a file saved without the action, or kept by *Update simulation*, since new genomes always get one. 1 thinks every step. Files saved without it take 1. |
| `STAMINA_MIN` | 0.05 | With the Stamina action enabled, the lowest stamina a Stamina gene can give, so that no brain stops running. Files saved without it take 0.05. |
| `STAMINA_MUTATION_STEP` | 0.05 | With the Stamina action enabled, the largest change of stamina, up or down, in one mutation of the Stamina gene. Files saved without it take 0.05. |
| `MASS_AT_BIRTH_GENE_RANGE` | 4 | With the BirthMass action enabled, the BirthMass gene multiplies the birth mass of plants or animals by a factor from 1 / this to this, on a log scale (weight 0: ×1). 1 or less: the gene changes nothing. Files saved without it take 4. See [BirthMass](sensors-and-actions.md#birthmass). |
| `MASS_AT_BIRTH_MUTATION_STEP` | 0.1 | With the BirthMass action enabled, one mutation of the BirthMass gene multiplies or divides the birth mass by at most 1 + this. Files saved without it take 0.1. |
| `DETECT_RADIUS_MUTATION_STEP` | 0.5 | With the DetectRadius action enabled, the largest change of the radius, up or down, in cells before rounding, in one mutation of the DetectRadius gene. Files saved without it take 0.5. See [DetectRadius](sensors-and-actions.md#detectradius). |
| `OSCILLATOR_PERIOD_GENE_RANGE` | 4 | With the OscillatorPeriod action enabled, the OscillatorPeriod gene multiplies the period of the Oscillator sensor (about 63 steps) by a factor from 1 / this to this, on a log scale (weight 0: ×1). With 4, periods from about 16 to about 251 steps. 1 or less: the gene changes nothing. Files saved without it take 4. See [OscillatorPeriod](sensors-and-actions.md#oscillatorperiod). |
| `OSCILLATOR_PERIOD_MUTATION_STEP` | 0.1 | With the OscillatorPeriod action enabled, one mutation of the OscillatorPeriod gene multiplies or divides the period by at most 1 + this. Files saved without it take 0.1. |
| `ANIMAL_LARGE_BIRTH_FACTOR` | 2 | An animal whose BirthMass gene multiplies its birth mass by at least this much is a **large animal**, otherwise small. Large animals eat only small animals, small ones plants and `unknown` creatures. Without the BirthMass action every animal is small; with this at 1 or less, every animal is large. Above `MASS_AT_BIRTH_GENE_RANGE` no gene can make an animal large. Files saved without it take 2. See [Creatures → Genus and trophic level](../model/creatures.md#genus-and-trophic-level). |
| `REPRODUCTION_MULTIPLE_MASS_AT_BIRTH` | 3 | A creature needs more than this multiple of its birth mass to reproduce (plus `REPRODUCTION_COST_PER_MASS_DO` with metabolism). |
| `REPRODUCTION_COST_PER_MASS_TRY` | 0.1 | Mass lost by a reproduction attempt that finds no free cell, as a multiple of birth mass. A creature without enough mass to reproduce does not try and loses nothing. |
| `REPRODUCTION_COST_PER_MASS_DO` | 0.25 | Mass lost by reproducing, as a multiple of birth mass. The parent also gives its birth mass to the child. |
| `REPRODUCTION_OFFSPRING_MAX_DISTANCE_PERCENT` | 4 | The child of the Reproduction action is born in a free cell at most this percentage of the world size from the parent (counting steps to any of the 8 neighbours), in the farthest ring that has one. The distance is rounded to whole cells and is at least 1 (only the 8 cells around, as before): 4 cells in a world of 100. The Scenario tab shows the cells it gives in the current world. Files saved without it take 4. See [Creatures → Reproduction](../model/creatures.md#reproduction). |
| `MOVE_MULTIPLE_MASS_AT_BIRTH` | 0 | A creature needs more than this multiple of its birth mass, plus `MOVE_COST_PER_MASS`, to move. |
| `MOVE_COST_PER_MASS` | 0.8 | Mass lost by every move attempt, also when the target cell is blocked, as a multiple of birth mass. A creature without enough mass to move does not try and loses nothing. Files saved before format 4 had it split in `MOVE_COST_PER_MASS_TRY` and `MOVE_COST_PER_MASS_DO`, always paid together: they load as their sum. |
| `ATTACK_COST_PER_MASS` | 0.007 | Mass lost by every attack, whether it bit or not, as a multiple of birth mass, like the other action costs: 0.021 for an animal born with 3. It is paid after the bite, so a creature at its maximum mass ends a little below it, and one lighter than the cost after its bite dies. Files saved before format 4 had `ATTACK_COST_PER_MASS_TRY`, an absolute mass: it loads divided by the animal birth mass, so attacks cost the same. Their `ATTACK_COST_PER_MASS_DO`, paid on top by a successful attack (0 in every bundled file), is dropped: to make eating cost more, lower the `prey` efficiency in `ASSIMILATION_EFFICIENCY`. |
| `ATTACK_MIN_PREY_MASS_FACTOR` | 2 | An attack fails unless the attacker weighs at least this many times the prey's mass. The prey and predator sensors, MoveToPrey and Threat skip creatures it rules out. |
| `ASSIMILATION_EFFICIENCY` | 1 for every trophic level and source | For each trophic level (`plant`, `animal_small`, `animal_large`), the share of what it takes that becomes mass: `photosynthesis` (of the water taken from its cell) and, for animals only, `prey` (of the prey eaten; plants never eat). The rest goes to the cloud. 0: the level takes nothing that way, so `animal_small: { photosynthesis: 0 }` stops small animals from photosynthesising. Kept between 0 and 1. A level or source missing, as in files saved without it, takes 1. Files saved before format 5 had one entry for animals, `attack_plant`, which loads as both animal entries. Edited under *Constants → Mass and metabolism*, one row per source with one value per trophic level. See [Creatures → Assimilation efficiency](../model/creatures.md#assimilation-efficiency). |
| `ACTION_ATTACK_OFFSET` | 0.6 | The minimum neuron output that triggers the Attack action. Files saved without it take the value of the old `ACTION_REPRODUCTION_OFFSET`, which the attacks used before. |

### Random seed (`worldControllerData`)

| Key | Startup | Meaning |
|---|---|---|
| `seed` | not set | Seed of the random generator. Set it to repeat a run: the same seed, settings and map give the same simulation (same code version and JavaScript engine). Not set: every run, **Restart** included, picks a new random seed. Set it in the Simulation tab with **Fixed seed**, or in the headless runner with `--seed`. Integer from 0 to 4294967295. |

Every random decision of the engine (mutations, placement, the Random sensor, random moves, shuffles) comes from one generator in [random.ts](../../simulation/helpers/random.ts). After an extinction the run restarts without reseeding, so with a fixed seed it does not die out the same way again.

A seed repeats a run only with the same version of the engine. Versions from before November 2026 drew more random numbers (to choose a neighbour cell and for the Random sensor), so a seeded run from one of them does not repeat in the current version: it gives a different run with the same statistical behaviour. A `.sim` file saved by those versions still loads, but from that point it continues differently.

### Run state (`worldControllerData`, `worldGenerationsData`)

The simulation writes these values itself so that a saved file can resume where it stopped. Do not edit them by hand.

`currentGen`, `currentStep`, `lastGenerationDuration`, `totalTime`, `runSeed` (the seed the run used), `rngState` (the random generator state), `lastCreatureIdCreated`, `lastCreatureCount`, `startCreatureCount`, `lastSurvivorsCount`, `lastFitnessMaxValue`, `lastSurvivalRate`. The counts and the rate leave out the copies of [fixed species](population-and-selection.md#fixed-species-every-strategy): `lastCreatureCount` is the creatures the last generation that ended started with, `startCreatureCount` those the current one started with (older files do not have it).

### Other constants (`constants`)

| Key | Startup | Meaning |
|---|---|---|
| `DETECT_RADIUS` | 10 | Radius, in cells, at which the prey and predator sensors, the Threat sensor and the MoveToPrey and FleeOrChase actions detect creatures of any kind, unless an obstacle is in the way. With the DetectRadius action, the largest radius its gene can give. Files saved with the old `DETECT_RADIUS_PLANTS`, a separate radius for plants, load with the larger of the two. See [Detection radius](sensors-and-actions.md#detection-radius). |
| `SELECTION_TOP_SURVIVORS` | 0.05 | Share of all the creatures at the end of the generation that a [ranking](population-and-selection.md#rankings) keeps, at least one. Shown as **Survivors (%)** next to the ranking in the Scenario tab. Files saved with its old name, `GREATEST_MASS_SELECTION_TOP_SURVIVORS`, or with the old share of their selection method, load with their value.
| `SELECTION_GENE_TRAIT` | `"Stamina"` | Trait gene that the Gene Trait ranking sorts by: `Stamina`, `BirthMass`, `DetectRadius` or `OscillatorPeriod`. Set under the ranking in the Scenario tab. Files without it, or with another value, take `Stamina`. |
| `SELECTION_GENE_TRAIT_ORDER` | `"highest"` | Whether Gene Trait keeps the `highest` or the `lowest` values. Files without it take `highest`. |
| `POPULATION_DEFAULT_SPECIES` | `[]` | List of `{name, genome, share, generation1, fixed, zone, mutates, locks, labId}`, the species of the scenario. `genome` is a list of genes as integers. `generation1` (optional, true if missing) makes it a species of generation 1 in the [Lab Species](population-and-selection.md#lab-species-defaultspeciespopulation) strategy, and `share` (optional, 1 if missing, at least 0) weighs how many creatures each one gets. `fixed` (optional, 0 to 100) makes it a [fixed species](population-and-selection.md#fixed-species-every-strategy): that percentage of every generation, with any strategy, is copies of it. `zone` (optional, an integer of at least 1) is the [spawn zone](population-and-selection.md#asexual-zone-asexualzonepopulation) where its creatures of generation 1 and its fixed copies are born; missing, or a number the map does not have, means any zone. `mutates` (optional, true if missing) set to `false` makes its creatures of generation 1 and all their descendants exact copies, never mutated. `locks` (optional, `{ "sensors": [...], "actions": [...] }` with sensor and action names) are the [locked sensors and actions](../user/lab.md#locking-sensors-and-actions): a mutation never takes from the genomes of its creatures of generation 1, its fixed copies and their descendants the last gene of one; names the scenario does not enable are ignored. `labId` (optional) links the entry to its species of the Lab tab, where the species are marked and their share and percentage are set; the list is not edited under *Constants*. Config files for the headless runner can write it by hand, without `labId`. |
| `LOG_SPECIES`, `LOG_CREATURES` | `true`, `false` | Files of the [log](log-file.md): species and creatures. They are changed in *Simulation → Log* or under *Constants*, and apply at once, like the other `LOG_*`. |
| `LOG_INCLUDE_DEAD` | `true` | The file of creatures also has the dead. |
| `LOG_EVERY_N_STEPS` | 0 | A recording also writes rows every this many steps; 0 only at the end of each generation. |
| `LOG_CREATURE_GENOME`, `LOG_SPECIES_CREATURE_LIST` | `false` | Extra columns: the genome of each creature, the living creatures of each species. |
| `LOG_LOCALE_STRING` | `es-ES` | Locale of the numbers of the log (decimal separator). |
| `LOG_MAX_ROWS` | 1,000,000 | A recording stops at this many rows. The constants of the old event logger (`LOG_ENABLED`, `LOG_CREATURE_ID`, `LOG_STEP_TOTALS`, `LOG_EVENTLOGGER_MAX_EVENTS`, `LOG_ALLOWED_EVENTS`, `LOG_LEVEL`) are dropped when a file is loaded. |
| `colors` | — | Colours of the map: reproduction, obstacle, rain and spawn areas. Any CSS color. They apply to every obstacle and area, so the `color` saved with each obstacle is no longer drawn. |
| `SIM_CODE_LENGTH` | 3 | Length of the generated simulation code. |
