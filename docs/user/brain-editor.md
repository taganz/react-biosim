# Brain editor

![Brain editor](images/brain_editor.png)

The brain editor is a separate page, `/brain-editor`, linked under **Scenario → Load scenario → Load .sim file**. It is also a single file, [public/brain-editor.html](../../public/brain-editor.html), that works without the app: see [Standalone file](#standalone-file). It opens a `.sim` file, shows the brain of each genome in it, lets you change the brains gene by gene, and saves the result as a new `.sim` file. It also copies genomes, to start a run with them (see [Default Species](../reference/population-and-selection.md#default-species-defaultspeciespopulation)).

The file is read in the browser and is never changed: the edited copy is a download. Load it in the app with **Load .sim file**.

The code is in [components/brain-editor/](../../components/brain-editor/), with the engine helpers in [genomeEditing.ts](../../simulation/creature/brain/genomeEditing.ts) and [genomeFile.ts](../../simulation/serialization/genomeFile.ts).

## Opening a file

**Open .sim file** accepts the same files as **Load .sim file**. Files of older versions are first brought to the current format, as the app does when it loads them, so the genes are read with the sensors and actions the app would use. The box under the title shows the simulation code, the generation, the number of creatures, and what the genes can point to: the enabled sensors and actions and **Max neurons**. A brain can only use the sensors and actions the file enables; to use others, change them in [Sensors, actions and Max neurons](#sensors-actions-and-max-neurons).

## Sensors, actions and Max neurons

This section (closed until you open it, or while the lists differ from the file) has a checkbox for every sensor and action, in the order of the tables in the code, and the **Max neurons** of the file. Next to each enabled one is the number of genomes with a gene that uses it. Changes are shown in bold until you click **Apply**; **Discard changes** drops them.

Genes point to positions in the enabled lists and take neuron numbers modulo Max neurons (see [gene encoding](../reference/sensors-and-actions.md#gene-encoding)), so changing the lists would rewire every brain. **Apply** rewrites every genome of the file, edited or not, the same way **Update simulation** does in the app ([geneTranslation.ts](../../simulation/creature/brain/geneTranslation.ts)), so that each brain stays the same, except that:

- the genes of a sensor or action you disable are deleted (a genome that would lose all of them keeps its first gene);
- a neuron that is not below the new Max neurons connects to another neuron.

Before applying, a message says how many genomes would get another brain and how many genes would be deleted. Species keep their ids, as in the app. Disabling and enabling a sensor again does not bring its genes back: use **Undo last apply**, which goes back to the lists, genomes and edits before each Apply. At least one sensor and one action must stay enabled, and Max neurons goes from 1 to 128 (genes hold 7-bit neuron numbers).

The new lists are saved with the file. With metabolism, a sensor or action enabled here has no cost (`SENSOR_COSTS`, `ACTION_COSTS`) until you set one in the app. Check also that the population strategy still has what it needs: *Random Fixed Genera*, for example, needs the main action of each genus (Photosynthesis, Attack), and continuous runs need Reproduction.

## Genomes

The list on the left has every genome of the file, in groups:

| Group | What it is |
|---|---|
| Species in the world | The species of a file saved during a run, largest first, with their number of creatures |
| Genomes that start the generation | The genomes of a *Save generation* scenario, with how many creatures carry each |
| Species of generation 1 | The entries of `POPULATION_DEFAULT_SPECIES`, used by the *Default Species* strategy |
| Plant genes | The plant genes of the *Plants and Animals* strategy |
| New species | Species you cloned in the editor (see below); they are not in the file |

Each genome shows its color (the same as in the app), its genes and its genus (plant, or a small or large, still or mobile animal, from its brain and its BirthMass gene), and an **edited** mark once it is changed. Its checkbox picks it for [Save as setup](#saving-as-a-setup); **Tick all** and **Untick all**, next to the title of each group, do it for the whole group. Two buttons copy it:

- **Copy genome** (clipboard icon) copies the genes in hexadecimal, as the Population and Scenario tabs copy them.
- **Copy JSON** (code icon) copies it as an entry of `POPULATION_DEFAULT_SPECIES`, for example `{"name":"vertical boxes #3","genome":[…]}`, to paste inside that list in *Scenario → Constants*.

**Copy all as JSON** copies the whole list, with the edits, as a complete `POPULATION_DEFAULT_SPECIES` value.

### New species

The third button of a genome (**Clone**) makes a new species with the genes the genome has at that moment, edits included. It goes to the **New species** group, ticked for [Save as setup](#saving-as-a-setup), and opens so you can edit it like any other genome, while the original stays as it was. Above its brain, **Name of the new species** sets the name it gets in `POPULATION_DEFAULT_SPECIES` (at first the name of the original followed by *copy*), and **Delete** removes it. A new species can be cloned again, and **Revert** takes it back to the genes it was cloned with.

New species live only in the editor until you save them: **Save .sim file** does not include them, so use **Save as setup** or copy them as JSON. They are lost when you open another file. **Apply** of other sensors and actions rewrites them like the genomes of the file, and **Undo last apply** goes back to the state before that Apply, so it also removes the new species made after it.

## The brain

Clicking a genome shows its brain with the same diagram as the Population tab. It is built exactly as a creature builds it at birth (see [brain](../model/brain.md#building-the-network)): genes whose neuron has no way to an action are pruned, and Stamina and BirthMass genes are not drawn. One difference: neurons keep the number they have in the genes (N3, N12…), where the Population tab numbers the neurons left after pruning from N0. So the diagram and the gene table use the same names.

The line above the diagram gives the genus, the number of genes, connections and neurons, the pruned genes, the stamina (with the Stamina action), the birth mass and its factor (with the BirthMass action, using the birth mass of the genus shown) and the think cost per step (with `SENSOR_COSTS` or `ACTION_COSTS`). A genome longer than **Max genome size** is marked: it still works, but mutation never makes it longer.

Under the diagram, **What drives each action** is the same table as in the Population tab, with the editor's neuron names, and it follows every edit. It shows **effects**, while the gene table shows **weights**: an effect is the weight times what reaches the connection, added up over every path from a sensor to an action. A sensor counts per unit of its value, and a constant neuron (one without inputs, drawn dashed) always gives 0.5, so its effect is half its weight. For example, a gene N1 → Reproduction with weight 1.786 from a constant N1 shows as +0.89. Like the Stamina weight and the stamina it gives ((weight + 4) / 8), the numbers differ but say the same thing.

## Editing

Every change applies at once and redraws the brain. **Undo** goes back one change (moving a weight slider counts as one change), and **Revert** goes back to the genes of the file.

- **Parts** lists every sensor, neuron and action that some gene uses, also the pruned ones. The × of a part deletes every gene that connects it.
- **Genes** is one row per gene: where it comes from (a sensor or a neuron), where it goes (a neuron or an action), its weight, its role, and the gene in hexadecimal. Change the source and target in the lists, and the weight with the slider or the number field (from −4 to almost +4, kept in steps of 1/8192, as genes store it). The trash button deletes the gene. The role is *used*, *pruned* (the brain leaves it out), *stamina* or *birth mass*. A Stamina gene only has a weight: it gives the share of steps in which the brain runs, and only the first one counts. A genome without a Stamina gene gets a new one when its creatures are born. A BirthMass gene is the same, but its weight gives the birth mass (weight 0: the birth mass of the genus; see [BirthMass](../reference/sensors-and-actions.md#birthmass)).
- **Add Stamina gene** and **Add BirthMass gene**, under the table, appear when the action is enabled and the genome has no gene of it. They add that gene with weight 0 (stamina 0.5, or the birth mass of the genus); change its weight in the table. These genes cannot be added from **Add a connection**, because they are not connections.
- **Add a connection** adds one gene. Adding a sensor or an action is adding a connection from that sensor or to that action.
- **Add a neuron** adds the lowest neuron number that no gene uses, with two genes: one from the chosen source into the neuron and one from the neuron to the chosen target. It is disabled when every number below Max neurons is used.
- **Replace the genes** replaces the whole genome with a pasted one: genes in hexadecimal, a JSON list of numbers, or a JSON entry with `genome` (what the copy buttons give). It is read with the sensors and actions of this file, so a genome copied from a file with other enabled lists gets another brain.

A genome always keeps at least one gene: a change that would delete all of them is refused with a message.

## Saving

**Save .sim file** downloads the file with the edits and the applied sensors, actions and Max neurons, named `<file> edited.sim` unless you change the name. Everything else in the file is kept as it was, in the current format (indented when `PRETTIFY_OUTPUT_TO_FILE` is set).

An edited species becomes a new species that comes from the one it was, as after a mutation: its id is computed from the new genes and the old id, its parent is the old id, and its first generation is the generation of the file (see [species](../reference/log-file.md#species)). Its creatures keep their positions, mass and age.

Loading the saved file resumes the run with the edited brains. A file saved at the start of a generation (*Save generation*) starts it with the edited genomes, and edited `POPULATION_DEFAULT_SPECIES` are used the next time a run starts with the *Default Species* strategy.

## Saving as a setup

**Save as setup**, in its own box under **Save**, downloads the file as a setup, named `<file> setup.sim` unless you change the name. A setup is what **Save setup** in *My scenarios* writes (see [export](export.md)): the settings and the map, with the applied sensors, actions and Max neurons, but no creatures, species, stats history, generation start genomes or cell water, and no random state of the run (`runSeed`, `rngState`; the **Seed** setting stays). The run state goes back to generation 1, step 1. Loading it with **Load .sim file** starts a new run.

The ticked genomes, with their edits, become the species of generation 1: the setup uses the [Default Species](../reference/population-and-selection.md#default-species-defaultspeciespopulation) strategy, with them as `POPULATION_DEFAULT_SPECIES`, named as **Copy JSON** names them. Genomes of any group can be ticked, new species included; identical genomes (a species and the start genome it came from, for example) are kept once. The box warns when this replaces the strategy of the file: *Default Species* places creatures as *Asexual Zone* does, and shares generation 1 equally among the species (the **Share** of each one can be changed afterwards in the Scenario tab). With nothing ticked, the setup keeps the strategy and the `POPULATION_DEFAULT_SPECIES` of the file.

Because the setup keeps the enabled sensors and actions of the file, its species keep the brains they had in it.

## Standalone file

[public/brain-editor.html](../../public/brain-editor.html) is the same editor in one HTML file, with its code and styles inside. Open it from disk (double click, `file://`) or send it to someone: it needs no server and no network, and works the same as the page of the app, except that it has no link back to the simulation. The app also serves it at `/brain-editor.html`.

It is generated, so do not edit it. `npm run build:brain-editor` builds it again from the code ([scripts/build-brain-editor.ts](../../scripts/build-brain-editor.ts)): esbuild bundles [standalone.tsx](../../components/brain-editor/standalone.tsx) (React, the editor components and the engine code they use) and Tailwind builds the CSS from `styles/globals.css` with the classes of the editor files only. Run it after changing the editor or the engine code it uses (genes, brains, sensors and actions, the save format): the test `brainEditorHtml` fails while the file is out of date.

When the browser refuses the clipboard (as some do for `file://` pages), the copy buttons copy through a hidden text field instead.
