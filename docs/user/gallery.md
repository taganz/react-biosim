# Simulation gallery (/galeria)

`/galeria` is a collection of simulations that have been tried and work, in English, Spanish and Catalan: it follows the language chosen in the simulator (see [Getting started](getting-started.md#language)), and has the same selector at the top right. Each one has a card on the index, with a thumbnail, a title and a sentence, and a page of its own where the user watches it run, reads what it wants to show, and can open it in the simulator to go on working with it. The About tab of the simulator links to it.

## The index

A card per simulation of the catalog, in the order of the catalog: thumbnail, title, sentence and tags. A simulation marked `provisional` has a yellow *provisional* tag. A card leads to `/galeria/<slug>`.

## The page of a simulation

| Part | What it does |
|---|---|
| **The world** | The simulation, paused at its first stage. The areas of the map are shown (unless the file's view options hide them). Below it, what the colours mean, and three boxes: the generation, the step of the generation, and the share of survivors of the last generation that ended. A continuous run has no selection, so instead of the survivors it shows how many plants, herbivores (small animals) and carnivores (large animals) are alive |
| **▶ Resume / ⏸ Pause** | Runs or pauses it. **↺ Start again** loads the stage on screen again |
| **Speed** | *Slow* (a step every 30 ms), *Normal* (a redraw every 2 steps), *Fast* (every 20) and *Very fast* (every 300, about a generation per redraw in most simulations) |
| **Jump to another moment** | A button for each stage: files of the same run saved at different generations, so that the user sees the before and the after without waiting for evolution. Loading one pauses the world there |
| **Open in the simulator** | Opens the stage on screen in the simulator (`/`), in the same tab, as **Load** would: a setup starts a new run, a stage with creatures goes on from its generation. It uses the same hand-over as the [headless launcher](headless-launcher.md) (IndexedDB and `/?open=headless`) |
| **🎯 Goal** | What the simulation wants to show |
| **🧪 Initial conditions** | Read from the file of the first stage when the site is built, so they are always those of the file: world size, kind of simulation and steps per generation, population, how generation 1 is born, the selection method (not in continuous runs, which have none), the mutation probability, metabolism, the objects of the map, the species of generation 1 (with lab species), and, folded, the sensors and actions. They are written in the three languages when the page is built |
| **📈 How it develops** | What happens as it runs, written by whoever added it |
| **🔧 To try in the simulator** | Optional: changes the user can try once it is open in the simulator |

The labels above are the English ones. The titles of the browser tab and the descriptions for search engines are in Spanish, as the pages are built once for every language.

The world is run by [`GalleryWorld`](../../simulation/gallery/GalleryWorld.ts), a `WorldController` and a `WorldCanvas` of its own, like the classroom pages: it does not touch the simulator's store.

## Adding a simulation

A simulation is a folder in `public/galeria/<slug>/` and an entry in [`simulation/gallery/catalog.ts`](../../simulation/gallery/catalog.ts). The slug is the address, in lowercase words joined by hyphens (`plantas-poca-agua`).

1. **Run it with a fixed seed** with the [headless runner](headless-runner.md), so that the stages are of one run and the run can be repeated:

   ```bash
   npm run sim -- --base mi-escenario.sim --generations 150 --seed 7 --name galeria-mi-escenario
   ```

   `results/galeria-mi-escenario/setup.sim` is the first stage, and `final.sim` the last one. For a stage in between, run fewer generations with the same seed (the run repeats), or continue `final.sim` with `--resume` for a later one.
2. **Copy the stages** to `public/galeria/<slug>/`: `setup.sim`, and the later ones as `gen-<n>.sim`. A stage saved by the runner after `n` generations starts at generation `n + 1`.
   To hide the areas of the map on the page (and when the stage is opened in the simulator), add `"viewOptions": { "showObjects": false }` at the top level of every stage. Obstacles are always drawn.
3. **Make the thumbnail**, `thumb.png`: a square picture of the world at an interesting moment, about 500 px wide. The simplest way is to open the page of the simulation with `npm run dev`, run the last stage for a moment, pause it and take a screenshot of the world.
4. **Add the entry** to `GALLERY` in `catalog.ts`: title, sentence, goal, development, what to try, legend, stages (file, label and the generation each one starts at) and tags, each text in Spanish, English and Catalan (`{ es, en, ca }`). Write what you saw in the run, with its numbers, not what you expected.
5. **Check it**: `npm test` runs `__tests__/gallery.test.ts`, which checks that the files are there, that the stages are in order, that every text is in the three languages with as many paragraphs in each, and that each stage loads at its generation and runs one generation with the current engine.

When a new version of the app changes what a genome does, that test tells which stages no longer load or run; the stages saved before may also behave differently. Make them again with the same command and seed, and check that the texts still say what happens.

## Files

| File | What it has |
|---|---|
| [simulation/gallery/catalog.ts](../../simulation/gallery/catalog.ts) | The simulations and their texts, in the three languages |
| [simulation/gallery/describeSimulation.ts](../../simulation/gallery/describeSimulation.ts) | The initial conditions, in each language, from a `.sim` file |
| [simulation/gallery/GalleryWorld.ts](../../simulation/gallery/GalleryWorld.ts) | The world of the page: load, pause, resume, speed |
| [components/gallery/](../../components/gallery/) | The index and the page of a simulation |
| [app/galeria/](../../app/galeria/) | The routes. The pages of the simulations are built with the site, one per entry of the catalog |
| `public/galeria/<slug>/` | The stages and the thumbnail of each simulation |

The first simulation, *Giro a la derecha* (`hacia-la-derecha`), is a stand-in (`provisional`) made from the demo scenario *turn right*, 150 generations with seed 7.

*Plantas, herbívoros y carnívoros estables* is the demo scenario *Plants, herbivores, carnivores stable (aula6)*, 150 generations with seed 7, with a stage after 7 generations, when the herbivores peak. Its stages hide the areas of the map (`viewOptions`):

```bash
npm run sim -- --base "public/demo-scenarios/sim aula6 estable.sim" --generations 150 --seed 7 --max-restarts 0 --name galeria-aula6
```

The three species also lasted 150 generations with seeds 1 and 2. Its Lotka-Volterra parameters are in [experiments/lotka-volterra-notes.md](../../experiments/lotka-volterra-notes.md).
