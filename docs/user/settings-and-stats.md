# Scenario, simulation and tools

Use **Scenario** to change the rules of a simulation, and **Simulation** for the options of the run itself, to see whether the change worked and to log species and creatures.

## Scenario

![Scenario tab](images/tab_settings.png)

Scenarios and `.sim` files are loaded in the [Files](files.md#load-scenario) tab. The settings are grouped in sections: World (world size, water and the map editor), Generations, Neural networks, Mutations, Sensors, Actions and Constants. Every field is described in the [parameters reference](../reference/parameters.md).

Every section starts closed: click its title to open or close it. The tab remembers which sections are open while the browser tab stays open, also when you switch to another tab or reload the page. A section whose fields differ from the running simulation shows **● not applied** next to its title, so you can see where the pending changes are without opening every section. While there are changes to apply, the bar with **Update simulation**, **Restart** and **Discard changes** stays at the top of the tab, always visible, and a field you move to with the keyboard stops below it instead of under it.

**Constants**, at the end, lists every value of the constants file and the model constants (mass, stamina, reproduction, movement and attack), one per line: name, field and a short description, grouped by topic. They are applied with **Update simulation** or **Restart** like the other settings, except the **Log** group, which applies at once as in *Simulation → Log*. Map colors accept any CSS color; the map editor shows them at once, and they apply to every obstacle and area of the map.

After a scenario or file is loaded, **Top species in the loaded file** at the end of the tab opens and lists up to 10 species with most creatures in it, most numerous first, leaving out those with less than 1% of the creatures. Each one shows its share of all the creatures in the file (%), its number of creatures and its hexadecimal genome, with a button that copies the genome in hexadecimal and a flask button that sends a copy to the [Lab](lab.md), named after the file and its place in the list. To start a new run from those species, send them to the lab, tick **Generation 1** on them there, choose the [Lab Species](../reference/population-and-selection.md#lab-species-defaultspeciespopulation) strategy and press **Restart**. A line below the list sums up the species left out: how many there are, their share and their creatures. The list describes the file as it was loaded and does not change while the run goes on. A setup file has no creatures, so the section says so instead, and says what generation 1 is made of: the species of generation 1 of the file, by name, when it uses the Default Species strategy and has some, or random genomes otherwise.

### Applying changes

Your edits are a **draft**. The simulation keeps running with its old settings until you apply them. When the draft differs from the running simulation, the bar above the settings says "You have changes that are not applied yet" and offers three buttons:

| Button | Effect |
|---|---|
| **Update simulation** | Applies the changes and keeps the current creatures, generation number and stats. Use it to adjust a run that is in progress. A paused simulation stays paused. |
| **Restart** | Applies the changes and starts again from generation 1. If the simulation was paused, it stays paused with the new creatures on the map. |
| **Discard changes** | Goes back to the settings of the running simulation. |

Some changes behave differently depending on how you apply them:

- **World size and map:** **Update simulation** rebuilds the world straight away. Creatures that no longer fit are removed: those outside a smaller world, or on a cell that is now an obstacle.
- **Initial population** and the population strategy take effect when the next generation is created. With *Lab Species*, generation 1 is made of the species marked **Generation 1 · Lab Species** in the [Lab](lab.md#species-of-the-scenario): a box lists them by name with the creatures each one gets (and *no mutation* for those with **Mutates** unticked), warns when none is marked (generation 1 then gets random genomes), and has a button that opens the Lab tab, where they are marked, given a share and edited. With any strategy, the same box lists the species marked **Fixed species · all generations**, with the copies each generation gets ([details](../reference/population-and-selection.md#fixed-species-every-strategy)). *Top species in the loaded file* colours each species as generation 1 would, following the **Phenotype mode** of the Simulation tab.
- **Simulation type:** with **Update simulation**, the current creatures carry on in the new mode, and the change takes effect at the end of the current generation. In continuous mode, the tab warns you if no creature can be born: metabolism is off, or the Reproduction action is not enabled.
- **Water** (in World): the water settings check its settings against the world size and the initial population. Generation 1 takes its mass from the total water before the first rain, so if even the smallest mass at birth times the initial population is more than the world's total water, the World section shows the error in red and **Update simulation** and **Restart** are disabled until you fix it. It also warns, without disabling anything, when only the lighter genera fit and when the cells will start with less than *Initial water per cell*.
- **Metabolism** (at the top of Generations): with **Update simulation**, the creatures keep their current mass and start gaining or losing it from the next step.
- **Selection** has two selectors, and the text below each one says what it does ([reference](../reference/population-and-selection.md#selection-methods)):
  - **Filter** says which creatures can survive: *Alive at the End*, *Inside Reproduction Area* or *Born During the Generation*. A red notice warns that few creatures may reach the area alive with metabolism on.
  - **Ranking** sorts those that pass and keeps the first ones. With *No ranking* all of them survive. With any other, **Survivors (%)** sets how many are kept, as a share of all the creatures at the end of the generation. A red notice warns about *Goal Distance* with the filter *Inside Reproduction Area*, where it says little.
  - With the ranking *Gene Trait*, two more selectors appear: **Trait gene** (Stamina, Mass at birth, Detect radius or Oscillator period) and **Order** (*Highest values* or *Lowest values*). They are kept in the constants `SELECTION_GENE_TRAIT` and `SELECTION_GENE_TRAIT_ORDER`. If the action of the chosen trait is not enabled, a red notice says that the survivors will be random.
- **Sensors and actions:** they are shown in groups of related items, such as *Touch (neighbouring cells)*, *Prey* or *One-cell moves* (the groups are in `simulation/creature/brain/sensorActionGroups.ts`). The checkbox of a group ticks or unticks all of its items at once; it is half-ticked when only some are enabled, and the counter beside it says how many. A group that holds every enabled item cannot be unticked, since at least one sensor and one action must stay enabled. The groups only change how the tab shows them: genes still use the order of the tables in [Sensors, actions and genes](../reference/sensors-and-actions.md). Each enabled sensor and action has a **Cost** field below it (the trait genes of the actions have none): the mass a brain spends in each step it runs for reading that sensor or being connected to that action. It starts at 0. Genes point to sensors and actions by their position in the list of enabled items. If you change the list and click **Update simulation**, the genes of the living creatures are rewritten so that their brains stay the same ([details](../reference/sensors-and-actions.md#changing-the-decoding-during-a-run)). The genomes kept in the draft are rewritten as soon as you tick or untick a sensor or action or change **Max neurons**: the species of generation 1 of *Lab Species* and the plant genes. *Top species in the loaded file* rewrites the genomes of the file for the draft when it shows their colour.
- **Max neurons:** with **Update simulation** the brains stay the same too. The new neurons are used as mutations reach them.
- **Disabling a sensor or action, or lowering Max neurons:** these can change some brains. Genes that use a disabled sensor or action are deleted, and neurons not below the new Max neurons connect to another neuron. The bar above the settings says how many creatures would get a different brain before you apply the changes.
- **Invalid values:** a field rejects a value out of range and shows the allowed range. When you leave the field, it goes back to the last valid value.

### Ideas to try

| Experiment | Change |
|---|---|
| Does evolution still work with fewer mutations? | Set Mutation probability to 0.001 and restart. |
| Do bigger brains solve harder maps? | Raise Max genome size to 16 and Max neurons to 4. |
| Large and gradual changes together | Set Mutation probability to 0, Insertion/Deletion probability to 0.05 and Max genome size to 16 (genes appear and disappear), Weight drift probability to 0.3 with a step of 0.25 (weights change slowly), and Species weight threshold to 1. |
| How much does a single sense matter? | Disable Horizontal Position and restart. |
| Reward travelling instead of a place | Filter: Alive at the End. Ranking: Greatest Distance. |
| Make a trait gene evolve (for example, creatures that think less often or are born heavier) | Enable the trait's action (Stamina, BirthMass, DetectRadius or OscillatorPeriod) and choose Ranking: Gene Trait, with that trait and Highest or Lowest values. |
| Harder goal | Make the reproduction area smaller in the [Map editor](map-editor.md). |
| Solve a maze | Draw the walls with obstacles, a spawn area at the entrance and a reproduction area at the exit, and choose Filter: Alive at the End and Ranking: Goal Distance. |

## Simulation

The options of the running simulation. They have no draft: a change applies at once, also while paused, and never shows as a pending change in the Scenario tab. **Update simulation** and **Restart** keep them.

The tab is a list of lines: the name of the option, its field, one sentence about it and, when it needs more, a **?** that shows the full explanation while the mouse is over it (or it has the focus). From top to bottom: the run options (simulation code, fixed seed, restart criterion), the chart, the view options (objects, water, phenotype mode), and two collapsible sections, **Radiation** and **Log**, closed at first.

- **Simulation code:** a name for the run, used in the names of saved files, images, GIFs and logs. Changing it renames the running simulation straight away. **Restart**, and the automatic restart after an extinction, keep a code you chose. They also keep the code when the seed is fixed and the scenario has not changed, because the restart repeats the same simulation. Otherwise they pick a new random one.
- **Fixed seed:** off, every **Restart** picks a new random seed. On, every **Restart** repeats the same simulation (same settings and map); change the number to get another one. Turning it on fills in the seed of the running simulation. The sentence next to it shows the seed of the running simulation, and **fix it** fixes that seed later, so you can repeat a run you liked. The seed only takes effect at the next **Restart**: the running simulation keeps its random sequence.
- **Restart when:** when the simulation starts again from generation 1, as it does after an extinction (it waits one second first, with the last world on the map). *No creatures are alive* is the classic behaviour. *No animals are alive* also restarts when the last animal dies (only plants are left), and *No large animals are alive* when the last large animal dies (only plants and small animals are left), which is useful to keep trying until predators survive. Those two only act once the run has had such animals, so a run that never had them is not restarted. It always restarts when no creature is alive. A change applies at once, and it is saved with the simulation. **Automatic restarts**, in the sentence next to it, counts the restarts the simulation made by itself, after an extinction or by this criterion, since you last pressed **Restart** or loaded a simulation. **Update simulation** keeps the count.
- **Chart:** what the chart shows. For now there is one kind, **Evolution**, and the **Evolution** line under it chooses which evolution chart (see [Evolution chart](#evolution-chart)). Under the chart are the run times.
- **Show objects:** draws the areas of the map (reproduction, spawn, rain and radiation areas) on the world. Turn it off to see the creatures under them. Obstacles are always drawn. Hidden areas still act as usual, and saved images and GIFs leave them out too. It is a view option: a [saved file](files.md#save) keeps it and loading the file sets it again, and it is on again when the page is reloaded.
- **Show water:** paints every empty cell of the world from grey (no water) to blue (full), by its water as a percentage of the cell's capacity. It is a viewer option: it is off when the app opens, a [saved file](files.md#save) keeps it, and it redraws the world at once, also while paused. Because it is drawn on the world canvas, GIFs recorded while it is on show the water too.
- **Show mutations:** in continuous runs, a yellow ring grows from the cell of every creature born with a mutated genome and fades out. A child is marked when its genes are not the same as its parent's, also after a weight drift that keeps it in its parent's species. Each ring lasts under a second of real time, whatever the speed of the simulation, and at most 30 are drawn at once, the most recent ones. Generational runs are not marked. It is a viewer option: it is on when the app opens and a [saved file](files.md#save) keeps it. The rings are drawn above the world, like the selection ring, so saved images and GIFs leave them out.
- **Show bitten plants:** an outline goes around every living plant that an animal bit in the last 20 steps, and around every cell where an animal ate a whole plant (the bite left it without mass) in those steps. It is opaque on the step of the bite and fades out step by step, so at a high speed it disappears sooner. The outline is drawn around the cell, so it can be seen with the herbivore that is eating standing on the plant. It is grey by default, so it does not stand out; the colour square next to the checkbox changes it. In generational runs the marks start over with each generation, and in continuous runs they carry on across it. It is a viewer option: it is on when the app opens and a [saved file](files.md#save) keeps it and its colour, and like the mutation rings it is drawn above the world, so saved images and GIFs leave it out.
- **Phenotype mode** only changes how creatures are coloured: by genome, so each species has its own colour; by trophic level (green plants, blue small animals, red large animals); with green plants, where plants are shades of green and every other species has its own colour that is not green; or by mobility, where plants are green, animals that cannot move are orange and animals that can move are blue (an animal can move when its brain is connected to a movement action), and each species has its own shade of that colour; or by genus, with one colour for each genus (green plants; orange still and blue mobile small animals; purple still and red mobile large animals), again with a shade for each species; or by [fitness](#fitness-phenotype-mode). The creatures are recoloured straight away.

#### Fitness phenotype mode

The hue of a creature is its trophic level (green plants, blue small animals, red large animals, grey for unclassified ones), and its shade goes from pale to intense with the **Fitness variable**, a selector that appears below the mode:

| Variable | What it shows | Scale |
|---|---|---|
| Food gained (default) | The mass it gets per step of life: from photosynthesis for plants, from its prey for animals | The record of its trophic level |
| Children | Its children per step of life | The record of its trophic level |
| Stamina, Mass at birth, Detect radius | The trait its genes give it | Fixed: every value the settings allow (mass at birth, on a logarithmic scale of the factor of its gene, so the middle is the usual mass) |

- **The record** is the highest 95th percentile the creatures of that level have reached in the run, without counting those at 0. It never goes down, so a world that gets more intense over the generations is a population that does better. When a level beats its record, the same value looks paler than before: the legend under the world gives the top of each level, per 100 steps.
- The record starts when the mode is turned on and starts again with another variable, a restart or a loaded file.
- Creatures younger than 20 steps count as if they had lived 20, so newborns look pale.
- Food and children need metabolism: without it they are always 0. A trait only varies when its action (Stamina, BirthMass or DetectRadius) is enabled.
- A loaded file keeps the age of the creatures but not what they had eaten or their children, so in food and children they look paler than they should until they are replaced by new ones.
- The boxes of the species in the Population tab have the average shade of their creatures. The species lists of the Scenario and Lab tabs, which have no living creatures, have the middle shade of their level.

### Evolution chart

![Fitness chart](images/tab_stats.png)

**Evolution** chooses one of these charts:

- **Fitness**, followed by the name of the fitness value, for example *Fitness (Survival rate (%))*; in continuous runs it is *Population per generation*. It plots the fitness value of every generation.
- **Passed the filter**: the share of the creatures of each generation that passed the filter of the selection method, in % of those it started with. Only generational runs have it, and generations saved before version 0.9.12 are left out. Use it with a ranking, where the number of survivors hardly changes.
- **Population**: the creatures alive, counted every few steps. Only runs with metabolism count them.
- **Phase space**: one population against another, for example plants and small animals, from the same counts as **Population**.
- **Water**: the water in the cloud, the cells, the plants and the animals, counted with the population. Only runs with metabolism count it.

Until you choose one, the chart is **Population** in continuous runs with metabolism and **Fitness** otherwise. The choice is a viewer option: it is not saved, and it lasts until the page is reloaded. Choosing **Population**, **Phase space** or **Water** in a run without metabolism shows a note instead of a chart.

#### Fitness

The chart plots the **fitness value** of every generation. The ranking defines what fitness means, and the name in the list changes with it:

| Ranking | Fitness value | Meaning |
|---|---|---|
| No ranking, Random | Survival rate (%) | Share of the population that survived, without the copies of [fixed species](../reference/population-and-selection.md#fixed-species-every-strategy). With the filter *Born During the Generation* it can be above 100 |
| Greatest Distance | Distance index | Longest distance covered |
| Goal Distance | Progress to goal (steps) | Most steps gained towards the goal, along free cells |
| Greatest Mass | Greatest mass | Heaviest animal |
| Photosynthesis | Mass from photosynthesis | Most mass gained from photosynthesis |
| Plant Mass Eaten, Animal Mass Eaten | Plant mass eaten, Animal mass eaten | Most mass gained eating plants or animals |
| Prey Caught | Prey caught | Animals killed by all the creatures |
| Hunting Efficiency | Hunting efficiency (%) | Best animals killed ÷ attacks, with at least 3 kills |
| Energy Efficiency | Energy efficiency (%) | Best mass gained ÷ mass spent |
| Most Children | Most children | Most children of a survivor |
| Gene Trait | The trait: Stamina, Mass at birth, Detect radius (cells) or Oscillator period (steps) | Value of the best survivor (the smallest with *Lowest values*) |
| Simplest Brain | Brain activity (connections per step) | Lowest activity among the survivors: lower is better |
| *(continuous runs)* | Population | Creatures alive at the end of the generation. The births and deaths of the last generation are shown above the chart. |

**Last generation**, above the chart, is the value of the last generation, followed by how many creatures passed the filter and how many survived (the same as `maxFitnessValue` in the logs and the headless runner). The horizontal axis is the generation and the vertical axis the fitness value; the values at both ends of each axis give the scale, and hovering the chart reads one generation. The curve is smoothed.

Typical shapes:

- **A long flat start, then a jump.** The population found a strategy by chance and it spread. In the screenshot, the jump is where the loaded run reached generation 5574.
- **A plateau below 100%.** The current brains have hit their limit. More genes or neurons, or more time, may help.
- **A sudden drop.** A change to the settings or the map made the old strategy useless.

#### Population

Creatures alive by trophic level, counted every *x* steps, where *x* is a tenth of the shorter of **Maximum age** and **Steps per generation** (at least 1), in runs with metabolism (generational or continuous). The x axis is the step since the run started, across generations; with the mouse over the chart, and above it for the last count, the step is shown as the generation and the step inside it, with the total in brackets (*Generation #3, step 50 (650 in total)*). The last count, and in continuous runs the births and deaths of the last generation, are shown above the chart. Every count is shown, without smoothing. **Show** chooses how the creatures are split: **Trophic levels**, the default, draws plants (green), small animals (blue) and large animals (red); **Trophic levels normalized** draws the same lines, each divided by its own maximum over the run (so every line peaks at 1, and the mouse shows the value as a share of that maximum), to compare when each level rises and falls even when their sizes are very different, such as plants and carnivores; **Plants and animals** draws plants (green) and every other creature (red); and **Genus** one line for each [genus](../reference/sensors-and-actions.md#genus), in the colours of the *Genus* phenotype mode: plants green, small still animals orange, small mobile ones blue, large still ones purple and large mobile ones red. In *Trophic levels*, *Trophic levels normalized* and *Genus*, unknown creatures are a grey line, shown only once there have been some. **Show** is a viewer option that is not saved, and it is missing for files saved before the genera were counted, which only have plants and animals and always show *Plants and animals*. The counts are saved with the stats.

#### Phase space

The size of one population against the size of another, to see whether they settle, cycle or collapse. Each count of the **Population** chart is a point, and a line joins the counts in order, from pale (the oldest) to dark (the latest). A hollow circle marks the first count shown and a red dot the last one. Time has no axis: move the mouse over the chart to read the closest count, with its generation and step.

- **Horizontal** and **Vertical** choose the two populations: plants, small animals, large animals, or all the animals together (every creature that is not a plant). Files saved before the genera were counted only have plants and animals.
- **Counts** chooses how much of the run is drawn: the whole run, or only the last 500 or 100 counts, to look at the latest cycles without the start of the run.

Both axes start at 0, so a line that reaches an axis means that the population of the other axis has died out. Each axis has its own scale. Typical shapes:

- **A cloud around one place**: the two populations are in balance, with some noise.
- **Loops**: they rise and fall in turns. With the prey on the horizontal axis and the predator on the vertical one, the loops usually go anticlockwise.
- **A spiral inwards**: the cycles fade towards a balance. **Outwards**: they grow, and may end in an extinction.

The choices are viewer options and are not saved.

#### Water

The water in the cloud, in the cells, in the plants and in the animals over time. It is counted with the population and saved with the stats; files saved before it have no water to show. It rains a little every step, so each rain has no mark: above the chart is how much it rained in the last interval, and a dashed red line marks the counts with steps in which the rain fell short because the cloud had too little water (it shared what it had). A vertical line marks each first rain: at the start of the run and, in generational runs with the classic selection methods, after the water is reset between generations. Runs saved before version 0.7.0 rained between generations in generational runs, and their vertical lines mark those rains.

#### Run times

Below the chart, **Total time** is the time spent running the simulation, **Last generation duration** is how long the last generation took to compute, and **Steps per second** is how many steps were computed during the last second. Use it to compare the speed controls: the step counter of the control bar is redrawn at most once per frame, so it looks the same at very different speeds.

### Radiation

Sends radiation pulses into the running simulation (see [Radiation](../model/world.md#radiation)). Set **Pulse radius** (cells) and **Pulse intensity** (the radiation added at the centre), and check **Click on the world to send a pulse**: each click on the world then raises the radiation around the clicked cell, at once, also while paused, instead of selecting a creature or a cell. Turning it on leaves [place mode](lab.md#placing-creatures-on-the-world), and place mode turns it off. While paused, moving the mouse over the world draws the circle the pulse would cover. **Highest radiation** is the highest level of any cell, and **Pulse radiation left** the radiation the pulses added that has not decayed yet. **Show radiation in cells** paints each cell purple, more opaque the higher its radiation. The pulse settings and the two checkboxes are viewer options: they are off (or at their defaults) when the app opens and are not saved, except **Show radiation in cells**, which a [saved file](files.md#save) keeps. How fast a pulse decays is **Radiation half-life**, in the Scenario tab.

### Log

The **Log** section saves tables of species and creatures as CSV files, one row per species or creature, to analyse a run outside the app (a spreadsheet, Power BI, Python). Every save downloads one `.zip` with the CSV files: besides the species and creatures, a file with the settings of the simulation, a file of the world (the population by genus and where the water is: cloud, cells, plants and animals) and a `.sim` with the simulation as it is then (for a recording stopped by a restart, a load or an extinction, the recorded simulation just before), to load it later. The [log analysis page](log-analysis.md), linked from the section, reads the zip as it is. What each file contains, column by column, is in [The log files](../reference/log-file.md).

A species here is a lineage: creatures with the same genome **and** the same origin (or, with a Species weight threshold above 0, with weights close to the genome of the species). The same genome reached from two different species is two species. See [Species](population-and-brains.md#species).

- **Files**: **Species** and/or **Creatures**.
- **Which ones**: **All**, or **Marked in Population**: the species and creatures marked with **Mark for log** in the Population tab. The marked ones are listed below, with **×** to unmark one and **Clear marks**. With marked species, the file of creatures has their creatures too. The marks are not saved with the simulation.
- **Save snapshot** downloads the zip of this moment: the species of the current generation and the living creatures (and, with **Creatures: also the dead**, the ones that died in this generation).

A **recording** adds rows at the end of every generation until it is stopped. Choose **From** (*Now*, or *Generation 1*, which restarts the simulation like **Restart** and records from its first step) and press **Start recording**. While it records, the button is **Stop recording**.

- **Recording** says what it is doing: *Recording*, *Stopped*, *Stopped: the recording reached Maximum rows*, or *Stopped: the simulation was restarted, loaded or died out*. After a restart (also the automatic one after an extinction), **Continue recording** goes on with the same recording; its generations start again at 1.
- **Rows**, out of **Maximum rows**, with *(not saved)* when there are rows that have not been saved, and the **Generations** in it.
- **Save recording** downloads its zip; **Delete recording** deletes it. **Start recording** and **Delete recording** ask first when there are rows that have not been saved.

The **log analysis** page, linked from the section, reads the zip of a log without unpacking it (or the loose files of an older log or of the headless runner) and shows it in four tabs ([details](log-analysis.md)):

- **Report**: which species did best and why, which mutations helped, how complex the brains got over time, and a diagnosis of the settings to change.
- **Species tree**: the species over time, each one branching from the one it came from. Record the species from *Generation 1* with **All** for it: every species seen in a generation gets a row at its end, also the ones that died out, with the species it came from. Click a species (or find it by its id) to see everything the file has about it, and add it to the comparison.
- **Compare species**: up to 8 species side by side, with their success, brain, demography, causes of death, mass balance and behaviour, how each pair is related, and observations drawn from the differences.
- **Energy lab**: the mass of a plant and an animal step by step, with the constants and species of the `.sim` in the zip.

**Options** (the `LOG_*` constants) apply at once, also while paused, and are saved with the simulation; the Scenario tab does not show them as pending changes. A recording keeps the options it started with.

- **Also every (steps)**: a recording also writes rows every this many steps. 0 (the default) writes only at the end of each generation.
- **Creatures: also the dead** (default on): a recording writes each creature that dies once, after its death; a snapshot writes the ones that died in this generation.
- **Creatures: genome** adds the genome of each creature. It is always in the file of species.
- **Species: list of living creatures** adds the keys of the living creatures of each species.
- **Number format** sets the decimal separator: `es-ES` (1,5) or `en-US` (1.5).
- **Maximum rows**: a recording stops at this many rows.

The zip is compressed while the simulation goes on: the section says *Compressing…* and then the name of the file. The rows are copied when **Save** is pressed, so a recording can keep running meanwhile. To use the CSV files in a spreadsheet, unpack the zip with any zip tool.
