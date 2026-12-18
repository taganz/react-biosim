# Lab

The **Lab** tab keeps species to edit: a list of genomes, each with a name, and an editor for the brain of the one selected. Loading a `.sim` file or a demo scenario empties it (the species of generation 1 of the new scenario, and the lab saved with the file, come back in), and it lives only in the page: reloading the page empties it (see [Saving the lab in a .sim file](#saving-the-lab-in-a-sim-file)). The species marked **Generation 1 · Lab Species** are those generation 1 starts with in the *Lab Species* strategy, and those marked **Fixed species · all generations** are in every generation of any strategy. Nothing else in the lab changes the simulation until a species is placed on the world.

![Lab tab: the list of species and the brain of the one selected](images/tab_lab.png)

The code is in [components/simulation/tabs/lab/](../../components/simulation/tabs/lab/), with the logic in [simulation/lab/labSpecies.ts](../../simulation/lab/labSpecies.ts) and [labGeneration1.ts](../../simulation/lab/labGeneration1.ts), and the list in [labAtoms.ts](../../components/simulation/store/labAtoms.ts).

## Bringing species into the lab

The flask button sends a copy of a genome to the lab, where it is added at the end and selected:

| Where | What it sends | Name in the lab |
| --- | --- | --- |
| Scenario → *Top species in the loaded file* | a species of the last loaded file | the file and its place in the list |
| Population → the selected species | the genome of the species in the running world | the species name, such as *Swift Heron* |

The button shows a tick once it has sent the species; clicking it again sends another copy.

While the lab is empty, it offers a button instead of the list: **Add *name*, selected in Population** when a species is selected in the Population tab, or **Choose a species in Population**, which opens that tab.

**New basic plant**, above the list, adds a plant made from scratch and selects it: 1 neuron, with N0 → Photosynthesis and N0 → Reproduction (weight 1; a neuron with no inputs keeps an output of 0.5, so both actions always run) and a Stamina gene of 0.2. Marking it or placing it enables Photosynthesis, Reproduction and Stamina if the scenario lacks them, after asking.

**Import species from a .sim or .species.json file**, at the end of the tab, reads a file without loading it (the run and the Scenario tab stay as they are). From a `.sim` it lists its species with most creatures, or, for a setup (a file with no creatures, such as one saved with **Setup only**), its species of generation 1 with their names, and the lab species saved with it, if it has any (**Include the lab species** in *Files → Save*). From a species file it lists its species (see [Exporting species to another scenario](#exporting-species-to-another-scenario)). When the file has more than one kind, a toggle chooses which. The flask button of each one adds it to the lab, named after the file and its place in the list (or with its own name), and **Add all to the lab** adds the rest. A lab species keeps its name, genes, Max neurons and **Revert** genes, and gets a new id, so it is not linked to a species of generation 1 of the scenario until it is marked.

Species also come in on their own: when a loaded file, or a config, has species of generation 1 that are not in the lab, they are added to it, marked (see [Species of the scenario](#species-of-the-scenario)).

## Sensors, actions and Max neurons

Genes point to sensors and actions by their position among the enabled ones (see [gene encoding](../reference/sensors-and-actions.md#changing-the-decoding-during-a-run)). In the lab every sensor and every action is enabled, so the editor can connect any of them, whatever the scenario enables. Genomes are rewritten when they come in and when they go out, as **Update simulation** rewrites living creatures, so their brain stays the same.

Each species has its own **Max neurons**, taken from where it came from. Changing it rewrites the genes: neurons not below the new value connect to another neuron. It also clears the undo steps of the species.

## The list

Each species shows its colour and genus as the scenario would give them, its number of genes, its Max neurons and where it came from. Click a species to edit it. Its buttons:

- **Place** (pin) starts [placing creatures](#placing-creatures-on-the-world) of the species on the world.
- **Duplicate** adds a copy below it.
- **Delete** removes it from the lab, after asking. A marked species also leaves generation 1.

Under the buttons, the **Generation 1** box marks the species for generation 1; see below.

To delete several species at once, tick the box at the left of each one (or **Select all** above the list) and press **Delete selected**. It asks first and says how many of them are marked; those also leave the species of the scenario. **Export selected** downloads the ticked species to a file; see [Exporting species to another scenario](#exporting-species-to-another-scenario).

## Species of the scenario

Each lab species has two marks, ticked on their own:

- **Generation 1 · Lab Species**: the *Lab Species* population strategy (Scenario → Generations) starts generation 1 with it. Ticking it gives the species a **Share** of 1, with the number and percentage of creatures of generation 1 it gets next to it. Each species with this mark gets creatures in proportion to its share: 2 gets twice as many as 1, 0 gets none ([details](../reference/population-and-selection.md#lab-species-defaultspeciespopulation)). Next to the share, **Mutates** (ticked by default): unticked, its children are exact copies of their parent, and so are theirs, in every generation; the species still competes, so its number goes up or down with the selection. With another strategy this mark is not used.
- **Fixed species · all generations**: with any population strategy, every generation, the first one included, has a percentage of the population (10% when ticked) as copies of the species, without mutation, whatever the selection method keeps. The strategy makes the rest. The copies are never parents and do not count in the survival rate. The number of creatures it gives is shown next to the percentage ([details](../reference/population-and-selection.md#fixed-species-every-strategy)).

A marked species also has a **Spawn zone**: where its creatures of generation 1 and its fixed copies are born. **Any zone** (the default) shares all the spawn areas of the map by size; the list also has the zone numbers of the map of the Scenario tab, each with its cells (see [numbered spawn zones](map-editor.md#spawn-zones)). The children of a creature are born in its zone, so a species set to a zone keeps its lineages there. Without spawn areas on the map, the list is disabled and creatures are born at random cells. If the species has a zone the map no longer has, the list shows it as *not on the map* and a box warns that the species is born in any zone.

**Generational and continuous runs.** The Lab follows the **Simulation type** of the Scenario tab. A continuous run only creates generation 1, so a fixed percentage would only add copies to it: the **Fixed species** mark is hidden there. A species that has one keeps it, and it comes back when the run is generational again; meanwhile the box at the top says how many species keep one and how many fixed copies generation 1 still gets.

A box at the top of the tab says how many species have each mark and, with fixed species, how many fixed copies and creatures of the strategy each generation has. It warns when the fixed percentages add up to more than 100 (every generation is then only fixed copies and nothing evolves), when the scenario uses another strategy than Lab Species and some species are marked for generation 1 (that mark is then not used), when it uses Lab Species with none marked for generation 1 (generation 1 then gets random genomes, besides the fixed copies), and when the species set to a spawn zone put more creatures in it than it has cells (they are then placed around it, outside the zone).

- Unticking both marks takes the species out of the scenario.
- If the species uses sensors, actions or neurons the scenario does not enable, ticking its first mark shows a box that lists them, and **Enable and mark** enables them in the Scenario tab, raises **Max neurons** if needed and marks it. The marked species and the plant genes already there are rewritten so they keep their brains.
- The Scenario tab keeps a copy of the marked species (`POPULATION_DEFAULT_SPECIES`), which is what is saved in `.sim` files and read by the headless runner. Edits in the lab go to it: the name, the genes and Max neurons. If an edit, or a change of the enabled sensors and actions in the Scenario tab, leaves the scenario without something a marked species uses, its copy loses those genes and a box offers **Enable in the scenario**.
- Like every change in the Scenario tab, marking, unmarking, a share, Mutates, a percentage, a spawn zone or an edit of a marked species (its genes or its [locks](#locking-sensors-and-actions)) applies with **Restart**.
- Loading a file links its species to the lab species with the same genes, and adds the others to the lab, marked. A file saved in this page keeps its links as long as the lab species still have the genes of the file. Species of files saved before the two marks existed are marked for generation 1.

## Placing creatures on the world

The pin button of a species in the Lab, or of the selected species in Population, starts **place mode**: each click on a cell of the world then puts one creature of that species there, instead of selecting. A bar under the world says what is being placed and what the last click did; **Stop** or **Esc** ends place mode. Turning on the radiation tool (Simulation → Radiation) also ends it.

- The creature is born at once, like a creature of generation 1: without mutation, with the [locks](#locking-sensors-and-actions) of its lab species (placed from Population, it has none) and with the birth mass of its genus (and its BirthMass gene), taken from the water in the cloud. It starts a new lineage: its species is a root species, whose id comes from its genes alone (see [species](../reference/log-file.md#species)). So a creature placed from a root species of the world joins that species, and one placed from a species that came from another starts a new one.
- On an obstacle it is refused. A cell holds a plant and an animal: if the place of the new creature's kind is taken, that creature dies (death cause `replaced`), returns its mass to the cell or the cloud like any death, and the new one takes its place. The creature of the other kind stays, so an animal placed on a plant stands on it.
- It works paused and running. It is refused during the pause between generations and the wait after an extinction, when the world is half way; the bar says so.
- The placed creature is selected, so the Population tab shows it.
- Each placement is written in the log as an `EVENT` row of the settings file ([details](../reference/log-file.md#settings-file)). Placing draws random numbers (the phase of the brain, the age limit, a missing Stamina or BirthMass gene), so a seeded run with placements does not repeat the run without them.

From the Lab, if the species uses sensors, actions or neurons the running simulation does not have, a box lists them first. **Enable and place** applies them to the running simulation at once, as **Update simulation** does (the living creatures are rewritten and keep their brains), and to the Scenario tab, then starts place mode. When the Scenario tab had changes waiting, they stay waiting. Place mode follows the edits of the species in the Lab: each click places the genes shown. If an edit (or an **Update simulation**) leaves the running simulation without something the species needs, the next click ends place mode and says what is missing.

## Editing

Under the list are the **Name** and **Max neurons** of the selected species, and its brain.

### The brain

The diagram is the same as in the Population tab. It is built exactly as a creature builds it at birth (see [brain](../model/brain.md#building-the-network)): genes whose neuron has no way to an action are pruned, and Stamina, BirthMass, DetectRadius and OscillatorPeriod genes are not drawn. One difference: neurons keep the number they have in the genes (N3, N12…), where the Population tab numbers the neurons left after pruning from N0. So the diagram and the gene table use the same names.

The line above the diagram gives the genus, the number of genes, connections and neurons, the pruned genes, the stamina, the birth mass and its factor (using the birth mass of the genus shown), the detect radius out of `DETECT_RADIUS` (with the DetectRadius action), the period of the Oscillator in steps (with the OscillatorPeriod action) and the think cost per step (with `SENSOR_COSTS`, `ACTION_COSTS` or `THINK_COST_PER_CONNECTION` of the Scenario tab; the cost of the searches depends on the world and is not included). A genome longer than **Max genome size** is marked: it still works, but mutation never makes it longer.

Under the diagram, **What drives each action** is the same table as in the Population tab, with the editor's neuron names, and it follows every edit. It shows **effects**, while the gene table shows **weights**: an effect is the weight times what reaches the connection, added up over every path from a sensor to an action. A sensor counts per unit of its value, and a constant neuron (one without inputs, drawn dashed) always gives 0.5, so its effect is half its weight. For example, a gene N1 → Reproduction with weight 1.786 from a constant N1 shows as +0.89.

### Changing the genes

Every change applies at once and redraws the brain. **Undo** goes back one change (moving a weight slider counts as one change); the undo steps last until the page is reloaded. **Revert** goes back to the genes and the [locks](#locking-sensors-and-actions) the species had when it came into the lab.

- **Parts** lists every sensor, neuron and action that some gene uses, also the pruned ones. The × of a part deletes every gene that connects it. The lock of a sensor or an action [locks it](#locking-sensors-and-actions).
- **Genes** is one row per gene: where it comes from (a sensor or a neuron), where it goes (a neuron or an action), its weight, its role, and the gene in hexadecimal. Change the source and target in the lists, and the weight with the slider or the number field (from −4 to almost +4, kept in steps of 1/8192, as genes store it). The trash button deletes the gene. The role is *used*, *pruned* (the brain leaves it out), *stamina* or *birth mass*. A Stamina gene only has a weight: it gives the share of steps in which the brain runs, and only the first one counts. A genome without a Stamina gene gets a new one when its creatures are born. A BirthMass gene is the same, but its weight gives the birth mass (weight 0: the birth mass of the genus; see [BirthMass](../reference/sensors-and-actions.md#birthmass)).
- **Add Stamina gene**, **Add BirthMass gene**, **Add DetectRadius gene** and **Add OscillatorPeriod gene**, under the table, appear when the genome has no gene of that action. Stamina, BirthMass and OscillatorPeriod add it with weight 0 (stamina 0.5, the birth mass of the genus, or the usual period of about 63 steps); DetectRadius adds it with the radius `DETECT_RADIUS`, the one the genome has without the gene. Change its weight in the table. These genes cannot be added from **Add a connection**, because they are not connections.
- **Add a connection** adds one gene. Adding a sensor or an action is adding a connection from that sensor or to that action. Every sensor and action is listed, whatever the scenario enables.
- **Add a neuron** adds the lowest neuron number that no gene uses, with two genes: one from the chosen source into the neuron and one from the neuron to the chosen target. It is disabled when every number below Max neurons is used.
- **Replace the genes** replaces the whole genome with a pasted one: genes in hexadecimal, a JSON list of numbers, or a JSON entry with `genome` (what the copy buttons give). It is read with the sensors and actions of the scenario (Scenario tab), the ones a genome copied from the app uses.

A genome always keeps at least one gene: a change that would delete all of them is refused with a message.

### Locking sensors and actions

Each sensor and action under **Parts** has a lock (not the neurons, nor the Stamina, BirthMass, DetectRadius and OscillatorPeriod genes, which are already kept). A click locks it: the chip gets a thick border and a closed padlock. A locked sensor or action is never taken from the genome by a **mutation**: the species and all its descendants keep at least one gene that reads that sensor or drives that action.

- A point mutation that would change the last such gene into something else is dropped: the child keeps the gene of its parent. A deletion never picks it. Its weight can still drift, the other genes mutate as before, and insertions can add more genes of it.
- The lock protects the genome, not the brain built from it. A locked sensor whose genes only lead to a neuron with no way to an action is still pruned when the brain is built (its gene shows as *pruned*).
- It only stops mutations, not you: deleting in the editor the last gene of a locked part removes its lock too. **Undo** and **Revert** do the same with the genes they bring back.
- The locks belong to the lab species. They go to its copy in the Scenario tab when it is marked (`locks` in `POPULATION_DEFAULT_SPECIES`), so its creatures of generation 1 and its fixed copies get them, and so do the creatures [placed](#placing-creatures-on-the-world) from the Lab. Every descendant inherits them, and they are saved with each creature in `.sim` files. Like other edits of a marked species, a change of its locks applies with **Restart**; creatures already in the world keep the locks they were born with.
- A locked name the scenario does not enable is ignored by the run.
- They are saved with the lab (in `.sim` files with **Include the lab species**, and in species files), and a duplicate keeps them.

**Copy genome** copies the genes in hexadecimal and **Copy JSON** as an entry of the species of generation 1 (`POPULATION_DEFAULT_SPECIES`) (`{"name":"…","genome":[…]}`), both as the scenario reads them now, so they can be pasted in a config file of the [headless runner](headless-runner.md) or in another app; genes of a sensor or action the scenario does not enable are left out.

## Saving the lab in a .sim file

The lab is not saved in the browser: reloading the page empties it, and the lab starts again with the species of generation 1 of the scenario the page loads. To keep it, take it to another browser or keep it with a simulation, leave **Include the lab species** ticked in *Files → Save* (it is ticked by default) when saving: the `.sim` file then has a `lab` entry with the species ([save format](../development/serialization.md)). Loading a file (Files tab), or a demo scenario, first empties the lab: the species that were in it, their undo steps included, are lost. The lab then gets the species saved with the file, if it has any, and the load says how many; files saved without the box ticked, and older files, have no lab, so it keeps only the species of generation 1 of the loaded scenario. To add species from a file without losing the ones in the lab, use **Import species** instead.

## Exporting species to another scenario

To take species that evolved in one scenario to another one, or to share them without a whole simulation:

1. Bring them to the lab (from Population or from the top species of the loaded file) and edit them if you want.
2. Tick them in the list and press **Export selected**. It downloads `<name>.species.json` for one species, or `<n> lab species.species.json` for several.
3. Load the other scenario, and in the Lab choose the file with **Import species from a .sim or .species.json file**. Add the species you want, then mark them for generation 1 or place them on the world as usual.

The file keeps, for each species, its name, genes, Max neurons, **Revert** genes and where it came from, with the list of sensors and actions its genes were written with. So the brains stay the same whatever the two scenarios enable, and also with a later version of the app that adds or renames sensors. What the new scenario lacks is enabled when the species is marked or placed, after asking.

The file also records the version of the app that wrote it, as `.sim` files do, and the import shows it. When a file (species file or `.sim`) comes from an older version, the import warns that its species may behave differently, since what some sensors, actions or the energy rules do may have changed; the [changelog](../changelog.md) says what. The format is the `lab` entry of a `.sim` ([save format](../development/serialization.md)) with `"format": "biosim-lab-species"`, `"version": 1` (of the format) and `"appVersion"` added.
