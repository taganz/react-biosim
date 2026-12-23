# Known issues and to-do

This is a hobby project, built for fun and to learn new technologies. Expect some rough edges.

## Known bugs

Checked against the code in October 2026. Each item links to the page that explains it.

### Simulation

| Bug | Effect | Details |
|---|---|---|
| **Reproduction never succeeds without metabolism** | It needs more than 3 × birth mass, and without metabolism mass never changes. | [Creatures](model/creatures.md#reproduction) |
| **Nothing lowers health** | The health areas, the only thing that changed it, became rain areas, so health stays at its maximum and no creature dies of it. | [Creatures](model/creatures.md) |
| **Files saved before October 2026 resume with young creatures and full cells** | They have no creature `age` and no `cellWater`. Every creature starts again at age 0 and every cell gets the first rain, so the first resumed generations of a continuous run have few deaths. Save the run again to get a file with both. | [Save format](development/serialization.md) |
| **An older sample file does not match its genomes** | Genes address sensors by position in the enabled list, so a file whose list changed after its creatures evolved runs different brains. `public/test.sim` and `public/mapa complicat.sim` list the removed `Touch` and `Pain` sensors, which loading ignores. | [Sensors and actions](reference/sensors-and-actions.md) |
| **Experiment scripts write a broken gene for weight +4** | `experiments/predator-prey-build.ts`, `threat-build.ts` and `forage-phase2-build.ts` encode a gene as `(weight + 4) × 8192` without keeping it in 16 bits: weight +4 gives 65536, which adds 1 to the action id and leaves weight −4. In `predator-prey.json` the gene `Threat → FleeOrChase (+4)` becomes `Threat → BirthMass (−4)`, so its herbivores and carnivores did not flee or chase, and were born with ×0.25 mass. The results in `experiments/predator-prey-notes.md` and the threat experiment come from those brains. `encodeGene()` in `simulation/creature/brain/genomeEditing.ts` encodes correctly. | [Sensors and actions](reference/sensors-and-actions.md#gene-encoding) |

### User interface

| Bug | Effect | Details |
|---|---|---|
| **The control bar is wider than some windows** | In Spanish, in windows of 390, 800, 1024 and 1265 px, the buttons on the right are cut off and the page scrolls sideways. | `components/simulation/controlbar/ControlBar.tsx` |

### Translations

The simulator, the gallery and the headless launcher are in English, Spanish and Catalan (see [Getting started](user/getting-started.md#language)). Some texts stay in English in every language:

- The names of sensors and actions, the names of species, and the setting names of the Constants section and of the log columns.
- Messages written by the engine: the reasons a file cannot be loaded, the problems the genome editor finds with a connection, and the warnings of the headless runner.
- The log analysis page (`/log-analysis.html`), the command-line runner, the files the app writes, and this documentation.
- The title of the browser tab of the simulator and of the launcher. The gallery's are in Spanish.

The classroom pages `/aula/competencia`, `/aula/especies`, `/aula/deriva` and `/aula/genes` are only in Spanish and English: in Catalan their links are left out of the classroom menu, and their language links do not offer Catalan.

The pages are drawn in English first and switch to the chosen language as soon as they load, so the English texts show for a moment. Status messages already on screen keep the language they were written in until they are replaced.

### Older reports, not re-checked

- Tabs not refreshing on a simulation restart.
- A `removeCreature` error on restart.

## To be completed

- During the simulation
  - "Radiation" button to force an extra level of mutation
- Predator–prey model
  - Continuous simulation of plants and animals
  - Log and plot accumulated biomass and grid water per generation
  - Genus evolution graph
  - Fitness values for continuous simulation
- Other
  - Remove the Google Analytics and Clarity tags

## Done

These items were on the old list, or found while writing these docs, and are now fixed:

- In windows of 1024 to 1279 px the explanations of the Simulation tab were squeezed into a column a few letters wide, and the names of the tabs did not fit in Spanish: both followed the width of the window, not that of the panel.
- Loading a `.sim` file saved during a run with fixed species (or resuming it with the headless runner) lost the mark of the fixed copies: the file kept it, but rebuilding the creatures in the world did not copy it. The copies became ordinary creatures that could be parents, so a fixed predator could take over and wipe out its prey a generation or two after loading. They now stay fixed copies (version 0.9.1).
- A starving creature never died: since the basal consumption became a share of the mass it never brought the mass to 0, and a creature died only at 0, so an animal that did not eat stayed on its cell, too light to move, until it died of age. A creature now starves below `MASS_MIN_MULTIPLE_MASS_AT_BIRTH × birth mass` (0.1), and a bite that leaves its prey below it kills it (version 0.2.0).
- The predator sensors produced no value: PredatorDistance and PredatorDirection were never computed, so a brain that read them computed `NaN`. They are now **PredatorProximity** (in the place of PredatorDistance) and **PredatorNorth**, **PredatorEast**, **PredatorSouth** and **PredatorWest** (at the end of the table), with their own search for the closest creature that can eat this one. Files with PredatorDistance load it as PredatorProximity; genes that read PredatorDirection are deleted (save format 7).
- The **Pain** sensor is gone: since nothing lowers health it was always 0, so genes that read it did nothing. Files that enabled it load with their genes rewritten for the list without it (save format 7), and only the brains with a gene from Pain change.
- The brain's cost followed its CPU time only in part: the prey and threat searches, about 60 % of the time with hunters, cost nothing, and with `SENSOR_COSTS` and `ACTION_COSTS` empty a lower stamina saved nothing. Two thinking costs follow the work now: `SEARCH_COST_PER_CELL`, for each cell a search reads, and `THINK_COST_PER_CONNECTION`, for each connection of the network. Files saved without them take 0, so their runs repeat. The separate radius for plants, `DETECT_RADIUS_PLANTS`, is gone: one `DETECT_RADIUS` applies to every kind, and files with both keep the larger one, so seeded runs of files whose two radii differ no longer repeat their results: the 8DN and FR2 demos (and EY9 and HD3 in `public/2026_11/`) had 3 for plants and 8 for animals and now detect both within 8; KB5 had 10 and 8 and now detects both within 10. The new **DetectRadius** action puts each creature's radius in its genome.
- An attack killed its prey even when the attacker was at its maximum mass, which took nothing and returned the prey's mass to its cell. An attack is now a **bite**: it takes from the prey what the attacker lacks to reach its maximum mass (room / prey efficiency), and the prey dies only if it is left without mass. The cost of the attack is paid after the bite, so an attacker no longer dies of the cost before eating. Creatures count bites apart from kills (`plantBites`, `animalBites`, `avgPlantBites`, `avgAnimalBites` in the log), and what predators took (`takenByPredator`) is now a loss in the mass balance, so a prey's balance ends at 0 when a bite kills it. Seeded runs with animals no longer repeat the results they gave before.
- The genus is now worked out from what the brain does: `plant`, or an animal that is small or large (by its BirthMass gene, against `ANIMAL_LARGE_BIRTH_FACTOR`) and still or mobile (by whether it is connected to a movement action). Each genus belongs to a trophic level, and the diet is fixed by level: small animals eat plants and `unknown` creatures, large animals eat only small animals, and no creature eats its own level. `ATTACK_SAME_GENUS` is gone, so animals no longer eat animals unless some of them are large: `experiments/threat.json` and the `public/threat test.sim` it built need rebuilding with large animals. Without the BirthMass action every animal is small and eats as before, so seeded runs without `ATTACK_SAME_GENUS` repeat their results. Logs get a `trophicLevel` column, and the animal counts are split into small and large.
- The prey sensors and MoveToPrey looked for the prey genus only: an animal saw every plant, even one too heavy to eat, and never another animal it could eat with `ATTACK_SAME_GENUS`; plants and `unknown` creatures saw the closest creature of any genus. A prey is now what Attack can eat now, as for the Threat sensor. Seeded runs that read prey sensors or use MoveToPrey no longer repeat the results they gave before.
- The prey sensors and MoveToPrey never saw the last row and column of the world: the prey search clamped its area to `size − 1` and then used it as an exclusive end, so a prey at `x = size − 1` or `y = size − 1` was not detected. Both ends are now inclusive. Seeded runs whose animals hunt near those edges no longer repeat the results they gave before.
- **Restart** or loading a scenario or `.sim` file with the simulation paused set it running again at once, and so did the restart after an extinction when paused during its one-second wait. They now keep the pause, with the new world on the map. **Update simulation** while paused ran one step before pausing again; it now runs none. The time of the first generation after a restart or a load also counted the time since the previous generation started.
- The thinking cost had two levels: a general `MASS_COST_PER_SENSOR` and `MASS_COST_PER_ACTION`, and a cost of each sensor and action that replaced it. Only the costs of each sensor and action remain; files with a general cost give it to every enabled sensor and action without one.
- The attack cost, `ATTACK_COST_PER_MASS_TRY`, was an absolute mass while moving and reproducing cost multiples of birth mass. It is now `ATTACK_COST_PER_MASS`, a multiple of birth mass too, and files load with the same cost. `ATTACK_COST_PER_MASS_DO`, an extra cost of a successful attack that was always 0, is gone.
- Moving could leave a creature with no mass: the threshold to move counted only `MOVE_COST_PER_MASS_DO`, but every attempt paid `MOVE_COST_PER_MASS_TRY` too. The two costs, always paid together, are now one `MOVE_COST_PER_MASS` (their sum), and the threshold counts all of it.
- The genus `attack_plant` is now called **animal** everywhere it is shown (it was *herbivore*), since with `ATTACK_SAME_GENUS` it also eats other animals. The population strategy keeps its saved name, `PlantHerbivorePopulation`, and is shown as *Plants and Animals*. The food a creature eats is split by the prey's genus, from plants and from other animals, in the mass balance of a creature and of a species and in the log (`waterFromPlants`, `waterFromAnimals`, `massFromPlants`, `massFromAnimals`, `avgFromPlants`, `avgFromAnimals` replace the columns that ended in `FromPrey`). Kills are split the same way: *Kills of plants* and *Kills of animals*, and the log columns `plantKills`, `animalKills`, `avgPlantKills` and `avgAnimalKills` replace `kills` and `avgKills`.
- AttackPlant and AttackAnimal did the same: the target was any neighbour of another genus light enough to eat, so their only difference was the genus they gave, and carnivores could eat plants and be eaten by animals. They are now one **Attack** action, and the carnivore genus is gone. Files saved with them are migrated (save format 3), with their genes rewritten so they drive the same actions; former carnivores load as animals. The headless runner no longer writes `nextAttackAnimals`.
- `public/test.sim` and `public/sim H8U generation 176_small_for_test.sim` list the old `Attack` action, which loading ignored, so their brains had one action fewer than when they were saved. Attack is back in the same position, so they run the brains they were saved with.
- The log was redone and moved to *Simulation → Log*: tables of species and creatures with every relevant value, for all of them or the ones marked in Population, as a snapshot or recorded every generation, with a settings file. The event log of *Tools → Logger* is gone. Species are now lineages with a unique id (genome and parent species), also in the Population tab.
- *Asexual Zone* used only the first spawn area, and placed children in random cells when there were more survivors than Initial population. It now splits generation 1 among all spawn areas by size, and places each child in its parent's spawn area.
- **Update simulation** with other enabled sensors, actions or Max neurons rewired every living brain, because genes are decoded by position and modulo. The genes are now rewritten so the brains stay the same.
- Ticking or unticking a sensor or action, or changing Max neurons, in the Scenario tab left the species of generation 1 of *Default Species* and the plant genes with their old genes, so they got other brains. The **+** of *Top species in the loaded file* added the genes of the file unchanged even when the draft enabled other sensors or actions. Both are now rewritten for the draft. Each rewrite starts from the genes before the first one, so the values typed in between in Max neurons (12 over 3 goes through 1) no longer fold neurons.

- Loading a setup or a scenario from Start gave the run a new random simulation code instead of the one in the file.
- A simulation code applied with **Update simulation** was replaced by a random one at the next **Restart** or restart after an extinction.
- Saving a simulation without its creatures: **Save → Setup only** saves the setup.
- **Update simulation** after loading a file set the stats history back to the one in the file. Loading a file without stats kept the history of the previous run.
- **Save to file** can leave out the stats history.
- **Save** can save only the setup (settings and map). A setup loaded with **Load .sim file**, was resumed with no creatures; it now starts a new run from generation 1.
- **Save to file** also put the whole file, prettified, in the JSON box, which could freeze the page in a long run. It now only says the file was saved.
- Saving during the pause between generations wrote a generation that had already ended, so loading it ran its last step again; saving during the wait after an extinction wrote no creatures. Both buttons now wait until the next generation has started.
- **Save to file** wrote the generation, step and simulation code from load time instead of the current ones. It also saved each creature's position from the previous step, and loading ignored the saved mass.
- The map editor is in the Scenario tab and edits the draft, so it always shows the map of the loaded scenario. It no longer keeps a map in local storage, which made it start empty or with an old map. **Use Map** is gone: Update simulation applies the map.
- **Update simulation** and **Use Map** keep the running creatures. They used to lose them, or put back the population from load time. Creatures restored from a file now use the new grid and settings.
- Selected creature information in the Population tab: identity, life, body, movement and brain, updated at every step, in collapsible sections
- The population percentage of a species was divided by Initial population instead of the creatures alive
- The default `REPRODUCTION_MULTIPLE_MASS_AT_BIRTH` was 300 instead of 3. It was above the maximum mass (10 × birth mass), so the Reproduction action could never succeed with the default settings
- Buttons in the Population tab to go through the creatures of a species, select the parent, and log the selected creature
- Life history of each creature (parent, children, attacks, kills, photosynthesis, cause of death), shown in the Population tab
- Showing the brain of a species, as a structure diagram, with live values and an influence table
- Saving the metabolism parameters in the save file
- Logging a single creature (*Tools → Logger → Creature to log*), with warnings when it dies or when the level does not write creature events, and its id in the name of the saved log
- Consistent styling and status messages for log, save, load and GIF
- A clearer logger panel (*Tools → Logger*, no longer under development, off by default): the real status, **From** / **For** / **Start recording** / **Stop log**, a list for **Creature to log** and for the number locale, and a faster save of large logs. **Level** is replaced by *No creatures* in **Creature to log** and a **Step totals** box; files with `LOG_LEVEL` are converted
- A basal consumption proportional to mass (`MASS_BASAL_CONSUMPTION_PER_MASS`), paid every step, in place of a cost per gene (`MASS_BASAL_CONSUMPTION_PER_BRAIN_SIZE` and `_PRIMARY`). The per-gene cost was paid every step whether the brain ran or not, while the thinking costs were 0, so a lower stamina saved almost nothing and only made creatures slower to react. Now the body costs every step and the brain only when it runs.
- Water accounting with metabolism. Several leaks made `waterInCreatures` drift until the simulation stopped with a `dissipateWater` error: failed attempts could take more mass than the creature had, the child's mass on reproduction went to the cloud, photosynthesis lost the water above the maximum mass, attackers gained mass that also went back to the cell, and new generations had mass that was not counted.
- Continuous runs are now a **Simulation type** instead of a population strategy and a selection method. This fixes the old Continuous strategy: it broke in generation 1, it dropped every creature not born in the current generation, and old age never applied.
- The Initial population field no longer accepts World size², which the engine refuses. Its maximum is size² − 1.
- `npm run lint` works again and reports nothing. It runs the ESLint CLI with `eslint.config.mjs`, because Next.js 16 removed `next lint`. The UI code now follows the React Compiler rules of `eslint-config-next` 16: for example, the map designer drags objects from pointer events instead of an effect, and edits clones instead of the objects in the atom.
- Water accounting with the Reproduction selection method. It does not reset the world water between generations, so the water of the replaced creatures stayed counted and the mass of the new ones was not, and the simulation stopped with a `dissipateWater` error. The creatures' water is now recounted after repopulating.
- Water accounting on resume. **Update simulation** and resuming a file rebuild the world water, but the restored creatures kept their mass without counting it, so with metabolism on the simulation stopped with a `dissipateWater` error. Restored creatures now take their mass from the cloud, and the rounding error left when creatures use up all their mass is ignored.
- Water for the first generation. A new run, or a generation started from a file, gave the first rain to the cells before creating the creatures, so when the first rain took nearly all the water (*Initial water per cell* close to *Total water (per cell)*) the run did not start, with a `getWaterFromCloud` error. The creatures now take their mass from the cloud first and the first rain gets what is left, as between generations. The Water section of the Scenario tab now says when the water is not enough for generation 1, and disables **Update simulation** and **Restart**.
- A random seed (`worldControllerData.seed`, `--seed` in the headless runner): every random decision of the engine comes from one seeded generator, and saved files keep its state. Before, the engine called `Math.random()` directly and no run could be repeated.
- Files that listed a sensor or action that no longer exists, or listed them out of table order, used that raw list to build the genes of genus-based creatures, while the brain used the filtered list in table order: those genes pointed at the wrong sensor or action. Both now use the filtered list.
- Plants and Animals no longer stops the simulation when it receives survivors that are not animals (selection methods other than Greatest Mass). It ignores them and logs a warning.
- The prey sensors were the slowest part of a step in crowded worlds: each creature listed every creature within `DETECT_RADIUS`, twice. They now share one search that goes ring by ring and stops at the closest match. With 8000 creatures a step went from about 145 ms to 12 ms. They detect exactly the same creatures as before.
- Animals could never attack, so they never reproduced: `ATTACK_MULTIPLE_MASS_AT_BIRTH` was 3, an animal is born with 1/3 of that mass and only gains mass by attacking. The parameter was removed: attacking needs no minimum mass.
- The attack actions targeted the first neighbour found in random order, even one of the same genus or too heavy to eat, and then failed. They now pick a neighbour that can be eaten.
- A creature without enough mass to reproduce lost `REPRODUCTION_COST_PER_MASS_TRY × birth mass` every step its Reproduction neuron fired, and the log row `REPRODUCE_TRY mass consumed` wrote 0.1 × its current mass instead of what it lost. Without enough mass the action now does nothing; `mass consumed` is written for attempts that find no room, with the mass actually lost.
- An animal or carnivore ready to reproduce with no free cell around no longer eats a neighbour to put its child in that cell. Killing is left to the attack actions, and with no free cell no child is born.
- The attack actions paid `ATTACK_COST_PER_MASS_TRY` before checking the prey again, so an attacker that was just heavy enough for its prey became too light and failed. With the startup settings (cost 0.4, animal birth mass 2) a newborn animal failed every attack and starved. The prey is now checked before paying.
- A creature without enough mass to move lost `MOVE_COST_PER_MASS_TRY × birth mass` (now part of `MOVE_COST_PER_MASS`) every step a movement action fired. A newborn animal with the startup settings lost 0.4 per step. Without enough mass moving now does nothing.
- The startup `ATTACK_COST_PER_MASS_TRY` is 0.02 instead of 0.4, and the built-in default 0.02 instead of 0 (now `ATTACK_COST_PER_MASS` 0.007 × birth mass).
- The attack actions have their own threshold, `ACTION_ATTACK_OFFSET`, instead of `ACTION_REPRODUCTION_OFFSET`, which has since been removed. Files saved without it take the value of `ACTION_REPRODUCTION_OFFSET`.
- The default settings were in two files, `startupScenario.ts` and `simulationDataDefault.ts`, so each new default had to be written twice. `startupScenario.ts` is now the only one; the constants are in `constantsDefault.ts`, and the tests use `TEST_SIMULATION_DATA`, which keeps the values they had. `STARTUP_MODE` and the headless runner's `--base default` are gone.
- `PlantHerbivorePopulation.test.ts` failed about one run in three: with mutations on, a child could lose its AttackPlant gene and count as a plant. The test now turns mutations off.
- Greatest Mass no longer crashes when no animals are left. It returns no survivors, and with Plants and Animals the next generation has only plants.
- With more animal survivors than 20% of the initial population, Plants and Animals created the animals and no plants, so that generation had nothing to eat. It now always adds the plants.
- The logger settings can be changed from the UI (*Tools → Logger options*).
- With the logger level at *Step totals* or *Generation totals* (the default is *Step totals*), the step and generation totals were always empty: creature events were dropped before they were counted.
- Log totals of events with `_` in their name (`REPRODUCE_TRY`, `ATTACK_TRY`, `MOVE_TRY`, `DEAD_ATTACKED`) were written as `REPRODUCE;TRY sum` and so on, and the totals of `INFO … _energyConsumedByActionsExecution` lost their `ParamName`.
- The log wrote `GENERATION_START` twice from generation 2 on. It is now written once, at step 1.
- **Log this creature** logged another creature. It started recording at the next generation, where most selection methods give the id to another creature, and its first `INFO` rows were dropped. It is replaced by **Creature to log**, which the logger reads when a recording starts.
- The logger said *Recording* while it was waiting for a generation to start, or for a **Restart**, and *Paused* when it had reached **Maximum events**. **Resume log** with the log exactly full did nothing. The status now says what the logger is doing.
- The *Record…* buttons and **Delete log** deleted the log without asking. They are replaced by **From**, **For** and **Start recording**, which ask, like **Delete log**, when the log has events that have not been saved.
- The log never wrote `BIRTH`. It is now written for every new creature, with the id and birth generation of its parent.
- The log wrote `MOVE position x + 100y` after failed moves too. It is now written only when the creature moved.
- 16 tests failed in `EventLogger.test.ts`. The logger was fine: the test never applied its own constants, so it ran with the default `LOG_LEVEL` (`STEP`), which drops creature events. It also changed `SIMULATION_DATA_DEFAULT` in place.
- `public/demo-scenarios/turn right generation 5574.sim` had lost `MoveForward` and `Photosynthesis` from its enabled actions when the sample files were rebuilt in May 2024, while its genomes were kept. Its creatures ran different brains: about 40–120 survivors per generation instead of the 390 of its history. The two actions are back. It resumed at about 400 until November 2026, when a failed move started to clear the last movement that MoveForward repeats; its creatures evolved before that change and now resume at about 310.
- Resuming a file or **Update simulation** refilled every cell with the first rain, and creatures loaded from a file started again at age 0. In a continuous run the first resumed generation had a burst: 977 births and 59 deaths instead of about 3400 of each. The file now saves each creature's `age` and the water of each cell (`cellWater`), and a hot change keeps the water of the running world.
- `MASS_COST_PER_EXECUTE_ACTION` is removed. It charged every creature the same mass per step (number of enabled actions × cost), whatever its brain did, so it could not favour any genome. Older files that have it still load. The log no longer writes `METABOLISM actionsExecutionConsumption`, the `DEAD` cause `actionsExecutionConsumption` or the `INFO … _energyConsumedByActionsExecution` row, so `INFO` blocks have 7 rows.
- Files without `plantGenes` did not load. Saved files now have a version number, and one migration brings older files to the current format: the oldest ones, from before metabolism and water, take the missing settings from the startup values. `public/sim H8U generation 176_small_for_test.sim` loads again.

## Ideas

- Does a metabolic cost for brain size lead to smaller networks?
- Phylogenetic tree
- Diversity graph: the number of species in each generation
