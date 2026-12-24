# Headless runner

`npm run sim` runs a simulation in Node, without the browser and without drawing. It runs as fast as the CPU allows, writes its results to a folder, and is the way to run experiments from a script or from Claude.

```bash
npm run sim -- --generations 200 --name first-try
```

To run it from the browser instead, with several seeds at once and a form for the options, use the [headless launcher](headless-launcher.md) page, `/headless`.

Everything after `--` goes to the runner. The code is in [scripts/sim.ts](../../scripts/sim.ts) (command line and files) and [simulation/headless/runHeadless.ts](../../simulation/headless/runHeadless.ts) (the run).

## What it does

1. Takes a **base**: the settings the app opens with (`startup`, the default) or a `.sim` file saved from the app.
2. Applies the **overrides**: settings you change, written as a part of the `.sim` file.
3. Starts a new run from generation 1, or with `--resume` continues the run saved in the base file.
4. Runs until the requested number of generations has finished, or until a [stop condition](#stopping-at-a-target-or-when-it-stalls) is met, then writes the results, `final.sim` included.

It uses the same code as the app: the base goes through the same deserializer as **Load**, and the loop is `WorldController`'s. Only two things differ:

- the speed settings are forced: no pauses (not even the one-second wait before a restart after an extinction), and a redraw event every 1000 steps;
- constants missing from an older `.sim` file are taken from the defaults.

## Options

| Option | Default | Meaning |
|---|---|---|
| `config.json` (first argument) | none | A config file, see below. The options below override it. |
| `--base <startup\|file.sim>` | `startup` | Settings to start from |
| `--resume` | off | Continue the run saved in the base file: its creatures, or the genomes of a file saved at the start of a generation. Without it, a `.sim` file is used as a setup and the run starts at generation 1. |
| `--generations <n>` | 100 | Generations to complete |
| `--name <name>` | config file name, or `run` | Name of the run |
| `--out <dir>` | `results/<name>` | Output folder. Files in it are overwritten. `results/` is ignored by git. |
| `--set <path>=<value>` | none | Change one setting. Can be repeated. The value is read as JSON (`500`, `true`, `"text"`, `[1,2]`), otherwise as text. |
| `--seed <n>` | the base's `seed`, or a random one | Seed of the random generator. The same seed, base and overrides repeat the run exactly. With `--resume` it replaces the random state saved in the file. |
| `--log` | off | Record the [log](../reference/log-file.md) from the first generation, at the end of every generation, and write `log-settings.csv`, `log-species.csv` and `log-world.csv` (and `log-creatures.csv` with `--set constants.LOG_CREATURES=true`), and `log.zip` with them |
| `--max-restarts <n>` | 5 | Stop when the population has died out more than `n` times. With `--set worldControllerData.restartWhen=noAnimals` (or `noLargeAnimals`) a restart also comes when the animals (the large ones) die out, and counts here |
| `--max-seconds <s>` | no limit | Stop after `s` seconds |
| `--metric <fitness\|survival>` | `fitness` | Metric of `--target` and `--stall`. See [Stopping at a target](#stopping-at-a-target-or-when-it-stalls) |
| `--target <value>` | none | Stop with status `reached` when the metric is at least `value` |
| `--window <n>` | 1 | Average the metric over the last `n` generations |
| `--stall <n>` | none | Stop with status `stalled` when the metric has not improved for `n` generations |
| `--stall-gain <value>` | 0 | How much the metric must rise to count as an improvement |
| `--progress <n>` | 10 | Print a line every `n` generations; 0 prints none |
| `--help` | | Print the options |

## Settings paths

Overrides use the paths of the `.sim` file, which [Parameters](../reference/parameters.md) lists for every setting. The main groups are `worldControllerData` (size, steps per generation, metabolism costs), `worldGenerationsData` (population, selection, mutation, sensors and actions), `waterData` and `constants`.

```bash
npm run sim -- --set worldControllerData.size=64 --set worldGenerationsData.initialPopulation=300 \
  --set worldGenerationsData.mutationProbability=0.01 --generations 500 --name small-world
```

- Objects are merged key by key; any other value, lists included, replaces the old one. To change the enabled sensors, give the whole list.
- Population strategies are given by class name, and selection methods by the names of their filter and ranking, as in the `.sim` file: `--set worldGenerationsData.selectionMethod.ranking=GreatestDistanceRanking`. One of the two can be given alone; the other stays as in the base. The names of selection methods before version 0.9.11, such as `AliveSelection`, still work. See [Population and selection](../reference/population-and-selection.md).
- A path that does not exist in the base is added anyway, and the runner prints a warning: it is probably a typo. `summary.json` lists them in `unknownOverrideKeys`.

## Stopping at a target, or when it stalls

`--generations` is then the most generations the run can take. Each finished generation gives one value of the metric:

- `fitness` (default): the generation's `maxFitnessValue`, the value of the fitness chart. Its meaning depends on the ranking (see [Population and selection](../reference/population-and-selection.md#selection-methods)).
- `survival`: `survivorCount ÷ startingPopulation × 100`, a percentage. It leaves out the copies of [fixed species](../reference/population-and-selection.md#fixed-species-every-strategy), so with fixed carnivores it is the survival of the species that evolve.

With `--window n` the metric is the average of the last `n` generations, which smooths out lucky generations; nothing is checked until there are `n`.

- **`--target value`**: the run stops with status `reached` at the first generation whose metric is at least `value`.
- **`--stall n`**: the run stops with status `stalled` when the metric has not improved for `n` generations in a row: a stuck population that will not get there. An improvement is a value higher than the last improvement plus `--stall-gain`, so with `--stall-gain 2` a rise of 1 does not count. Use a `--window` with it, or a noisy metric keeps setting new records by chance.

Both can be given together, and `--max-seconds` and `--max-restarts` still apply. After an extinction the metric is tracked again from generation 1. Every way of stopping writes `final.sim`, which loads in the app at the generation where the run stopped. `summary.json` has a `stop` entry: the metric, its last value, the best one and its generation, the generations since the last improvement, and the generation the target was reached in.

```bash
npm run sim -- experiments/escape.json --generations 2000 --metric survival --target 80 --window 5 --stall 200 --stall-gain 1 --max-seconds 3600
```

### Several seeds in parallel

Each `npm run sim` is a separate process, so several can run at once, each with its own `--seed` and `--name`. Each one takes a CPU core, so do not start more than the computer has. In PowerShell:

```powershell
1..5 | ForEach-Object { Start-Job -ArgumentList $_, $PWD -ScriptBlock { param($s, $dir) Set-Location $dir; npm run sim -- experiments/escape.json --generations 2000 --metric survival --target 80 --window 5 --stall 200 --seed $s --name "escape-s$s" --progress 0 } }
Get-Job | Wait-Job | Receive-Job
```

Then `results/escape-s<seed>/summary.json` tells, for each seed, whether it got there (`status`) and when (`stop.reachedGeneration`).

## Config file

The same options in a JSON file, handy for experiments you repeat. Keep them in `experiments/`; [experiments/example.json](../../experiments/example.json) is one. Paths in `base` are relative to the config file.

```json
{
  "name": "example-plants-low-mutation",
  "base": "../public/test.sim",
  "generations": 20,
  "overrides": {
    "worldGenerationsData": { "mutationProbability": 0.005 }
  },
  "log": false,
  "maxRestarts": 3,
  "maxSeconds": 600,
  "stopWhen": { "metric": "survival", "target": 80, "window": 5, "stall": 200, "stallGain": 1 },
  "progressEvery": 5
}
```

```bash
npm run sim -- experiments/example.json --generations 50
```

## Output

| File | Content |
|---|---|
| `summary.json` | Status, the [stop condition](#stopping-at-a-target-or-when-it-stalls) and how it ended, generations run, restarts, time, simulation code, seed, the overrides, the last generation and the average of the last 10 generations. The runner also prints it at the end. |
| `generations.csv` | One row per finished generation, separated by `;` like the log |
| `setup.sim` | The settings and map the run started with, and its seed: running it again (`--base results/<name>/setup.sim`) repeats the run. Load it in the app to watch the same configuration; delete `seed` from it to get a different run on every Restart. |
| `final.sim` | The whole simulation at the end, with creatures and stats. Load it in the app, or continue it with `--base results/<name>/final.sim --resume`. |
| `log-settings.csv`, `log-species.csv`, `log-world.csv`, `log-creatures.csv` | The [log](../reference/log-file.md), with `--log` only |
| `log.zip` | With `--log` only: the log files above and `final.sim` in one zip, as the app saves the log. The [log analysis page](log-analysis.md) opens it as it is |

**Status** is `completed`, `reached` (`--target`), `stalled` (`--stall`), `extinct` (the population died out more than `--max-restarts` times) or `timeout` (`--max-seconds`).

**`generations.csv` columns:**

| Column | Meaning |
|---|---|
| `run` | 0, then one more after every extinction: the engine restarts from generation 1 with the same settings |
| `generation` | Generation number |
| `startingPopulation`, `survivorCount`, `births`, `deaths`, `maxFitnessValue` | The generation's stats, as in the fitness chart of the Simulation tab. `startingPopulation` and `survivorCount` leave out the copies of [fixed species](../reference/population-and-selection.md#fixed-species-every-strategy) |
| `durationMs` | Time the generation took |
| `nextPopulation` | Population at the start of the next generation |
| `nextPlants`, `nextAnimalsSmall`, `nextAnimalsLarge`, `nextUnknown` | The same population by [trophic level](../model/creatures.md#genus-and-trophic-level) |
| `filterPassedCount` | Creatures that passed the [filter](../reference/population-and-selection.md#filters) of the selection method. In continuous runs it says nothing |

With `--log`, the recording starts with the run (generation 1, or the saved generation with `--resume`) and goes on after extinctions; their rows start again at generation 1, and `simCode` changes unless the seed is fixed. The `LOG_*` constants of the base choose the files and columns (for example `--set constants.LOG_EVERY_N_STEPS=10`). The recording stops at `LOG_MAX_ROWS` rows; logging creatures in large populations makes big files.

## Running simulations from Claude

Claude Code can run the runner, read `summary.json` and `generations.csv`, and compare runs. Ask in plain words, for example:

- "Run 300 generations of the startup scenario with mutation probability 0.01 and 0.05, and compare the survivors."
- "Continue `public/demo-scenarios/turn right generation 5574.sim` for 100 generations and tell me if survival improves."
- "Find the smallest initial population at which the animals do not die out."

- "Repeat the last run with seeds 1 to 5 and give me the average survivors."

Claude then picks the options, runs one `npm run sim` per experiment with a different `--name`, and reads the files in `results/`. For long runs, ask for `--max-seconds` so a run cannot go on for hours.

## Limits

- A run is repeatable with the same seed, but one run is still one sample: to compare settings, run several seeds and compare averages.
- A seed repeats a run only with the same version of the engine. Seeded runs from versions before November 2026 do not repeat in the current one, and a `.sim` file saved by them still loads but continues differently. See [Random seed](../reference/parameters.md#random-seed-worldcontrollerdata).
- Resuming `final.sim` is deterministic (the same file always continues the same way), but it does not give exactly the generations an uninterrupted run would have: restored creatures act in a different order. See [Save format](../development/serialization.md).
- Nothing is drawn, so there are no images or GIFs. Load `final.sim` in the app to see the world.
