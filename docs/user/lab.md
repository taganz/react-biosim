# Lab

The **Lab** tab keeps species to edit: a list of genomes, each with a name, and an editor for the brain of the one selected. The list is kept in this browser (localStorage), so it is still there after reloading the page or loading another scenario. Nothing in the lab changes the simulation until a species is sent to the scenario or placed on the world.

The code is in [components/simulation/tabs/lab/](../../components/simulation/tabs/lab/), with the logic in [simulation/lab/labSpecies.ts](../../simulation/lab/labSpecies.ts) and the list in [labAtoms.ts](../../components/simulation/store/labAtoms.ts).

## Bringing species into the lab

The flask button sends a copy of a genome to the lab, where it is added at the end and selected:

| Where | What it sends | Name in the lab |
| --- | --- | --- |
| Scenario → *Species of generation 1* | an entry of `POPULATION_DEFAULT_SPECIES` of the draft | its name |
| Scenario → *Top species in the loaded file* | a species of the last loaded file | the file and its place in the list |
| Population → the selected species | the genome of the species in the running world | `Species <id>` |

The button shows a tick once it has sent the species; clicking it again sends another copy.

## Sensors, actions and Max neurons

Genes point to sensors and actions by their position among the enabled ones (see [gene encoding](../reference/sensors-and-actions.md#changing-the-decoding-during-a-run)). In the lab every sensor and every action is enabled, so the editor can connect any of them, whatever the scenario enables. Genomes are rewritten when they come in and when they go out, as **Update simulation** rewrites living creatures, so their brain stays the same.

Each species has its own **Max neurons**, taken from where it came from. Changing it rewrites the genes: neurons not below the new value connect to another neuron. It also clears the undo steps of the species.

## The list

Each species shows its colour and genus as the scenario would give them, its number of genes, its Max neurons and where it came from. Click a species to edit it. Its buttons:

- **→** sends a copy to the species of generation 1 (*Default Species* strategy, `POPULATION_DEFAULT_SPECIES` of the draft), with share 1 and the name it has in the lab. If the species uses sensors, actions or neurons the scenario does not enable, a box lists them first, and **Enable and send** enables them in the draft, raises **Max neurons** if needed and sends it. The species of generation 1 and the plant genes already in the draft are rewritten so they keep their brains. Like every change in the Scenario tab, it applies with **Restart**. The copy does not follow later edits in the lab.
- **Place** (pin) starts [placing creatures](#placing-creatures-on-the-world) of the species on the world.
- **Duplicate** adds a copy below it.
- **Delete** removes it from the lab, after asking.

## Placing creatures on the world

The pin button of a species in the Lab, or of the selected species in Population, starts **place mode**: each click on a cell of the world then puts one creature of that species there, instead of selecting. A bar under the world says what is being placed and what the last click did; **Stop** or **Esc** ends place mode. Turning on the radiation tool (Simulation → Radiation) also ends it.

- The creature is born at once, like a creature of generation 1: without mutation and with the birth mass of its genus (and its BirthMass gene), taken from the water in the cloud. It starts a new lineage: its species is a root species, whose id comes from its genes alone (see [species](../reference/log-file.md#species)). So a creature placed from a root species of the world joins that species, and one placed from a species that came from another starts a new one.
- On an obstacle it is refused. On a cell with a creature, that creature dies (death cause `replaced`), returns its mass to the cell or the cloud like any death, and the new one takes its place.
- It works paused and running. It is refused during the pause between generations and the wait after an extinction, when the world is half way; the bar says so.
- The placed creature is selected, so the Population tab shows it.
- Each placement is written in the log as an `EVENT` row of the settings file ([details](../reference/log-file.md#settings-file)). Placing draws random numbers (the phase of the brain, the age limit, a missing Stamina or BirthMass gene), so a seeded run with placements does not repeat the run without them.

From the Lab, if the species uses sensors, actions or neurons the running simulation does not have, a box lists them first. **Enable and place** applies them to the running simulation at once, as **Update simulation** does (the living creatures are rewritten and keep their brains), and to the Scenario tab, then starts place mode. When the Scenario tab had changes waiting, they stay waiting. Place mode follows the edits of the species in the Lab: each click places the genes shown. If an edit (or an **Update simulation**) leaves the running simulation without something the species needs, the next click ends place mode and says what is missing.

## Editing

Under the list are the **Name** and **Max neurons** of the selected species, and the same brain editor as the [brain editor page](brain-editor.md#editing): diagram, *What drives each action*, parts, genes, and adding connections and neurons. **Undo** goes back one change; the undo steps last until the page is reloaded. **Revert** goes back to the genes the species had when it came into the lab.

**Copy genome** and **Copy JSON** copy the genes as the scenario reads them now, so they can be pasted under *Constants* or in another app; genes of a sensor or action the scenario does not enable are left out. **Replace the genes** reads a pasted genome with the sensors and actions of the scenario (Scenario tab), the ones a genome copied from the app uses.
