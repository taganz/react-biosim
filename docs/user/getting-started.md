# Getting started

react-biosim runs in the browser. Open the [live demo](https://biosim.rdalmau.com), or run it locally with `npm install` and then `npm run dev`.

![The app with the "Turn right generation 5574" scenario loaded](images/app_overview.png)

The screen has three parts:

- **The control bar** (top). Shows progress and holds the [magnifier](#look-closer-the-magnifier) button, the speed controls, Restart and Play / Pause. It stays at the top of the screen when you scroll. In narrow windows it drops the title first and then the names of the buttons, which keep their icons.
- **The world** (left). Each coloured square is a creature. Shaded rectangles are areas: blue for reproduction, yellow for spawn, green or red for health. Dark grey rectangles are obstacles. The top-left corner shows the current generation. Below the world, a legend gives the **goal** of the run (what the selection method rewards) and the colours of the areas and obstacles on the map, and, in the *Fitness* phenotype mode, the scale of the shades. On a wide screen the world and its legend stay in view while you scroll the tabs, and they are never taller than the window. When the tabs have little width, as in a window of 1024 to 1279 px, their names are smaller, and in the Simulation tab the explanation of each option goes below it.
- **The tabs** (right). Use them to load scenarios, inspect creatures, read the fitness chart, change settings, edit the map and save your work. The row of tab names stays under the control bar when you scroll, so you can switch tabs from anywhere.

## 1. Load a scenario

The app opens with a simple scenario already running: creatures must reach the darker area on the right. To try another one, open the **Files** tab and pick it from the **Demo scenarios** list. A message confirms when it has loaded.

![Files tab](images/tab_start.png)

Some scenarios start from generation 1. Others resume a long run that has already evolved, so you can see the result straight away. [Scenarios](scenarios.md) describes each one.

## 2. Watch it evolve

Each **generation** lasts a fixed number of steps (300 by default). At every step, each creature reads its sensors and decides whether to move. When the generation ends:

1. The creatures that reached the goal survive. In most scenarios, the goal is to stand inside a blue reproduction area.
2. A new generation is created from copies of the survivors' genomes. A few copies mutate.

In the first generations creatures move almost at random. After tens or hundreds of generations, most of them head for the goal. The **Survival rate (%)** chart in the **Simulation** tab, open from the start, shows it climb (see [Scenario, simulation and tools](settings-and-stats.md)).

### Look closer: the magnifier

The magnifier button in the control bar opens a floating panel with part of the world enlarged, while the whole world stays in view. A blue frame on the world marks the part it shows.

![The magnifier over some plants and herbivores](images/magnifier.png)

- **Follow selected** keeps the selected creature in the middle. If it dies, the magnifier stays where it was. At the start of a generation it moves to the creature that is selected then.
- Without a selected creature, or with **Follow selected** off, the magnifier goes to the cell you click on the world. Drag inside it to move the view; this also turns **Follow selected** off.
- **−** and **+**, or the mouse wheel over it, change how much it shows: 81, 41, 21 or 11 cells on each side, or the whole of a smaller world.
- A click inside it does the same as a click on the world: it selects a creature or a cell, or places a creature or sends a radiation pulse when those tools are on. Creatures are much easier to hit here.
- **Slow motion** runs five steps per second (the same as **Pause between steps** at 200 and **Immediate steps** at 1). Turn it off to go back to the speed you had. It stays on when you close the magnifier.
- **One step** pauses the simulation and runs a single step each time you press it.
- Drag it by its title to move the panel.

With 41 cells or fewer on each side, creatures show more than their colour:

| Mark | Meaning |
|---|---|
| Shape | A disc is a plant, a small square a small animal and a larger one a large animal. A plant shows around the small animal standing on it. Creatures that are neither plant nor animal fill the cell. |
| Triangle | The direction of the last move: solid if the creature moved in this step, faint if it is still. No triangle: it has not moved, or its last try was blocked. |
| Bar | Its mass, with 21 cells or fewer and metabolism on: empty and red when it is about to starve, full and green at its maximum. |
| Red line and square | An attack, from the attacker to the cell it attacked, fading out over 4 steps, at any zoom. Dashed if it bit nothing. |

It draws the same as the world, with the water, radiation, bitten plants and mutation rings if they are shown, except for the numbers of the spawn zones. PNG images and GIFs save the world without the magnifier.

## 3. Control the speed

![Control bar](images/control_bar.png)

| Control | What it does |
|---|---|
| Generation / Step | Current generation, and the current step out of the steps per generation. |
| Survivors | Share of the population that survived the last generation. With a ranking, which always keeps the same share, it shows instead the fitness of the last generation, the last value of the fitness chart: for example **Distance index**, **Greatest mass** or **Progress to goal** (in steps). *Random* still shows the share. |
| Pause between steps (ms) | Slows the simulation down. Use 50 or 200 to follow individual creatures. |
| Pause between generations (ms) | Holds the last step of each generation on screen so you can see who survived. |
| Immediate steps | Steps computed before the world is redrawn. **200 runs at full speed.** Choosing 20 or 200 sets both pauses to 0. |
| Restart | Starts again from generation 1: all evolution so far is lost, so save it first in the Files tab if you want to keep it. From generation 10 on it asks first; before that it restarts straight away. If the simulation was paused, it stays paused with the new creatures on the map until you press Play. |
| Play / Pause | Stops and resumes the simulation. |
| Language | The language of the app: English, Español or Català. |

**Keyboard:** Space plays or pauses the simulation and R restarts it, when the focus is not on a field or a button.

The speed controls open from the **Speed** button, in a panel over the page. Click anywhere else to close it. Survivors (or the fitness) is shown on screens at least 1024 px wide. On phones the Speed and Restart buttons show only their icons.

The time spent running the simulation is shown under the fitness chart in the **Simulation** tab.

## Language

The app is in English, Spanish and Catalan. The first time it opens it takes the language of the browser (Catalan or Spanish if the browser asks for them, English otherwise); the **Language** selector in the control bar changes it, and the browser remembers the choice for the next visit. The [gallery](gallery.md) and the [headless launcher](headless-launcher.md) follow the same choice and have the same selector. The [classroom pages](classroom-page.md) have their own address in each language instead.

The pages are first drawn in English and switch to the chosen language as soon as they load. The names of sensors and actions (`MoveEast`, `Photosynthesis`…), the names of species, the setting names in the Constants section and some error messages stay in English in every language: see [Known issues](../known-issues.md).

## 4. Look inside a creature

Click any creature in the world. A ring marks it, and the **Population** tab shows its species and its neural network. Pause first, or slow the simulation down, so the creature stays still while you click. Click an empty cell to see its water and the map objects on it. See [Population and brains](population-and-brains.md).

## Next steps

- [Population and brains](population-and-brains.md): species, neural networks, genomes
- [Scenario, simulation and tools](settings-and-stats.md): change the rules and measure the results
- [Map editor](map-editor.md): draw your own world
- [Lab](lab.md): edit species and send them to the scenario
- [Files](files.md): load scenarios and files, save, export images and GIFs
- [Scenarios](scenarios.md): what each included scenario shows
