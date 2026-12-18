# Headless launcher

The page `/headless` runs the [headless runner](headless-runner.md) in the browser: the same options in a form, several seeds at once, and the results ready to open in the simulator. Nothing needs installing, so it also works on the published site. It is linked from the About tab of the simulator. It follows the language chosen in the simulator, and has the same language selector next to its title; the files it writes, and the help it links to, are in English.

## How it runs

Each seed runs in its own [Web Worker](https://developer.mozilla.org/docs/Web/API/Web_Workers_API), a thread of its own, with the engine code the command line uses (`runHeadless`). **At once** sets how many run at the same time; empty, as many as the seeds, up to the cores the browser reports (`navigator.hardwareConcurrency`). The other seeds wait and start as the first ones end. Each seed runs about as fast as `npm run sim`.

- Keep the tab visible: browsers slow down hidden tabs.
- Each worker holds a whole world, so many seeds of a large world use a lot of memory.
- Closing or reloading the tab ends every run and loses its results.

## The form

The form is kept in the browser (`localStorage`) and comes back the next time, except the `.sim` file, which has to be chosen again.

| Field | Command line | Meaning |
|---|---|---|
| Name | `--name` | Each seed is named `<name>-s<seed>`, which names its files |
| Start from | `--base` | The startup settings, a demo scenario, or a `.sim` file saved from the simulator |
| Continue the saved run | `--resume` | Only with a demo or a file: go on from its creatures and generation instead of generation 1 |
| Generations | `--generations` | The most generations a run takes |
| Seeds | `--seed`, one run each | Such as `1-5` or `1, 4, 7`, at most 256 |
| At once | | Runs at the same time |
| Metric, Target, Window, Stall, Stall gain | `--metric`, `--target`, `--window`, `--stall`, `--stall-gain` | When to stop: see [Stopping at a target, or when it stalls](headless-runner.md#stopping-at-a-target-or-when-it-stalls) |
| Max seconds, Max restarts | `--max-seconds`, `--max-restarts` | Limits of each run |
| Settings to change | `--set`, one per line | Such as `worldGenerationsData.initialPopulation=500`. Lines starting with `#` are ignored. See [Settings paths](headless-runner.md#settings-paths) |
| Record the log | `--log` | Adds `log.zip`, which the [log analysis page](log-analysis.md) opens |

**Start** checks the form and says what is wrong if it cannot start. It is disabled while runs are going on.

## While it runs

The chart draws the metric of each generation, one line per seed, with the target as a dashed line. After an extinction a seed starts again at generation 1, and its line shows the new run. The table has, for each seed, its status, the last generation (and the run, after an extinction), the metric of the last generation, the best one, the restarts and the time.

The status is that of the runner (`completed`, `target reached` at a generation, `stalled`, `extinct`, `time limit`), `stopped`, `waiting`, `running`, or `error` with its message.

**Stop**, on a seed or **Stop all**, ends a run at its next step and keeps its files, as if it had finished; a seed that has not started is dropped.

## Results

Each finished seed has the files of `results/<name>/` of the command line:

- **Open in simulator** opens the simulator in a new tab with `final.sim` loaded at the generation where the run stopped, as **Load .sim file** would. The file goes through the browser's storage (IndexedDB), and the simulator tab takes it with the address `/?open=headless`.
- **final.sim**, **setup.sim**, **generations.csv**, **summary.json** and **log.zip** download each file.
- **Download all (zip)** downloads the files of every finished seed in one zip, a folder per seed.

## Code

[app/headless/page.tsx](../../app/headless/page.tsx) and [components/headless/](../../components/headless/) are the page; [simulation/headless/headless.worker.ts](../../simulation/headless/headless.worker.ts) is the worker, and [headlessJob.ts](../../simulation/headless/headlessJob.ts) the run it makes and the messages it sends. The files are written by [headlessOutput.ts](../../simulation/headless/headlessOutput.ts), shared with `scripts/sim.ts`, so both give the same ones. The simulator side is [components/simulation/OpenPendingSimulation.tsx](../../components/simulation/OpenPendingSimulation.tsx).
