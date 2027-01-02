# Changelog

The version of the app is the `version` of `package.json`. It is written in the files the app saves (`appVersion` in `.sim` files and in species files), so a file tells which version made it, and importing species from an older version warns that their brains may behave differently.

When to raise it:

- **Minor** (0.1.0 → 0.2.0): a change to what a genome does, so the same species would behave differently. For example: the range or meaning of a sensor, what an action does or what it costs, energy, mass, metabolism, reproduction or death, or how genes are decoded into a network.
- **Patch** (0.1.0 → 0.1.1): fixes and interface changes that leave every brain as it was. Not every patch needs an entry here.
- **Major**: only if files of older versions stop making sense.

Raise it with `npm version minor --no-git-tag-version` (or `patch`), and add an entry at the top of this page in the same commit. A test (`__tests__/appVersion.test.ts`) checks that the first entry is the version of `package.json`.

Each entry lists what changes for brains and species first, then the rest.

## 0.10.2

- **New chart, *Phase space***, in *Simulation → Evolution*: one population against another (plants, small animals, large animals or all the animals) in runs with metabolism, to see whether they settle, cycle or collapse. See [Phase space](user/settings-and-stats.md#phase-space). The engine, brains and species are unchanged.

## 0.10.1

- **Magnifier**: a button in the control bar opens a floating panel with part of the world enlarged. It follows the selected creature or stays where you put it. It shows the shape of each kind of creature, the direction of its last move, its mass and its attacks, and has **Slow motion** and **One step**. See [Look closer](user/getting-started.md#look-closer-the-magnifier). The engine, brains and species are unchanged.

## 0.10.0

- **Obstacles block the sight.** The prey and predator sensors, Threat, MoveToPrey and FleeOrChase no longer detect a creature behind an obstacle; they take the closest one in sight. Before, they saw through walls. Species behave differently on maps with obstacles, and seeded runs on them do not repeat older ones; maps without obstacles are unchanged. See [Detection radius](reference/sensors-and-actions.md#detection-radius).
- **Files saved before June 2024 with the old Touch sensor load with the brains they had.** Touch becomes TouchNorth, TouchEast, TouchSouth and TouchWest, the four values it had. Before, loading dropped it, and the genes read other sensors. `public/test.sim` and `public/mapa complicat.sim` are such files. Other files and species are unchanged.
- The scripts in `experiments/` that wrote a broken gene for weight +4 (`predator-prey-build.ts`, `threat-build.ts`, `forage-phase2-build.ts`) are fixed, and their configs `predator-prey*.json` and `threat.json` are built again, so they do not repeat the runs made with the old ones.
- The title of the browser tab follows the chosen language in the simulator, the gallery and the headless launcher.

## 0.9.14

- **New phenotype mode, *Fitness*** (`fitness`), in *Simulation → Phenotype mode*: the hue of a creature is its trophic level and its shade, from pale to intense, how it does in a variable chosen below (`phenotypeMetric`): food gained (the default), children, Stamina, mass at birth or detect radius. The legend under the world gives the scale of each level. See [Phenotype mode](user/settings-and-stats.md#fitness-phenotype-mode). Older versions of the app cannot draw a file saved in this mode. The engine, brains and species are unchanged.

## 0.9.13

- **The last four classroom pages in Catalan**: `/ca/aula/competencia`, `/ca/aula/especies`, `/ca/aula/deriva` and `/ca/aula/genes`. Every classroom page is now in Spanish, English and Catalan. The engine, brains and species are unchanged.

## 0.9.12

- **The selection method is now a filter and a ranking**, chosen separately in the Scenario tab. The filter says which creatures can survive (*Alive at the End*, *Inside Reproduction Area* or *Born During the Generation*, the old *Reproduction*) and the ranking which of them do (*No ranking*, *Random*, *Greatest Distance*…), so they can be combined: for example, the most energy efficient among those that reach the area. See [Selection methods](reference/population-and-selection.md#selection-methods). Brains and species are unchanged.
- One share for every ranking, **Survivors (%)** (`SELECTION_TOP_SURVIVORS`), replaces `GREATEST_DISTANCE_SELECTION_TOP_SURVIVORS`, `GOAL_DISTANCE_SELECTION_TOP_SURVIVORS` and `RANDOM_SELECTION_SURVIVORS`.
- *Inside Reproduction Area* can be used with metabolism, with a warning.
- New chart **Passed the filter**, and column `filterPassedCount` in the `generations.csv` of the headless runner.
- Save format 8. Older files, and config files with the old names, still load; older versions of the app cannot open the new files.

## 0.9.11

- **A home for the classroom pages at `/aula`** (`/en/aula`, `/ca/aula`): a card for each experiment, in the format of the gallery. The ecosystem page that was at `/aula` is now at `/aula/ecosistema`, and every experiment links back to the home. See [Classroom page](user/classroom-page.md). The engine, brains and species are unchanged.

## 0.9.10

- **Five new selection methods**, which rank the creatures by counters they already kept: *Most Children* (`MostChildrenSelection`), *Energy Efficiency* (`EnergyEfficiencySelection`), *Hunting Efficiency* (`HuntingEfficiencySelection`), *Photosynthesis* (`PhotosynthesisSelection`) and *Simplest Brain* (`SimplestBrainSelection`). Each keeps `SELECTION_TOP_SURVIVORS` of all creatures. See [Selection methods](reference/population-and-selection.md#selection-methods). Brains and species are unchanged.

## 0.9.9

- **New classroom page, `/aula/competencia` (*¿Pueden vivir juntas? La competencia*), in English at `/en/aula/competencia`.** Two species, blue and orange, compete for a food strip with room for fewer than there are. With the same food and faster blue ones the orange ones disappear (competitive exclusion); with different food both stay. See [Classroom page about competition](user/classroom-competition-page.md). The engine, brains and species are unchanged.

## 0.9.8

- **New classroom page, `/aula/especies` (*¿Cómo nace una especie?*), in English at `/en/aula/especies`.** One species in a world split in two halves, with or without a mountain between them, and with the same or different safe zones on each side. With the mountain the two halves stop sharing genes; without it the children mix and they stay alike. See [Classroom page about speciation](user/classroom-speciation-page.md). The engine, brains and species are unchanged.

## 0.9.7

- **New classroom page, `/aula/genes` (*De los genes al comportamiento*), in English at `/en/aula/genes`.** The student writes up to three genes as rules (*si siento… entonces… con fuerza…*), sees their code and the brain they build, mutates them, and runs 30 copies in a challenge: go right, go to a corner, or stay in the middle strip. See [Classroom page about genes and behaviour](user/classroom-genes-page.md). The engine, brains and species are unchanged.

## 0.9.6

- **New classroom page, `/aula/deriva` (*¿Azar o selección? La deriva genética*), in English at `/en/aula/deriva`.** A population of four colours that never mutate, of 20, 100 or 1000 creatures; the children come from half of them drawn at random, or from those in a safe zone. Drawn at random, a small population soon keeps only one colour, a different one each time, and a large one keeps all four; with the safe zone the red ones always win. See [Classroom page about genetic drift](user/classroom-drift-page.md).
- **New selection method, *Random* (`RandomSelection`).** Half of the living creatures (`RANDOM_SELECTION_SURVIVORS`), drawn at random, survive, whatever their genes: genetic drift. See [Selection methods](reference/population-and-selection.md#selection-methods). Brains and species are unchanged.

## 0.9.5

- **The app is in English, Spanish and Catalan.** A **Language** selector in the control bar changes the simulator, and the browser remembers the choice; the first visit takes the browser's language. The gallery (`/galeria`) and the headless launcher (`/headless`) follow the same choice and have the same selector. The demo scenarios have their names in each language (`translations` in `scenarios.json`). Sensor and action names, species names and saved files stay in English. See [Getting started](user/getting-started.md#language) and [Known issues](known-issues.md#translations). Brains, species and the engine are unchanged.
- **Classroom pages in Catalan**, at `/ca/aula`, `/ca/aula/poblaciones`, `/ca/aula/oasis`, `/ca/aula/seleccion` and `/ca/aula/laberinto`. Each page links to the other two languages.
- **New rain type, *Sine* (`rainTypeSine`).** It rains the same on every cell, but the amount rises and falls as a sine wave, from nothing to twice the uniform rain, with the same water on average. Its period, **Rain period** (`waterData.rainSinePeriod`, 1 by default), is a fraction or a multiple of the steps of a generation. See [World](model/world.md#water). The other rain types, brains and species are unchanged, and files without the setting load with a period of 1.
- **New selection method, *Gene Trait* (`GeneTraitSelection`).** The living creatures with the highest or the lowest value of a trait gene survive, as many as `SELECTION_TOP_SURVIVORS` of all creatures: Stamina, Mass at birth, Detect radius or Oscillator period, chosen under the selector (new constants `SELECTION_GENE_TRAIT` and `SELECTION_GENE_TRAIT_ORDER`). Its fitness is the value of the best survivor. Brains and species are unchanged. See [Selection methods](reference/population-and-selection.md#selection-methods).
- **New selection method, Prey Caught (`PreyCaughtSelection`).** The creatures that killed the most animals are the parents, as many as `SELECTION_TOP_SURVIVORS` of the creatures that evolve; ties, such as no kills at all, go to those that end closest to a prey. The fitness is the prey caught by all of them in the generation. It is meant for a pack of hunters that evolves among prey that do not (a fixed species); [experiments/hunt-build.ts](../experiments/hunt-build.ts) builds such a run. See [Population and selection](reference/population-and-selection.md#selection-methods). Brains and species are unchanged.

## 0.9.4

- **New page, `/galeria` (*Galería de simulaciones*).** Tested simulations, each with a thumbnail, a title and a sentence on the index, and a page of its own: the world with Reanudar / Pausa and four speeds, buttons to jump to later stages of the same run, its goal, its initial conditions (read from its file), how it develops, and a button that opens it in the simulator. The first one is a stand-in. See [Simulation gallery](user/gallery.md). The engine, brains and species are unchanged.

## 0.9.3

- **New selection method, *Alive at the End* (`AliveSelection`).** Every creature still alive at the last step of the generation survives, wherever it is, and its fitness is the survival rate. Unlike *Inside Reproduction Area* it can be used with metabolism, where the creatures that do not get enough water or food die before the end. Brains and species are unchanged. See [Selection methods](reference/population-and-selection.md#selection-methods).
- **New scenario, [public/drought-strips.sim](../public/drought-strips.sim).** Only plants, born at random in ten strips with less and less rain; the ones alive at the end are the parents. Over the generations they survive in drier strips. See [experiments/drought-strips-notes.md](../experiments/drought-strips-notes.md).

## 0.9.2

- **New classroom page, `/aula/oasis` (*Desierto y oasis*), in English at `/en/aula/oasis`.** The food chain of `/aula` in a desert where it only rains on the oases: one large oasis, the same area broken into four small ones, or one small one, and a drought button that shrinks the oases during the run. The world shows the water of the cells, so the oases are blue and the desert grey; with four oases a line says how many still have each kind. See [Classroom page about deserts and oases](user/classroom-oasis-page.md). The page gives plants an upkeep (a cost on Photosynthesis) and a shorter seed distance in its own runs only; the engine, the scenario file of `/aula`, brains and species are unchanged.

## 0.9.1

- **Loading a run with fixed species no longer lets their copies breed.** A `.sim` file saved during a run, loaded in the app or resumed with the headless runner (`--resume`), rebuilt its fixed copies as ordinary creatures: they could be chosen as parents, so their species spread and could take over the population (for example, fixed carnivores ate the herbivores within two generations). They now stay marked, as in the run that saved the file. A hot change of the running simulation keeps each creature's spawn zone too. Brains and species are unchanged, and runs that are not loaded from a file repeat as before.

## 0.9.0

- **Locked sensors and actions.** In the Lab editor, each sensor and action under **Parts** has a lock. A locked one is never taken from the genome by a mutation: a point mutation (whole gene, single bit or hex digit) that would leave no gene reading that sensor or driving that action is dropped, and a deletion never picks the last such gene. Weight drift, insertions and the other genes mutate as before. The locks belong to the lab species: they go to its entry of `POPULATION_DEFAULT_SPECIES` (`locks: { sensors, actions }`, by name), so its creatures of generation 1 and its fixed copies get them, and so do creatures placed from the Lab. Every descendant inherits them (`Creature.locks`, saved with each creature). The genome is protected, not the brain built from it: a locked sensor whose genes lead to a neuron with no way to an action is still pruned. Species without locks mutate as before, and seeded runs without locks repeat as before. See [Locking sensors and actions](user/lab.md#locking-sensors-and-actions).

## 0.8.6

- **The headless runner stops at a target or when it stalls.** New options `--metric` (fitness or survival), `--target`, `--window`, `--stall` and `--stall-gain`, also as `stopWhen` in a config file; the statuses `reached` and `stalled`, and a `stop` entry in `summary.json`. See [Stopping at a target](user/headless-runner.md#stopping-at-a-target-or-when-it-stalls).
- **Headless launcher page, `/headless`.** The runner in the browser: a form with its options, several seeds at once in Web Workers, a chart of the metric, and the files of each seed, with a button that opens `final.sim` in the simulator. See [Headless launcher](user/headless-launcher.md). The engine is unchanged, so are brains and species.

## 0.8.5

- **`/aula/seleccion` has two more phases: mutations and a climate change.** A *Mutaciones* option (*Ninguna*, *Normales*, *Muchas*) sets the mutation rate, and during a run a *Cambio climático* button moves the safe zone to the other side without starting again; the chart marks the generation of the change. Two more activities and the teacher sheets cover them. See [Classroom pages about evolution](user/classroom-evolution-pages.md). The engine is unchanged, so are brains and species.

## 0.8.4

- **New classroom page, `/aula/poblaciones` (*¿Cuántos caben?*), in English at `/en/aula/poblaciones`.** The ecosystem of `/aula` without carnivores, starting from a few plants, shows a J curve, then an S curve that levels off at the carrying capacity K, which the student marks on the chart; the rain sets K. With herbivores and no predators the herbivores overshoot and crash. See [Classroom page about population growth](user/classroom-growth-page.md). The engine and the scenario file of `/aula` are unchanged, so are brains and species.

## 0.8.3

- **Rectangles and ellipses that reach the right or bottom edge cover the last column or row.** A relative object was turned into cells by rounding its position and its size down separately, so one whose both had a fraction ended a cell short: on a 64-cell world, an area at x 0.85 with width 0.15 covered columns 54 to 62, not 63. Now its edges are rounded, from x and from x + width. Brains and species are unchanged, but some saved maps cover a column or row more than before (always one that was drawn as covered), so a seeded run of such a map does not repeat an older one exactly. The classroom evolution pages no longer make those rectangles wider.

## 0.8.2

- **Saved files keep the view options.** *Files → Save* also saves **Show objects**, **Show water**, **Show radiation in cells**, **Show mutations** and **Show bitten plants** with its colour (`viewOptions`), in full saves and in setups, and loading the file sets them again. Files without them leave the options as they are. Brains and species are unchanged.
- **Bitten plants are marked in grey.** The outline of **Show bitten plants** is grey by default instead of red, so it does not stand out, and a colour square next to the checkbox changes it.

## 0.8.1

- **Bitten plants are marked on the world.** A red outline, fading out over 20 steps, goes around every plant an animal has just bitten, and around every cell where it ate a whole plant (*Simulation* tab → **Show bitten plants**, on by default). It is drawn above the world, so saved images and GIFs leave it out. Brains and species are unchanged.

## 0.8.0

- **OscillatorPeriod action: the period of the Oscillator is in the genome.** A new trait action, like BirthMass: the weight of its gene multiplies the period of the creature's Oscillator sensor (about 63 steps) by a factor from 1 / `OSCILLATOR_PERIOD_GENE_RANGE` to `OSCILLATOR_PERIOD_GENE_RANGE` (4 by default: about 16 to 251 steps), and a mutation multiplies or divides it by at most 1 + `OSCILLATOR_PERIOD_MUTATION_STEP` (0.1). With the action enabled every genome has one such gene; generation 1 gets random periods, other genomes the usual one. The wave still follows the step of the world. The action is disabled by default, and without it the Oscillator is exactly as before, so brains, species and seeded runs are unchanged. Enabling it changes the number of enabled actions, as any action does.
- The Lab, the creature panel, the species notes and the species comparison show the period; the Scenario tab has the two new settings under *Oscillator period gene*.

## 0.7.0

- **It rains every step in generational runs too.** Until now a generational run rained once, between generations, right after the first rain, so the cells got all their water at the start of the generation and plants could only drain it. Now every step rains `1 ÷ steps per generation` of **Rain max per cell**, before the creatures act, as continuous runs already did. A generation gets the same rain at most, but spread over its steps, so plants keep getting water while they live. Seeded generational runs with rain no longer repeat their results, and scenarios tuned for the old rain may need more **Initial water per cell**.
- The **Water** chart shows the rain of every step in all runs, with the vertical lines at the first rains. The Scenario tab no longer warns when **Rain max per cell** is above **Total water (per cell)**.

## 0.6.0

- **A cloud with too little water shares what it has.** Until now, a rain that the cloud could not pay in full (**Rain max per cell** × cells) did not fall at all. Now it falls scaled down to the water in the cloud, with the same pattern; only an empty cloud does not rain. This applies to the rain between generations and to the rain of every step in continuous runs. Plants get water in dry worlds where they got none before, so seeded runs whose cloud ran short no longer repeat their results.
- The log column `rainMissed`, the dashed red lines of the **Water** chart and the warning of the Scenario tab now count the rains that fell short.

## 0.5.1

- **Population and Water charts** show a step as the generation and the step inside it, with the step since the run started in brackets, both under the mouse and in the last count above the chart. Brains and species are unchanged.

## 0.5.0

- **A plant and an animal share a cell.** Each cell has a place for a plant (or an `unknown` creature) and one for an animal. An animal walks over plants and is blocked only by obstacles and other animals; a plant grows under an animal. The touch sensors follow movement: for an animal, a cell with only a plant is free. The Reproduction action looks for a cell free for the parent's kind, so an animal's child can be born on a plant and a plant's under an animal; a child whose mutation changed its kind is not born if its place is taken.
- **Eating the plant underneath.** Attack bites first the plant under the attacker, if it can eat it, and otherwise a neighbour as before. The prey search (prey sensors, MoveToPrey, Threat, FleeOrChase) sees that plant at distance 0: PreyDistance 0, PreyProximity 1, the direction sensors 0, and MoveToPrey adds no urge. It is not counted in `SEARCH_COST_PER_CELL`.
- Generation 1, the children of a new generation and loaded generations are still placed one per empty cell. Seeded runs with plants and animals no longer repeat the results they gave before.
- **The world** draws an animal over the plant of its cell, hiding it. Clicking such a cell selects the animal, and clicking it again the plant. The Cell view lists both. Placing a creature replaces only the creature of its kind.

## 0.4.0

- **Weight drift.** A new kind of mutation moves the weight of one gene a small random step without changing its connection (Scenario tab, *Mutations*: **Weight drift probability** and **Weight drift step**). Trait genes do not drift. Together with insertions and deletions, a scenario can have genes that appear or disappear and weights that change gradually. The probability is multiplied by the radiation like the others. It is 0 in files without it, so they behave as before, and with 0 seeded runs repeat as before.
- **Species weight threshold.** Each species keeps a reference genome, the genes of the creature that started it. With a threshold above 0, a child that differs from it only in weights, each by less than the threshold, keeps its parent's species; once the drift adds up past the threshold the lineage becomes a new species. 0, the value of files without it, keeps the old rule: any change is a new species. The Population tab and the species rows of the log show the reference genome, and the colour of every creature comes from it, so a species keeps one colour.
- **Saved files** keep the genes of a creature that differs from the genes of its species (`genes` in the creature). The `genes` of a species are its reference genome.
- The log's `SETTING` rows add `weightDriftProbability`, `weightDriftStep` and `speciesWeightThreshold`.

## 0.3.0

- **Species that do not mutate.** A species marked for generation 1 in the Lab has a **Mutates** box, ticked by default. Unticked (`mutates: false` in `POPULATION_DEFAULT_SPECIES`), its creatures of generation 1 and all their descendants are exact copies of their parent, in later generations, in children born during a generation with the Reproduction action, and in continuous runs, whatever the mutation probabilities and the radiation. The mark is inherited and saved with each creature (`mutates: false`). Species without the mark mutate as before.
- **Two population strategies removed.** *Plants and Animals* (`PlantHerbivorePopulation`) and *Random Fixed Genera* (`RandomFixedGenePopulation`) are gone, and with them the constant `POPULATION_DEFAULT_GENUS` and the *Genera of generation 1* box. Generation 1 now comes from the species marked in the Lab. Files that use either strategy, or the old *Continuous* strategy, are refused with a message that says why. The bundled `plants_2024_05_19.sim` and `test.sim`, which had the old Continuous strategy, now use Asexual Random.
- **Default Species is now called Lab Species.** Saved files keep its class name, `DefaultSpeciesPopulation`. The Lab mark is now **Generation 1 · Lab Species**.
- **Mutation rings.** In continuous runs a yellow ring grows from every creature born with a mutated genome (*Simulation* tab → **Show mutations**, on by default). It is drawn above the world, so saved images and GIFs leave it out.

## 0.2.2

No change to what genomes do.

- **Animal Mass Eaten selection.** A new selection method keeps the living creatures that gained the most mass eating other animals, as many as 5% of all creatures. It is the predator counterpart of *Plant Mass Eaten*.

## 0.2.1

No change to what genomes do.

- **Numbered spawn zones.** Every spawn area has a zone number (`zone`, saved with the area); areas with the same number are one zone. Areas of older files take numbers by drawing order, so they place creatures as before.
- **A zone for each species of the scenario.** An entry of `POPULATION_DEFAULT_SPECIES` can have a `zone`: its creatures of generation 1 (Default Species) and its fixed copies are born in that zone. Without one they share all the areas, as before.
- **Lineages remember the zone number**, not the position of the area, so reordering spawn areas no longer moves them. The `spawnZone` column of the log is now that number, from 1.
- **Map editor:** a spawn area has a **Spawn zone** field, and its number is drawn on the area, in the editor and on the world.
- **Lab:** a marked species has a **Spawn zone** list, with warnings for a zone the map does not have and for a zone with more creatures than cells. In a continuous run the **Fixed species** mark is hidden, and kept.

## 0.2.0

- **A starving creature dies.** Below `MASS_MIN_MULTIPLE_MASS_AT_BIRTH × birth mass` (new setting, 0.1; files saved without it take 0.1) a creature dies out of mass (`basalConsumption`), and a bite that leaves its prey below that minimum kills it (`attacked`). Since the basal consumption became a share of the mass it never took the last of it, so an animal that did not eat lost mass until it was too light to move and stayed on its cell until it died of age. Plants and animals that used to linger at a few percent of their birth mass now die and free their cell; set the minimum to 0 for the old behaviour.
- **The speed sensors are centred on 0.** `HorizontalSpeed` and `VerticalSpeed` give −1, 0 and +1 for the last move, instead of biosim4's 0, 0.5 and 1, where a creature standing still read 0.5, a hidden bias. Genomes that read them behave differently (see [Changes to the biosim4 model](model/README.md#changes-to-the-biosim4-model)).

## 0.1.0

The first numbered version. Files saved before it have no `appVersion`, and species files start recording it with this version. Older files are treated as 0.1.0 or earlier.
