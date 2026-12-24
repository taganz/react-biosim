/*
 * Writes the scenario of /aula/poblaciones as .sim files, to open in the main app (Files -> Load):
 * the base of /aula/ecosistema with the settings of the page, one file per combination of options.
 *
 *   npx tsx experiments/growth-export.ts [sim=public/aula/escenario.sim] [out=results/poblaciones] \
 *     [life=plants|herbivores] [rain=low|normal|high] [start=few|many]
 *
 * Without life, rain or start, every value of that option.
 */
import fs from "node:fs";
import path from "node:path";
import { readAulaBase } from "@/simulation/aula/aulaScenario";
import { GrowthOptions, applyGrowthOptions } from "@/simulation/aula/growthScenario";

const args = Object.fromEntries(process.argv.slice(2).map((arg) => [arg.slice(0, arg.indexOf("=")), arg.slice(arg.indexOf("=") + 1)]));
const base = readAulaBase(fs.readFileSync(args.sim ?? "public/aula/escenario.sim", "utf8"));
const out = args.out ?? "results/poblaciones";
fs.mkdirSync(out, { recursive: true });

const values = {
  life: args.life ? [args.life] : ["plants", "herbivores"],
  rain: args.rain ? [args.rain] : ["low", "normal", "high"],
  start: args.start ? [args.start] : ["few", "many"],
};
for (const life of values.life) for (const rain of values.rain) for (const start of values.start) {
  const options = { life, rain, start } as GrowthOptions;
  const file = path.join(out, `poblaciones-${life}-${rain}-${start}.sim`);
  fs.writeFileSync(file, JSON.stringify(applyGrowthOptions(base, options)));
  console.log(file);
}
