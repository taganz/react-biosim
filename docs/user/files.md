# Files: load, save and export

![Files tab](images/tab_files.png)

The **Files** tab is the first tab. It loads scenarios and files, saves the simulation and exports images and GIFs.

## Load scenario

- **Demo scenarios** loads one of the [scenarios](scenarios.md) that come with the app.
- **Load .sim file** loads a `.sim`, `.txt` or `.json` file saved with **Save to file**. A setup starts a new run from generation 1. Files from older versions of the app, such as those in `_scenarios/`, may not load: if one fails, the message explains why.
- **Open in simulator**, on the [headless launcher](headless-launcher.md) page, opens the simulator with a result loaded the same way, at the generation where its run stopped; a message under the control bar says so.

Loading a `.sim` file **resumes** the saved run: it continues from the saved generation with the saved creatures. The Scenario draft and the speed controls are updated to match. Loading keeps the simulation as it was: if it was paused, the loaded world waits paused until you press **Play**; if it was running, it goes on running. A message tells you whether the load worked or why it failed.

## Save

- **Save to file** downloads the whole simulation as `sim <code> generation <n>.sim`: settings, map, creatures, species and stats. It does not show the file's content.
- **Setup only** (off by default) saves only the settings and the map, as `sim <code> setup.sim`: no creatures, water or stats. Loading it starts a new run from generation 1 with the simulation code of the file.
- **View options:** every saved file, full or setup, also keeps the view options of the [Simulation](settings-and-stats.md#simulation) tab: **Show objects**, **Show water**, **Show radiation in cells**, **Show mutations** and **Show bitten plants**, with the colour of its outline. Loading it sets them as they were saved. Files saved before version 0.8.2 do not have them and leave the options as they are.
- **Show JSON to copy** shows the same content as text, so you can paste it into a message or an issue. It cannot be loaded back by pasting: save it as a `.sim` file first.
- **Include the stats history** (off by default) adds the fitness history of every generation. It has one short row per generation, about 70 KB for 500 generations, while the genomes usually take far more: in a save with about 5,000 creatures it was 4% of the file. Without it the fitness chart starts empty when you load the file.

During a **pause between generations**, or the one-second wait before a restart after every creature dies, both buttons wait until the next generation has started and then save it.

A saved file is plain JSON. You can open it in a text editor to change values that are not in the UI, such as the metabolism constants (see [parameters](../reference/parameters.md#not-in-the-ui)).

To edit the brains of species, send them to the [Lab](lab.md). **Include the lab species**, ticked by default, adds the species of the Lab to the saved file, and loading the file puts them back in the Lab, which loses the species it had before ([details](lab.md#saving-the-lab-in-a-sim-file)). To take only some species to another scenario, use **Export selected** in the Lab ([details](lab.md#exporting-species-to-another-scenario)).

## Images and GIFs

- **Save PNG image** downloads the current picture of the world as `sim <code> generation <generation>.png`, the same pattern as the GIF and `.sim` files.
- **Record GIF** records the **next** generation, from its first step to its last. While it records, the button shows how many steps have been captured. When the generation ends, click **Download GIF**. Rendering a long generation can take a while.

Tip: set **Pause between steps** to 0 and **Immediate steps** to 1 while recording. Every step is then a frame, and the GIF does not take longer to record than it needs to.
