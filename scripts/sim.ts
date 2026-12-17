/*
 * Headless runner: npm run sim -- [config.json] [options]
 * See docs/user/headless-runner.md.
 */
import fs from "node:fs";
import path from "node:path";
import { runHeadless, applyOverrides, HeadlessOptions, SimulationOverrides } from "@/simulation/headless/runHeadless";
import { generationsCsv, headlessSummary, overridesFromAssignment } from "@/simulation/headless/headlessOutput";
import { serializeSimulationData } from "@/simulation/serialization/formatters/simulationDataSerialization";
import { SavedSimulationData } from "@/simulation/serialization/data/SavedSimulationData";
import { checkWaterSettings } from "@/simulation/water/checkWaterSettings";
import { createZip } from "@/simulation/log/zip";
import { StopCondition, StopMetric } from "@/simulation/headless/stopCondition";

type RunConfig = {
  name?: string;
  /** "startup" or the path of a .sim file */
  base?: string;
  resume?: boolean;
  generations?: number;
  overrides?: SimulationOverrides;
  seed?: number;
  log?: boolean;
  maxRestarts?: number;
  maxSeconds?: number;
  /** stop when a metric reaches a target or stops improving */
  stopWhen?: StopCondition;
  /** print a progress line every this many generations (0: never) */
  progressEvery?: number;
  out?: string;
};

const USAGE = `Usage: npm run sim -- [config.json] [options]

Options (they override the config file):
  --base <startup|file.sim>           settings to start from (default: startup)
  --resume                            continue the saved run in the base file
  --generations <n>                   generations to complete (default: 100)
  --name <name>                       name of the run (default: config file name or "run")
  --out <dir>                         output folder (default: results/<name>)
  --set <path>=<value>                change one setting, e.g. --set worldGenerationsData.initialPopulation=500
                                      (value is read as JSON, otherwise as text; can be repeated)
  --seed <n>                          seed of the random generator: the same seed repeats the run
                                      (default: the base's seed, or a random one; printed in summary.json)
  --log                               record the log of species (and creatures, with LOG_CREATURES)
                                      at the end of every generation: log-settings.csv, log-species.csv, log-world.csv...
                                      and log.zip with them and final.sim, for the log analysis page
  --max-restarts <n>                  stop when the population dies out more than n times (default: 5)
  --max-seconds <s>                   stop after s seconds
  --metric <fitness|survival>         metric of --target and --stall (default: fitness, the generation's
                                      maxFitnessValue; survival: survivors / starting population x 100)
  --target <value>                    stop with status "reached" when the metric is at least value
  --window <n>                        average the metric over the last n generations (default: 1)
  --stall <n>                         stop with status "stalled" when the metric has not improved
                                      for n generations
  --stall-gain <value>                an improvement must beat the last one by more than this (default: 0)
  --progress <n>                      print a line every n generations (default: 10, 0: never)
  --help`;

function fail(message: string): never {
  console.error(`sim: ${message}\n\n${USAGE}`);
  process.exit(1);
}

function parseNumber(option: string, text: string | undefined): number {
  const value = Number(text);
  if (text === undefined || Number.isNaN(value)) fail(`${option} needs a number`);
  return value;
}

function parseArgs(argv: string[]): RunConfig {
  let config: RunConfig = {};
  const sets: SimulationOverrides = {};
  const cli: RunConfig = {};
  const stop: StopCondition = {};

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = () => argv[++i];
    switch (arg) {
      case "--help": console.log(USAGE); process.exit(0);
      case "--base": cli.base = next(); break;
      case "--resume": cli.resume = true; break;
      case "--generations": cli.generations = parseNumber(arg, next()); break;
      case "--name": cli.name = next(); break;
      case "--out": cli.out = next(); break;
      case "--log": cli.log = true; break;
      case "--seed": cli.seed = parseNumber(arg, next()); break;
      case "--max-restarts": cli.maxRestarts = parseNumber(arg, next()); break;
      case "--max-seconds": cli.maxSeconds = parseNumber(arg, next()); break;
      case "--progress": cli.progressEvery = parseNumber(arg, next()); break;
      case "--metric": {
        const metric = next();
        if (metric !== "fitness" && metric !== "survival") fail(`--metric must be fitness or survival, got "${metric}"`);
        stop.metric = metric as StopMetric;
        break;
      }
      case "--target": stop.target = parseNumber(arg, next()); break;
      case "--window": stop.window = parseNumber(arg, next()); break;
      case "--stall": stop.stall = parseNumber(arg, next()); break;
      case "--stall-gain": stop.stallGain = parseNumber(arg, next()); break;
      case "--set": {
        const assignment = next() ?? "";
        if (assignment.indexOf("=") < 1) fail(`--set needs <path>=<value>, got "${assignment}"`);
        Object.assign(sets, applyOverrides(sets, overridesFromAssignment(assignment)));
        break;
      }
      default:
        if (arg.startsWith("--")) fail(`unknown option ${arg}`);
        if (!fs.existsSync(arg)) fail(`config file not found: ${arg}`);
        config = JSON.parse(fs.readFileSync(arg, "utf8"));
        config.name ??= path.basename(arg, path.extname(arg));
        // a base file is relative to the config file
        if (config.base && config.base !== "startup") {
          config.base = path.resolve(path.dirname(arg), config.base);
        }
    }
  }
  const stopWhen = { ...config.stopWhen, ...stop };
  return {
    ...config,
    ...cli,
    stopWhen: stopWhen.target !== undefined || stopWhen.stall !== undefined ? stopWhen : undefined,
    overrides: applyOverrides(config.overrides ?? {}, sets),
  };
}

async function main() {
  const config = parseArgs(process.argv.slice(2));
  const name = config.name ?? "run";
  const generations = config.generations ?? 100;
  const progressEvery = config.progressEvery ?? 10;
  const baseName = config.base ?? "startup";
  const outDir = path.resolve(config.out ?? path.join("results", name));

  let base: HeadlessOptions["base"];
  if (baseName === "startup") {
    base = baseName;
  } else {
    if (!fs.existsSync(baseName)) fail(`base file not found: ${baseName}`);
    base = JSON.parse(fs.readFileSync(baseName, "utf8")) as SavedSimulationData;
  }

  // the engine prints a line on every extinction; keep the output for the runner's own lines
  const engineLog = console.log;
  console.log = () => {};
  const print = (line: string) => engineLog(line);

  print(`sim: ${name}, base ${baseName}${config.resume ? " (resume)" : ""}, ${generations} generations`);
  const result = await runHeadless({
    base,
    resume: config.resume,
    generations,
    overrides: config.overrides,
    seed: config.seed,
    log: config.log,
    maxRestarts: config.maxRestarts,
    maxSeconds: config.maxSeconds,
    stopWhen: config.stopWhen,
    onGeneration: (row) => {
      if (progressEvery > 0 && row.generation % progressEvery === 0) {
        print(`  run ${row.run} gen ${row.generation}: population ${row.startingPopulation}, survivors ${row.survivorCount},`
          + ` births ${row.births}, deaths ${row.deaths}, next ${row.nextPopulation}`
          + ` (plants ${row.nextPlants}, small animals ${row.nextAnimalsSmall}, large animals ${row.nextAnimalsLarge}, unknown ${row.nextUnknown})`
          + ` fitness ${row.maxFitnessValue}`);
      }
    },
  });
  console.log = engineLog;

  const wc = result.worldController;
  const logFiles = config.log ? wc.simulationLog.recordedFiles() : [];
  const summary = headlessSummary({
    name, base: baseName, resume: config.resume, generations, overrides: config.overrides, stopWhen: config.stopWhen,
    files: ["summary.json", "generations.csv", "setup.sim", "final.sim", ...logFiles.map((file) => `log-${file.kind}.csv`),
      ...(logFiles.length > 0 ? ["log.zip"] : [])],
  }, result);

  fs.mkdirSync(outDir, { recursive: true });
  const write = (file: string, data: string) => fs.writeFileSync(path.join(outDir, file), data);
  write("summary.json", JSON.stringify(summary, null, 2));
  write("generations.csv", generationsCsv(result.rows));
  write("setup.sim", JSON.stringify(result.setup, null, 2));
  const finalSim = JSON.stringify(serializeSimulationData(wc, true));
  write("final.sim", finalSim);
  for (const file of logFiles) write(`log-${file.kind}.csv`, file.lines.join(""));
  // the same files in one zip, as the app saves the log: the log analysis page opens it
  if (logFiles.length > 0) {
    const zip = await createZip([
      ...logFiles.map((file) => ({ name: `log-${file.kind}.csv`, parts: file.lines })),
      { name: "final.sim", parts: [finalSim] },
    ]);
    fs.writeFileSync(path.join(outDir, "log.zip"), new Uint8Array(await zip.arrayBuffer()));
  }

  for (const warning of checkWaterSettings(wc.simData).warnings) print(`warning: ${warning}`);
  for (const key of result.unknownKeys) print(`warning: "${key}" is not a setting of the base; it was added but probably does nothing`);
  print(JSON.stringify({ ...summary, overrides: undefined }, null, 2));
  print(`sim: seed ${wc.seed}, results in ${outDir}`);
  // the extinction restart can leave a timer behind
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
