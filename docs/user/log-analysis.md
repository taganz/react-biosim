# Log analysis

The **log analysis** page (`/log-analysis.html`, linked from *Simulation → Log*; the code is [public/log-analysis.html](../../public/log-analysis.html)) reads a [log](../reference/log-file.md) and shows it in four tabs:

- [Report](#report): why some species do better than others and which settings hold back more complex brains.
- [Species tree](#species-tree): how the species branch over the generations.
- [Compare species](#compare-species): the species you choose, side by side.
- [Energy lab](#energy-lab): the mass of a creature step by step, with the constants and species of the `.sim` saved with the log, next to the stats of the species in the run.

The page is a single file with no server code: it also works opened from disk, next to [public/log-zip.js](../../public/log-zip.js), which reads the zip. The files are read in the browser and not sent anywhere.

## Loading a log

Choose the `.zip` that saving the log downloads, or drop it anywhere on the page: the page reads the files inside without unpacking it. For a log with loose files (an older one or one of the headless runner), choose all its files at once, or drop them together: the browser does not let the page read the other files of the folder, so a file left out is missing, and the page says which ones are missing. It tells them apart by the end of their names:

| File | Used by |
|---|---|
| `species.csv` | The report, the species tree and the comparison. The report needs it |
| `settings.csv` | The report and the comparison, to decode the genomes |
| `world.csv` | The report: the water and the rain |
| `creatures.csv` | The report and the comparison: who eats whom and the variation within species (optional) |
| `.sim` (or `.json`) | The energy lab (which also reads the species file, to compare with the run) |

They work with the names of the app and of the headless runner (`log-species.csv`…, `final.sim` in its `log.zip`), and with the ` (1)` the browser adds to a repeated download. The creatures file is read a piece at a time, also from inside the zip, so files of hundreds of MB work.

While a log loads, a **Loading …** banner stays at the top of the window with the name of the file, and the tabs are dimmed and do not respond: what they show is still the previous log until the load ends. A load replaces what the tabs that get a file show; a tab without a file in it keeps what it had, so a `.sim` alone loads only the energy lab. A dot in each tab shows whether it has something loaded. When the tab on screen gets nothing, the page moves to the first one that did.

The tab on screen is in the address (`#report`, `#tree`, `#compare`, `#lab`), so a link can open one; the comparison adds its species (`#compare=<id>,<id>`). The page can also load files served by the app, for example copied to `public/`:

- `?zip=/<path>`: the zip of a log.
- `?species=/<path>`: a species file, with the settings, world and creatures files and the `.sim` of the same log next to it (`… species.csv` → `… settings.csv`, `….sim`).
- `?sim=/<path>`: a `.sim` for the energy lab.

## Report

- **Run** chooses the run when the log has several (after extinctions). It starts with the longest.
- A species counts as **relevant** from a peak of 5 creatures; the page can change that.
- **Download species summary** saves one row per species with its totals and its decoded circuit.

The charts over time have one point per generation: the last row of each species in that generation, which is its state at the end of the generation (or when the log was saved). They are not joined by a line, because the population changes a lot within a generation: plants that are born and eaten during it do not appear, so the live count in the app can be much higher than the point.

A log recorded with **Also every** steps (`LOG_EVERY_N_STEPS`) has a row at each of those steps. Then the charts of the moment have a sample at every recording, joined by a line, since the samples are close enough in time for the eye to follow the swings through them: the living creatures of each trophic level, the living relevant species, where the water is, the water in the creatures and in the cells, and the mean mass per creature. With 60 samples or fewer the samples are also drawn as points. The axis stays in generations: the point at step *s* of generation *g* is at *g* − 1 + *s* ÷ steps per generation, so the end of generation *g* is at *g*. The tooltip gives the generation and the step. When there are more samples than the chart has room for (more than one every 2 pixels), the samples are grouped in columns of 2 pixels and each series draws only its lowest and highest value in each column (the line goes through both, in the order of time): the shape is the same and the page stays light. The tooltip of such a column gives the range of steps and the range of values. Everything else takes the end of each generation, because its columns add up over the generation (born, died, the mass flows), or because it is a sum per generation (the rain): the tables, the diagnosis, the complexity charts and the mass flows.

The report has these sections:

- **Settings** of the run.
- **Diagnosis**: rules on the last third of the generations that point to the settings to change.
- **Population** of each trophic level: plants, small animals and large animals. The first chart puts the levels together, to see whether one rises when another falls: each is scaled so that 100 is its 95th percentile (not its maximum, which is often a single spike of the first generation), with the few higher values drawn at the top; the tooltip gives the creatures. Then each level has its own chart with its creatures. The report groups species by trophic level (the `trophicLevel` column, not `genus`); logs without the `trophicLevel` column count their animals (`attack_plant`) as small.
- With the world file, **Water and carrying capacity**: the rain of each generation against the rain setting on every cell and the rains that did not fall, where the water is over time, the share held by the creatures, how full the cells are and the mean mass per plant and animal, with rules in the diagnosis for water stuck in the cloud, water left in the cells, water that limits the population, a cloud that runs dry, and an inverted biomass pyramid.
- **Most successful species**, measured four ways: duration, creatures × generations, peak, and clade (the species and all its descendants).
- **Successful, relevant and ephemeral species compared**: brain, mass gained and spent, children, causes of death.
- **Mutations that work**: each daughter species compared with its parent.
- **Changes of the dominant species**.
- **Complexity over time**: genes, connections left after pruning, internal neurons, share of environment and clock sensors, and number of distinct behaviours.
- **Mass flows**: a Sankey for each trophic level, with the mean creature of every species weighted by its creatures. Left, what came in (mass at start, photosynthesis, eaten from plants and from animals); right, what went out (each cost, given to children, taken by predators, and the rest, still in the living or returned to the cell by the dead). Over the creature, what it took but did not assimilate, which goes straight to the cloud. Logs without `avgMassNotAssimilated` (before December 2026) show no such band. In logs from before bites, the last flow also holds what predators took.
- **Mass balance** of the main species.
- With the creatures file, **who eats whom** and the **variation within species**.

The genomes are decoded and pruned as `CreatureBrain` does, with the sensors, actions and Max neurons of the settings file; without the settings file the report has no circuits. Genomes written after a change of these during the recording are decoded wrongly.

## Species tree

It needs a species file recorded from generation 1 with **Which ones**: **All** ([why](../reference/log-file.md#drawing-the-tree-of-species)). The generation axis covers only the generations in the file, so a recording that starts later than generation 1 is not drawn with an empty stretch before it:

- **Run** chooses the simulation code when the file has several runs (after extinctions).
- **Thickness**: `alive` at each row, or `peakAlive`.
- **Hide species with fewer than** *n* creatures at their peak (default 5). With **add hidden species to their visible ancestor** their creatures are added to the band of their nearest shown ancestor, so the bands keep the whole population.
- **Group related species** draws one band per group of close relatives instead of one per species. Every mutation starts a new species, so a run has thousands of them; grouping shows the branches that matter. Going down the tree, a species joins the group of its parent while it is within the distance of the first species of that group (the founder), and starts a group of its own past it, so a group is always a piece of one branch, never species of two branches that only look alike. The band takes the id, genus and colour of the founder and the creatures of the whole group, and the filter above applies to groups. The distance can be:
  - **by new species in between**: how many species separate it from the founder along the lineage (a child of the founder is at 1);
  - **by genes that differ**: how many genes must change, be inserted or deleted to turn its genome into the founder's.
  - **by connections that differ (weights ignored)**: the same, comparing only where each connection goes from and to, in any order. At **0** a group holds the species that differ only in the weights of their connections (including the weights of trait genes such as Stamina, which set the trait). With the settings file of the log, the ids are read as the engine reads them, so two genes with different raw ids that end up as the same connection count as equal; without it, the raw ids are compared. How much it groups depends on the **Mutation mode** of the run: `singleBit` and `singleHexDigit` often change only a weight, while `wholeGene` replaces the whole gene and almost never does, so with it this option groups very little.

  A larger distance gives fewer, larger groups. Clicking a band opens its founder; the details of any species say which group it is drawn in, and highlight that group's lineage.
- **Scale**, **Colour** (genus or genome colour) and **lines to the parent**.
- Hover a band to see the species; click it to highlight its ancestors and descendants and open its details: in a side panel next to the tree on wide screens (1100 px or more), below the tree otherwise. Drag the bar between the tree and the side panel (or focus it and use the arrow keys) to change their widths; the page remembers the width, and a double-click on the bar goes back to the default. **Find species** opens a species by the start of its id, also one hidden by the filter. **Close** or Esc clears it.
- The details show everything the file has about the species:
  - **Identity**: genus, genome colour, genes, `firstGen`, its first and last row, and how many rows and generations it has.
  - **Lineage**: the species it came from, all its ancestors, the species it gave (most numerous first) and how many descendants it has. Each id opens that species.
  - **Over its life**: most creatures at once, creatures born and died (summed from the last row of each generation), the average age at death and the share of each cause of death, weighted by the deaths of each generation.
  - Sensors and actions used, the genome and, with `aliveCreatures`, the creatures alive in its last row. **Copy** copies the id or the genome.
  - **The same in every row**: the columns whose value never changes.
  - **Over time**: a chart of one column. **Every row**: a table of the other columns, one row per row of the file. Clicking a column header draws it; clicking it again sorts the table by it.
  - **Download its rows** saves the rows of the species, with every column, as a CSV.
  - **Simulate in the energy lab**, next to the genome, pastes it in the [Energy lab](#energy-lab) and simulates it in the simulator of its genus.
  - **Add to comparison** adds it to [Compare species](#compare-species). Once it is there, the button opens the comparison.

## Compare species

Up to 8 species side by side, each with its own colour. Add them with **Add to comparison** in the details of a species of the tree, in **Add species** by the start of their id, or with **Add the most numerous** (the one with most creature-generations that is not in the comparison yet). The chips under the controls list them; × removes one, **Remove all** empties the list. The species are in the address, so a link opens the same comparison once the log is loaded.

The comparison reads one run at a time, as the report splits them (**Run**); adding a species from another run moves to it. A species of the list that is not in the run on screen is dimmed and left out.

- **Observations**: sentences drawn from the parameters:
  - species of different trophic levels;
  - the one that dominated, the one that lasted longest and the one that founded the largest lineage;
  - for a species and its ancestor, what changed in the brain (sensors, actions and neurons gained or lost, the same circuit with other weights) and how its peak compares;
  - two species with the same circuit, whose difference in success does not come from the wiring;
  - many children and early deaths against few children and long lives (r and K);
  - species that never lived at the same time, and species whose numbers move against each other (correlation of −0.5 or less: competition or predation) or together (0.5 or more);
  - who ate how many creatures of whom (with the creatures file);
  - the main cause of death of each, where each one gets its mass, the cost whose share differs most, which one turns mass into children best, and which one moves much more;
  - a species that died out after one of its daughters, with more creature-generations, appeared.
- **Parameters**: a table with one column per species. It has these groups:
  - **Identity and lineage**: trophic level, genus, genome colour, the generation it appeared and its last one, how it ended, the species it came from and how many ancestors it has.
  - **Success**: duration, creature-generations, most at once and when, largest share of the population, clade, descendant species and daughter species.
  - **Brain and genome**: genes, effective connections, internal neurons, share of environment and clock sensors, sensors and actions (in bold, the ones not every compared species uses), stamina and birth mass factor (from the first Stamina or BirthMass gene, shown only when that action is enabled), and the circuit.
  - **Demography**: born and died per generation, children per creature, age of the living and at death, turnover (deaths per creature-generation) and the share that can reproduce.
  - **Survival**: the causes of death, the main one and the share of each, and health.
  - **Mass and energy**: the mass of the living, at start, gained (and from where) and spent (and on what), given to children, not assimilated, bitten by predators, what is left before reproducing, and children per mass gained.
  - **Behaviour**: distance covered, steps stopped, the share that can move, attacks, bites and kills of plants and of animals per creature, and the share of attacks that kill.
  - **Creatures file**, with the creatures file: creatures in the file, the share that had children, the mass at birth and its variation, the age at death (median and the central 80%), the share eaten, by whom, and what it eats.

  Where a higher or lower value is better, the best is green and the worst red. **Reference**, under a species, shows the others as differences from it. A name with a dotted line explains itself on hover. **Download the comparison** saves the table as a CSV, with a column per species.
- **Pairs**: for each pair, how they are related (parent, ancestor, sisters, a common ancestor, or none in the log), how many genes one has that the other does not (ignoring their order), the generations both had creatures, the correlation of their creatures while both lines existed, and, with the creatures file, how many creatures each ate of the other.
- **Over time**: two charts of a column of the species file, one line per species. Choose the column above each one.

The values are those of the report: weighted by the creatures of each generation (the living, or the living and the dead), from the last row of each species in each generation. The creatures file is read once per run, also by the report, and its rows appear when it has been read. Without the settings file the circuits, connections and neurons are missing.

## Energy lab

Two simulators, a plant and an animal, apply the mass rules of the engine step by step: basal cost, thinking, photosynthesis, eating, moving, attacking and reproducing. Without a `.sim` they use the startup values of the engine (`startupScenario.ts`).

- The strip at the top says what the `.sim` has: its code, steps per generation, whether the run is continuous, the maximum age, world size, whether metabolism is on, and its species, creatures, actions and sensors. Notices warn about metabolism being off and about sensor or action names the engine no longer knows.
- **Scenario constants**: the metabolism constants of the file (including `BIRTH_VARIATION`, `MASS_AT_BIRTH_GENE_RANGE`, `ANIMAL_LARGE_BIRTH_FACTOR`, `STAMINA_DEFAULT` and the assimilation efficiencies of plants, small and large animals), where each one came from (the file, or the startup value when it is missing), and an input to try another value. **Back to the values of the file** undoes the changes.
- Each simulator has a **Species** (the most numerous plant and animal of the file are loaded first) or a **Generic** creature, and controls for its genome (sensors, actions, stamina, birth mass factor of the BirthMass gene, maximum age), its feeding (photosynthesis output, water of the cell, attack and prey) and its behaviour (moving, reproducing). They show the balance per step at birth, the first reproduction, the children in its life, when and why it dies, the least photosynthesis or prey it needs, the mass over its life (expected, the central 80% of 200 sampled lives, the median, and the real creatures of the file), where it gains and spends mass, and a map of the expected children by the stamina and one other control (click a cell to use its values). The basal cost follows the mass (`MASS_BASAL_CONSUMPTION_PER_MASS × mass ^ MASS_BASAL_EXPONENT`); for a `.sim` saved with the old cost per gene, the simulators use the share its migration gives (see [Save format](../development/serialization.md)).
- **In the run**, under the results of each simulator: the species stats of the app (*Population → Species stats*) for the loaded species, from the log's `species.csv`. It takes the row of the species in the run of the `.sim` (same simulation code) at or before the generation and step of the `.sim`, or the last row of the species if there is none, and says which. Four cards set the run against the model: children per creature, age at death, mass of the living (with the share that can reproduce) and deaths by cause. **All the species stats, as in the app** opens every group: population, life, body, movement, activity, mass balance, deaths and brain. The averages of the run cover the lives of the generation so far, while the model shows a whole life. *Where it gains and spends mass* adds the mean balance per creature of the run under that of the model. Without a `species.csv`, for pasted genomes, or for a `.sim` saved before species had ids, the block says so.
- **Copy genome** copies the genes of the species in hexadecimal, as the app copies them. **Copy JSON** copies it as an entry of `POPULATION_DEFAULT_SPECIES`, to start a run with it from a config file of the [headless runner](headless-runner.md) ([Default Species](../reference/population-and-selection.md#default-species-defaultspeciespopulation)). **Paste genome** simulates a genome copied from the app, from these buttons or from another file; pasted genomes are listed in the *Pasted* group of both simulators.
- **Species of the file**: every species of the `.sim`, with its genus (and size, for animals), genes, stamina, birth mass factor, mass at birth, actions, sensors, creatures, mean mass and fixed cost per step. **Simulate** loads one in its simulator.

The genes are read with the lists of sensors and actions of the file, in the order of the current table of the engine, so a species is read as it evolved only if those lists did not change. The genus comes from every connection of the genome, while the engine uses the ones left after pruning, and the cost of thinking counts the sensors and actions without pruning: both are approximate. The Stamina and BirthMass genes are traits, as in the engine: the first of each gives the stamina or the birth mass factor, and they cost nothing.

- **Mass at birth**: that of the genus (`MASS_AT_BIRTH_PLANT` or `MASS_AT_BIRTH_ATTACK_PLANT`) × the factor of the BirthMass gene. An animal whose factor reaches `ANIMAL_LARGE_BIRTH_FACTOR` is large and uses the efficiencies of large animals; changing the constants or the factor control can change its size.
- **Maximum age**: the `maxAge` of the file; in a generational run, at most the steps per generation.
- **`BIRTH_VARIATION`**: the expected line is a typical creature. Each sampled life draws, as the engine does, its own mass at birth and maximum age within ± `BIRTH_VARIATION`, and the mass at birth of each child, so the band widens with it.
