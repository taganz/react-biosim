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
- **Generation 1:** the **Initial population** is split among the spawn areas in proportion to the cells each one covers. With 300 creatures, an area of 200 cells and one of 100 get 200 and 100 creatures. The rounding goes to the areas with the largest remainders. A creature of a species with a zone (Default Species, and the fixed copies) goes to that zone instead; the rest share all the areas.
- **Next generations:** the number of children per survivor is shared out as in Asexual Random, including when there are more survivors than **Initial population**. Each child is placed in the spawn zone its lineage started in: the one its parent was placed in, not the one it ended the generation near. So each zone keeps its own lineages, and a zone grows only if its creatures survive more often.
- A creature remembers the number of its zone (`spawnZone`, not saved in files), so reordering the areas does not move lineages. If a parent has none, because the file was loaded, or its zone is no longer on the map after **Update simulation**, its children go to the zone of the area that covers its cell, or else to the one whose centre is nearest.
- A spawn area that is too small for its creatures grows around its centre, as with a single area.

### Default Species (`DefaultSpeciesPopulation`)

Works like Asexual Zone, but generation 1 starts from given genomes instead of random ones. Use it to start a run from species that evolved in another run.

- **Generation 1:** the genomes come from the species of `constants.POPULATION_DEFAULT_SPECIES` marked for generation 1 (`generation1`, true when missing). Each one gets a number of creatures in proportion to its `share` (optional, 1 if missing; 0 gives it none; if every share is 0 they count as equal). The rounding goes to the largest remainders, ties to the species higher in the list: with 10 creatures and 3 species of equal share they get 4, 3 and 3, and with shares 3, 1 and 1, 6, 2 and 2. The species are spread evenly in the order creatures are created, so they mix in every spawn area; with equal shares creature *i* gets species *i* mod *n*. The genomes are copied without mutation, and placed as in Asexual Zone (in the spawn areas by size, or at random). A species with a `zone` (a zone number of the map) is born in the areas of that zone, split among them by size; the species without one, or with a number the map does not have, share all the areas. With the Stamina action enabled, a genome without a Stamina gene gets one, as any genome does. With an empty list, generation 1 gets random genomes, as in Asexual Zone.
- **Next generations:** the same as Asexual Zone.
- Genes refer to sensors and actions by their position among the enabled ones (see [gene encoding](sensors-and-actions.md#gene-encoding)). A genome copied from another run means the same only if the same sensors and actions are enabled.

The species of generation 1 are chosen in the [Lab](../user/lab.md#species-of-the-scenario): tick **Default species · generation 1** on a species there and give it a **Share**. The Scenario tab keeps a copy of the marked species in `POPULATION_DEFAULT_SPECIES`, which is what `.sim` files, config files and the [headless runner](../user/headless-runner.md) read. Each entry has the `labId` of its lab species, and the lab is the source: renaming or editing a marked species in the lab changes its entry, with its genes rewritten for the sensors, actions and Max neurons the Scenario tab enables (genes of a sensor or action it does not enable are left out, and the lab warns and offers **Enable in the scenario**). Entries without a lab species (a file from another browser, a config file) are added to the lab, marked, when they are loaded; an entry with the same genes as a lab species is linked to it instead. While this strategy is selected, the Scenario tab says which species are marked and how many creatures each gets, with a button that opens the Lab tab. Changes take effect with **Restart**.

### Random Fixed Genera (`RandomFixedGenePopulation`)

- **Generation 1:** for each creature, picks a trophic level at random using the probabilities in `constants.POPULATION_DEFAULT_GENUS`: `plant`, `animal_small` or `animal_large` (see [Creatures → Genus and trophic level](../model/creatures.md#genus-and-trophic-level)). It then builds a genome of **Initial genome size** genes for it: one gene to the action that defines a plant or an animal plus random compatible genes. A large animal also gets a BirthMass gene with a random weight that makes it large (a factor between `ANIMAL_LARGE_BIRTH_FACTOR` and `MASS_AT_BIRTH_GENE_RANGE`); without the BirthMass action, or with a range below that factor, it is built as a small animal. Whether an animal is still or mobile depends on its random genes.
- **Next generations:** every survivor has `ceil(initial population ÷ survivors)` children, so the population can end up slightly above the target.

When you choose this strategy in the Scenario tab and the current list is empty or missing (the startup scenario and the bundled scenarios have none), the default list (`DEFAULT_GENUS_PROBABILITIES` in `constantsDefault.ts`) is copied into the settings: plant 0.7, animal_small 0.3. The list is saved with the simulation. The main action of each trophic level with a probability above 0 is also enabled (see below).

While this strategy is selected, the Scenario tab shows the list under **Genera of generation 1**: one row per trophic level (plant, small animal, large animal) with its probability, the actions its main genes use, and the share of generation 1 it will get. Levels are picked in list order, so if the probabilities add up to less than 1 the last one in the list gets the rest, and if they add up to more, those later in the list get less. It warns when the total is not 1 or the list is empty. It also warns, on the row of each level that gets creatures, when the enabled sensors and actions cannot build its genome: no enabled sensor is compatible with it, its main action is off, (with more than one gene) no enabled action is compatible with it, or, for large animals, BirthMass is off or `MASS_AT_BIRTH_GENE_RANGE` is below `ANIMAL_LARGE_BIRTH_FACTOR`. Raising a level above 0 enables its main action, Reproduction and metabolism, as choosing the strategy does, and BirthMass for large animals. Changes take effect with **Restart**.

### Plants and Animals (`PlantHerbivorePopulation`) *(in dev)*

A predator–prey experiment. Use it with the Greatest Mass selection method.

- Every generation is 80% plants and 20% animals.
- **Generation 1:** both groups are built from their trophic level: plants and small animals.
- **Next generations:** animals are children of the surviving animals, of any size. Plants are created again from scratch, so only animals evolve.

Choosing Random Fixed Genera or Plants and Animals in the Scenario tab enables the main action of every trophic level the strategy creates, because a creature of that level cannot be built without it: **Photosynthesis** for plants, **Attack** for animals, and **BirthMass** too for large animals. **Reproduction** is enabled too, since every creature needs it. It also turns **metabolism** on, since those actions only change mass when it is on. Other actions stay as they were, and you can still turn any of this off afterwards.

### Fixed species (every strategy)

Any population strategy can have **fixed species**: species of `constants.POPULATION_DEFAULT_SPECIES` with a `fixed` percentage (0 to 100; marked **Fixed species · all generations** in the [Lab](../user/lab.md#species-of-the-scenario)). Every generation, the first one included, has `fixed`% of **Initial population** as copies of each one, whatever the selection method kept. The strategy makes the rest (`WorldGenerations.strategyPopulation`), as it would make a whole generation: with 100 creatures and a fixed species at 20%, Asexual Random makes 80 children of the survivors, Plants and Animals splits 80 into 20% animals and 80% plants, and Default Species shares 80 among its species of generation 1. The fixed copies are added after them by `WorldGenerations` (`simulation/generations/population/fixedSpecies.ts`):

- copied without mutation and born like generation 1: no parent, a root species;
- mixed in the order they are created and placed in the spawn areas by size, or at random without any, whatever the strategy; those of a species with a `zone` go to the areas of that zone;
- counted with the rounding of `share`; if the percentages add up to more than 100, the whole population is fixed copies, shared in proportion to them, and nothing evolves.

The fixed copies are marked (`Creature.fixedCopy`, saved in `.sim` files) and stay out of the evolution:

- **Never survivors, never parents.** Selection methods choose among `WorldGenerations.selectableCreatures`, which leaves them out, so they take no place in a top share either. Their species comes back every generation anyway.
- **Left out of the survival rate.** The survivors of the control bar, the stats of each generation (`survivorCount`, `startingPopulation`) and the fitness of Inside Reproduction Area count only the creatures the strategy made.
- **Not enough to go on.** If no creature made by the strategy survives (only fixed copies, or nobody), the strategy makes nobody and the next generation is left empty, so the run restarts as after an extinction, as without fixed species. The exception is fixed species that take the whole population: then every generation is only fixed copies.

A species can be fixed and in generation 1 of Default Species at the same time: in generation 1 it then gets its fixed copies plus its share of the rest. In a continuous run only generation 1 is created, so the fixed copies are only in it; their children are ordinary creatures.

## Selection methods

Source: [simulation/generations/selection/](../../simulation/generations/selection/).

| UI label | Class | Who survives | Fitness value (fitness chart) |
|---|---|---|---|
| Inside Reproduction Area | `InsideReproductionAreaSelection` | Living creatures standing inside a **reproduction area** when the generation ends. | Survival rate: survivors ÷ creatures the generation started with × 100, both without [fixed copies](#fixed-species-every-strategy) |
| Greatest Distance *(in dev)* | `GreatestDistanceSelection` | The 5% of living creatures with the highest [distance index](../model/creatures.md#distance-index) (`GREATEST_DISTANCE_SELECTION_TOP_SURVIVORS`), and at least one. Ties, such as the many creatures at 0 in the first generations, are broken at random. | Largest distance covered |
| Goal Distance | `GoalDistanceSelection` | The 5% of living creatures with the most [progress to the goal](../model/creatures.md#progress-to-the-goal) (`GOAL_DISTANCE_SELECTION_TOP_SURVIVORS`), and at least one. The goal is the **reproduction areas**, and the distance is counted in steps along free cells, around the obstacles, so it measures the progress in a maze. Ties are broken at random. | Largest progress to the goal, in steps |
| Greatest Mass *(in dev)* | `GreatestMassSelection` | Animals only, ranked by mass. The number kept is 5% of **all** creatures (`SELECTION_TOP_SURVIVORS`). With no animals left there are no survivors. | Largest mass |
| Plant Mass Eaten | `PlantMassEatenSelection` | Living creatures ranked by the mass they gained eating plants (`waterFromPlants`, up to their maximum mass). Creatures that ate no plant are never kept. The number kept is 5% of **all** creatures (`SELECTION_TOP_SURVIVORS`), at least one; ties are broken at random. | Largest plant mass eaten |
| Animal Mass Eaten | `AnimalMassEatenSelection` | Living creatures ranked by the mass they gained eating other animals (`waterFromAnimals`, up to their maximum mass), which rewards predators. Creatures that ate no animal are never kept, so if no creature catches prey there are no survivors. The number kept is 5% of **all** creatures (`SELECTION_TOP_SURVIVORS`), at least one; ties are broken at random. | Largest animal mass eaten |
| Reproduction *(in dev)* | `ReproductionSelection` | Living creatures that were born during the generation. | Number of survivors |

*Inside Reproduction Area* cannot be chosen with metabolism on. It ignores mass, and with the default metabolism constants most creatures starve before the last step, so the run keeps going extinct and restarting. Turning metabolism on while it is selected switches to *Reproduction*. A file loaded with both shows a warning under the selector.

With Goal Distance, a creature that touches the goal and walks away keeps the progress it made: what counts is the closest it got, not where it ends. On a map without a reproduction area, or for creatures born where the goal cannot be reached, the progress is always 0 and the survivors are picked at random.

With Reproduction, creatures reproduce during the generation with the **Reproduction** action, instead of only at the end, and the water is not reset between generations.

The old **Continuous** strategy and selection method were replaced by the *Continuous* simulation type. Files that use them load as continuous runs.

## Combinations that work

| Goal | Population strategy | Selection method |
|---|---|---|
| Learn to reach a zone (as in the video) | Asexual Random or Asexual Zone | Inside Reproduction Area |
| Learn to travel far | Asexual Random | Greatest Distance |
| Learn to get through a maze | Asexual Zone (start in a spawn area) | Goal Distance, with a reproduction area at the exit |
| Plants and animals | Plants and Animals | Greatest Mass |
| Open-ended, no generations | Continuous simulation type, any strategy for generation 1 | — |

## Adding a new strategy or method

1. Create a class that implements [PopulationStrategy](../../simulation/generations/population/PopulationStrategy.ts) or [SelectionMethod](../../simulation/generations/selection/SelectionMethod.ts).
2. Register it in [populationStrategyOptions.ts](../../simulation/generations/population/populationStrategyOptions.ts) or [selectionMethodOptions.ts](../../simulation/generations/selection/selectionMethodOptions.ts). Add it both to the options list, which feeds the UI dropdown, and to the map, which is used to load saved files. The `name` field must match the map key.

## Known issues

- **Plants and Animals ignores survivors that are not animals** and logs a warning in the console. Only Greatest Mass selects animals alone; with other methods the surviving plants are dropped, and if no animal survives the next generation has only plants.
- **Random Fixed Genera** depends on `POPULATION_DEFAULT_GENUS`. It is filled with the default list only when the strategy is chosen in the Scenario tab, so a file saved with this strategy and an empty list still starts with no trophic level to pick from, until you give one a probability under **Genera of generation 1**.
- **Random Fixed Genera writes broken genes when a trophic level cannot be built.** If no enabled sensor is compatible with it, or its main action is off, the random pick finds nothing and the gene gets id 127. The brain wraps that id around the number of sensors or actions, so the gene ends up wired to an arbitrary one and the creature may not have the genus it was built for. The Scenario tab warns about it under **Genera of generation 1**, but does not stop the run.
