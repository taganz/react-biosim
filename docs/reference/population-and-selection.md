# Population strategies and selection methods reference

A simulation runs in **generations**. Each generation lasts **Steps per generation** steps, and two pluggable pieces drive it:

1. At the **start** of a generation, the **population strategy** places creatures on the map. From generation 2 on, it uses the survivors of the previous generation as parents.
2. At the **end** of a generation, the **selection method** decides which creatures survive and become parents. It also computes the **fitness** value plotted in the fitness chart of the Simulation tab.

Both are chosen in **Scenario → Generations**. Options marked *(in dev)* in the UI are experimental.

This applies to **generational** runs. In [continuous runs](../model/generations.md#continuous-runs) the population strategy only creates generation 1, and there is no selection method.

## Population strategies

Source: [simulation/generations/population/](../../simulation/generations/population/). The UI label is listed first and the class name, which is also the value stored in saved files, in brackets.

### Asexual Random (`AsexualRandomPopulation`)

The classic model from David R. Miller's video.

- **Generation 1:** creates **Initial population** creatures with random genomes, in random free cells.
- **Next generations:** every survivor has at least one child, and extra children are shared out until the population reaches **Initial population**. A child is a copy of its parent's genome, with possible [mutations](parameters.md#mutations), placed in a random free cell.
- If there are more survivors than **Initial population**, a random subset of them has one child each.

### Asexual Zone (`AsexualZonePopulation`)

Works like Asexual Random, but places creatures inside the **spawn areas** of the map. If the map has no spawn area, it behaves exactly like Asexual Random.

- **Spawn zones:** every spawn area has a **zone number**, 1 or more (see the [map editor](../user/map-editor.md)). Areas with the same number are one zone. An area without a number (files saved before it) takes the lowest number not used yet, in drawing order, so a map of such areas has zones 1, 2, 3… in drawing order. The creatures of a zone are split among its areas in proportion to the cells each one covers.
- **Generation 1:** the **Initial population** is split among the spawn areas in proportion to the cells each one covers. With 300 creatures, an area of 200 cells and one of 100 get 200 and 100 creatures. The rounding goes to the areas with the largest remainders. A creature of a species with a zone (Lab Species, and the fixed copies) goes to that zone instead; the rest share all the areas.
- **Next generations:** the number of children per survivor is shared out as in Asexual Random, including when there are more survivors than **Initial population**. Each child is placed in the spawn zone its lineage started in: the one its parent was placed in, not the one it ended the generation near. So each zone keeps its own lineages, and a zone grows only if its creatures survive more often.
- A creature remembers the number of its zone (`spawnZone`, not saved in files), so reordering the areas does not move lineages. If a parent has none, because the file was loaded, or its zone is no longer on the map after **Update simulation**, its children go to the zone of the area that covers its cell, or else to the one whose centre is nearest.
- A spawn area that is too small for its creatures grows around its centre, as with a single area.

### Lab Species (`DefaultSpeciesPopulation`)

It was called *Default Species*; saved files keep the class name. Works like Asexual Zone, but generation 1 starts from given genomes instead of random ones. Use it to start a run from species that evolved in another run.

- **Generation 1:** the genomes come from the species of `constants.POPULATION_DEFAULT_SPECIES` marked for generation 1 (`generation1`, true when missing). Each one gets a number of creatures in proportion to its `share` (optional, 1 if missing; 0 gives it none; if every share is 0 they count as equal). The rounding goes to the largest remainders, ties to the species higher in the list: with 10 creatures and 3 species of equal share they get 4, 3 and 3, and with shares 3, 1 and 1, 6, 2 and 2. The species are spread evenly in the order creatures are created, so they mix in every spawn area; with equal shares creature *i* gets species *i* mod *n*. The genomes are copied without mutation, and placed as in Asexual Zone (in the spawn areas by size, or at random). A species with a `zone` (a zone number of the map) is born in the areas of that zone, split among them by size; the species without one, or with a number the map does not have, share all the areas. With the Stamina action enabled, a genome without a Stamina gene gets one, as any genome does. With an empty list, generation 1 gets random genomes, as in Asexual Zone.
- **Next generations:** the same as Asexual Zone. The children of a species marked not to mutate (`mutates: false`, **Mutates** unticked in the Lab) are exact copies of their parent, and so are theirs: the creatures of generation 1 of that species carry the mark (`Creature.mutates`, saved in `.sim` files), every descendant inherits it, and their genomes never mutate, whatever the mutation probabilities and the radiation. This also holds for children born during a generation with the Reproduction action, and in continuous runs. In the same way, the [locks](../user/lab.md#locking-sensors-and-actions) of a species (`locks`) go to its creatures of generation 1 and its fixed copies and are inherited (`Creature.locks`): their mutations never take the last gene of a locked sensor or action. The species still competes: the selection method decides how many of its creatures survive, so its number goes up or down.
- Genes refer to sensors and actions by their position among the enabled ones (see [gene encoding](sensors-and-actions.md#gene-encoding)). A genome copied from another run means the same only if the same sensors and actions are enabled.

The species of generation 1 are chosen in the [Lab](../user/lab.md#species-of-the-scenario): tick **Generation 1 · Lab Species** on a species there, give it a **Share**, and untick **Mutates** if its lineage must not change. The Scenario tab keeps a copy of the marked species in `POPULATION_DEFAULT_SPECIES`, which is what `.sim` files, config files and the [headless runner](../user/headless-runner.md) read. Each entry has the `labId` of its lab species, and the lab is the source: renaming or editing a marked species in the lab changes its entry, with its genes rewritten for the sensors, actions and Max neurons the Scenario tab enables (genes of a sensor or action it does not enable are left out, and the lab warns and offers **Enable in the scenario**). Entries without a lab species (a file from another browser, a config file) are added to the lab, marked, when they are loaded; an entry with the same genes as a lab species is linked to it instead. While this strategy is selected, the Scenario tab says which species are marked and how many creatures each gets, with a button that opens the Lab tab. Changes take effect with **Restart**.

### Fixed species (every strategy)

Any population strategy can have **fixed species**: species of `constants.POPULATION_DEFAULT_SPECIES` with a `fixed` percentage (0 to 100; marked **Fixed species · all generations** in the [Lab](../user/lab.md#species-of-the-scenario)). Every generation, the first one included, has `fixed`% of **Initial population** as copies of each one, whatever the selection method kept. The strategy makes the rest (`WorldGenerations.strategyPopulation`), as it would make a whole generation: with 100 creatures and a fixed species at 20%, Asexual Random makes 80 children of the survivors, and Lab Species shares 80 among its species of generation 1. The fixed copies are added after them by `WorldGenerations` (`simulation/generations/population/fixedSpecies.ts`):

- copied without mutation and born like generation 1: no parent, a root species;
- mixed in the order they are created and placed in the spawn areas by size, or at random without any, whatever the strategy; those of a species with a `zone` go to the areas of that zone;
- counted with the rounding of `share`; if the percentages add up to more than 100, the whole population is fixed copies, shared in proportion to them, and nothing evolves.

The fixed copies are marked (`Creature.fixedCopy`, saved in `.sim` files) and stay out of the evolution:

- **Never survivors, never parents.** Selection methods choose among `WorldGenerations.selectableCreatures`, which leaves them out, so they take no place in a top share either. Their species comes back every generation anyway.
- **Left out of the survival rate.** The survivors of the control bar, the stats of each generation (`survivorCount`, `startingPopulation`) and the fitness without a ranking count only the creatures the strategy made.
- **Not enough to go on.** If no creature made by the strategy survives (only fixed copies, or nobody), the strategy makes nobody and the next generation is left empty, so the run restarts as after an extinction, as without fixed species. The exception is fixed species that take the whole population: then every generation is only fixed copies.

A species can be fixed and in generation 1 of Lab Species at the same time: in generation 1 it then gets its fixed copies plus its share of the rest. In a continuous run only generation 1 is created, so the fixed copies are only in it; their children are ordinary creatures.

## Selection methods

Source: [simulation/generations/selection/](../../simulation/generations/selection/).

A selection method has two parts, chosen separately, and any filter goes with any ranking:

1. The **filter** says which creatures *can* survive.
2. The **ranking** sorts those that pass and keeps the first ones. The number kept is a share (`SELECTION_TOP_SURVIVORS`, **Survivors (%)** in the Scenario tab, 5% by default) of **all** the creatures in the world at the end of the generation, not of those that pass; at least one. If fewer pass, all of them survive. With *No ranking* there is no share: every creature that passes survives.

"All the creatures" leaves out the [fixed copies](#fixed-species-every-strategy), and the creatures that died during the generation, which are no longer in the world.

### Filters

| UI label | Name | Who can survive |
|---|---|---|
| Alive at the End | `AliveFilter` | Every living creature at the last step, wherever it is. Without metabolism nobody starves, so nearly everybody passes. |
| Inside Reproduction Area | `ReproductionAreaFilter` | Living creatures standing inside a **reproduction area** at the last step. |
| Born During the Generation | `BornFilter` | Living creatures born during the generation, with the **Reproduction** action. The water is not reset between generations. Needs metabolism: without it no creature can reproduce. |

With metabolism, the creatures that do not get enough water or food starve before the last step, so few may reach the area alive and the run can keep going extinct and restarting. The Scenario tab warns about *Inside Reproduction Area* with metabolism on, but allows it.

### Rankings

Ties are broken at random. The fitness value is that of the best survivor, unless the table says otherwise.

| UI label | Name | Ranks by | Fitness value (fitness chart) |
|---|---|---|---|
| No ranking | `NoRanking` | Nothing: all those that pass the filter survive. | Survival rate: survivors ÷ creatures the generation started with × 100, both without [fixed copies](#fixed-species-every-strategy) |
| Random | `RandomRanking` | Chance, whatever the genes. The share of each genome changes only by chance: [genetic drift](../user/classroom-drift-page.md). | Survival rate |
| Greatest Distance *(in dev)* | `GreatestDistanceRanking` | The [distance index](../model/creatures.md#distance-index). | Distance index |
| Goal Distance | `GoalDistanceRanking` | The [progress to the goal](../model/creatures.md#progress-to-the-goal), the **reproduction areas**, counted in steps along free cells, around the obstacles, so it measures the progress in a maze. | Progress, in steps |
| Greatest Mass | `GreatestMassRanking` | Mass. Animals only. | Mass |
| Photosynthesis | `PhotosynthesisRanking` | The mass gained from photosynthesis (`waterFromPhotosynthesis`). **\*** | Mass gained |
| Plant Mass Eaten | `PlantMassEatenRanking` | The mass gained eating plants (`waterFromPlants`). **\*** | Mass gained |
| Animal Mass Eaten | `AnimalMassEatenRanking` | The mass gained eating other animals (`waterFromAnimals`), which rewards predators. **\*** | Mass gained |
| Prey Caught | `PreyCaughtRanking` | The animals killed (`animalKillCount`), and those with the same kills by how close they end to a living creature they can eat (diagonal steps count as 1), so a pack that does not hunt yet is still pushed towards its prey. Meant for hunters among fixed prey: without metabolism every attack kills at the first bite. | The animals killed in the generation by all the creatures that evolve, except those that died |
| Hunting Efficiency | `HuntingEfficiencyRanking` | Animals killed ÷ attacks (`animalKillCount / attackCount`). One lucky bite would give 100%, so those with fewer than 3 kills (`HUNTING_EFFICIENCY_MIN_KILLS`) come after the rest, ranked as in Prey Caught. Attack only fires with a prey within reach, so an attack that does not kill leaves the prey alive: the hunter was nearly full, or full. Without metabolism every attack kills and it ranks by kills. | Best efficiency, in %; 0 if no creature reached 3 kills |
| Energy Efficiency | `EnergyEfficiencyRanking` | Mass gained ÷ mass spent. Gained: photosynthesis, plants and animals eaten. Spent: basal consumption, thinking, moving and attacking, but not reproduction, which is where the gain goes. If every cost is 0, the mass spent counts as 1% of the birth mass. **\*** | Best efficiency, in %: above 100 the creature gained more than it spent |
| Most Children | `MostChildrenRanking` | The children had with the **Reproduction** action (`childrenCount`): the biological fitness. It keeps the most fertile parents, while the filter *Born During the Generation* keeps the children. **\*** | Children |
| Gene Trait | `GeneTraitRanking` | The value of one [trait gene](sensors-and-actions.md) (`SELECTION_GENE_TRAIT`): **Stamina** (`brain.stamina`, 0–1), **Mass at birth** (`massAtBirth`, which the BirthMass gene multiplies, with the birth variation), **Detect radius** (`brain.detectRadius`, cells) or **Oscillator period** (`brain.oscillatorPeriod`, steps), the highest or the lowest first (`SELECTION_GENE_TRAIT_ORDER`). Without the trait's action every creature has the same value, so the survivors are random; the Scenario tab warns about it. | Value of the best survivor: the largest, or the smallest with *lowest* |
| Simplest Brain | `SimplestBrainRanking` | The connections the brain computes per step, the fewest first: the connections of the final network × stamina. Combine it with a filter that is a task, such as *Inside Reproduction Area* with the creatures born outside it (Asexual Zone with a spawn area), or with metabolism; otherwise the brains that do nothing win. | Connections per step of the best survivor. **Lower is better**, so `--target` and `--stall` of the headless runner do not suit it |

**\*** Creatures with a value of 0 never survive, and the value is 0 for everybody without metabolism. If no creature that passes the filter has a value, there are no survivors.

With Goal Distance, a creature that touches the goal and walks away keeps the progress it made: what counts is the closest it got, not where it ends. On a map without a reproduction area, or for creatures born where the goal cannot be reached, the progress is always 0 and the survivors are picked at random. With the filter *Inside Reproduction Area* every candidate has already reached the goal, so the ranking only compares how far each one started; the Scenario tab warns about it.

Each generation also keeps how many creatures passed the filter (`filterPassedCount`). With a ranking, the survivors are nearly always the same share, so this number is what tells whether the population is learning the task of the filter.

### Selection methods of older files

Up to version 0.9.11 there was a single list, and the class name was saved. Files, config files of the headless runner and `--set` still accept those names, which are translated when they are read ([legacySelection.ts](../../simulation/serialization/legacySelection.ts)):

| Old name | Filter | Ranking |
|---|---|---|
| `InsideReproductionAreaSelection` | `ReproductionAreaFilter` | `NoRanking` |
| `AliveSelection` | `AliveFilter` | `NoRanking` |
| `ReproductionSelection` | `BornFilter` | `NoRanking` |
| `SimplestBrainSelection` | `ReproductionAreaFilter`, or `AliveFilter` if the map has no reproduction area | `SimplestBrainRanking` |
| Any other `…Selection` | `AliveFilter` | The same name ending in `Ranking` |

The shares that some methods had of their own become `SELECTION_TOP_SURVIVORS` when their method is the selected one, and are dropped otherwise: `GREATEST_DISTANCE_SELECTION_TOP_SURVIVORS`, `GOAL_DISTANCE_SELECTION_TOP_SURVIVORS` (0.05 when missing) and `RANDOM_SELECTION_SURVIVORS` (0.5 when missing). The share is now always rounded down, so Random can keep one creature fewer than before. The fitness of the old *Reproduction* method was the number of survivors; now it is the survival rate, which can be above 100%.

The old **Continuous** strategy and selection method were replaced by the *Continuous* simulation type. Files with the old selection method load as continuous runs.

### Removed strategies

*Random Fixed Genera* (`RandomFixedGenePopulation`), which built generation 1 from random genomes of a trophic level picked with the probabilities of `POPULATION_DEFAULT_GENUS`, and *Plants and Animals* (`PlantHerbivorePopulation`), 80% plants and 20% animals where only the animals evolved, were removed in version 0.3.0, together with `POPULATION_DEFAULT_GENUS`: generation 1 is now made of the species marked in the Lab, with Lab Species, where plants and animals get the share each one is given. Files that use either strategy, or the old *Continuous* strategy, are refused when loaded, with a message that says why.

## Combinations that work

| Goal | Population strategy | Selection: filter + ranking |
|---|---|---|
| Learn to reach a zone (as in the video) | Asexual Random or Asexual Zone | Inside Reproduction Area, no ranking |
| Learn to travel far | Asexual Random | Alive at the End + Greatest Distance |
| Learn to get through a maze | Asexual Zone (start in a spawn area) | Alive at the End + Goal Distance, with a reproduction area at the exit |
| Plants and animals | Lab Species, with plant and animal species marked in the Lab | Alive at the End + Greatest Mass |
| Survive with little water or food (for example plants under strips of rain, [public/drought-strips.sim](../../public/drought-strips.sim)) | Asexual Random, metabolism on | Alive at the End, no ranking |
| Train hunters to catch prey that do not evolve ([experiments/hunt-build.ts](../../experiments/hunt-build.ts)) | Lab Species: the hunters in generation 1 (large animals), the prey as a [fixed species](#fixed-species-every-strategy), each in its own spawn zone | Alive at the End + Prey Caught, without metabolism |
| Train hunters that waste few attacks ([experiments/hunt-efficiency-build.ts](../../experiments/hunt-efficiency-build.ts), results in [its notes](../../experiments/hunt-efficiency-notes.md)) | Lab Species: the hunters in generation 1, prey and plants as fixed species | Alive at the End + Hunting Efficiency, metabolism on, with costs low enough to reach the last step and a low `MASS_MAX_MULTIPLE_MASS_AT_BIRT` (1.5), so that hunters get full |
| Plants that make the most of little water | Asexual Random, metabolism on | Alive at the End + Photosynthesis or Energy Efficiency |
| Reach a zone with as few connections as possible | Asexual Zone, with a spawn area away from the reproduction area | Inside Reproduction Area + Simplest Brain |
| Open-ended, no generations | Continuous simulation type, any strategy for generation 1 | — |

## Adding a new strategy, filter or ranking

See [Extending the simulator](../development/extending.md#add-a-population-strategy-a-filter-or-a-ranking).

## Known issues

None at the moment.
