import type { DeathCause } from "@/simulation/creature/Creature";
import type { SpeciesStats } from "@/simulation/generations/creatureQueries";

// The rows of the Top species view of the Population tab: the values of Species stats, one column
// per species. Plain data, so it can be tested without React

/** what comes from the genes, the same for every member of a species; null when it does not apply */
export type SpeciesTraits = {
  massAtBirth: number;
  basalConsumption: number;
  thinkCost: number;
  metabolismEnabled: boolean;
  eatsPrey: boolean;
  genes: number;
  staminaGenes: number | null;
  birthMassGenes: number | null;
  detectRadiusGenes: number | null;
  oscillatorPeriodGenes: number | null;
  neurons: number;
  connections: number;
  stamina: number;
  birthMassFactor: number | null;
  detectRadius: number | null;
  oscillatorPeriod: number | null;
};

export type SpeciesColumn = { stats: SpeciesStats; traits: SpeciesTraits | null };

export type ComparisonRow = { group: string; label: string; values: string[] };

export const DEATH_CAUSE_LABELS: Record<DeathCause, string> = {
  old: "Old age",
  basalConsumption: "Ran out of mass",
  replaced: "Replaced by a placed creature",
  attacked: "Eaten",
  health: "Health reached 0",
  unknown: "Unknown cause",
};

const NONE = "—";
const fixed = (digits: number) => (value: number | null | undefined) =>
  value === null || value === undefined ? NONE : value.toFixed(digits);
const f0 = fixed(0);
const f1 = fixed(1);
const f2 = fixed(2);
const percent = (value: number | null | undefined) => (value === null || value === undefined ? NONE : `${value.toFixed(0)}%`);

export function comparisonRows(columns: SpeciesColumn[], maxHealth: number): ComparisonRow[] {
  const rows: ComparisonRow[] = [];
  const add = (group: string, label: string, value: (column: SpeciesColumn) => string) =>
    rows.push({ group, label, values: columns.map(value) });
  const any = (test: (column: SpeciesColumn) => boolean) => columns.some(test);

  add("Population", "Alive", ({ stats }) => String(stats.alive));
  add("Population", "Started generation", ({ stats }) => String(stats.started));
  add("Population", "Born since", ({ stats }) => String(stats.bornSince));
  add("Population", "Died", ({ stats }) => String(stats.died));

  // nothing lowers health at present (docs/known-issues.md): shown only when it is not full
  if (any(({ stats }) => stats.living !== null && stats.living.health < maxHealth)) {
    add("Life (average of the living)", "Health", ({ stats }) => f1(stats.living?.health));
  }
  add("Life (average of the living)", "Age", ({ stats }) => f1(stats.living?.age));

  add("Body", "Mass (average of the living)", ({ stats }) => f2(stats.living?.mass));
  add("Body", "Mass at birth", ({ traits }) => f2(traits?.massAtBirth));
  if (any(({ traits }) => traits?.metabolismEnabled ?? false)) {
    add("Body", "Basal consumption per step", ({ traits }) => (traits?.metabolismEnabled ? f2(traits.basalConsumption) : NONE));
    add("Body", "Thinking cost", ({ traits }) => (traits?.metabolismEnabled ? f2(traits.thinkCost) : NONE));
  }
  add("Body", "Enough mass to move", ({ stats }) => percent(stats.living?.canMove));
  add("Body", "Enough mass to reproduce", ({ stats }) => percent(stats.living?.canReproduce));

  add("Movement (average of the living)", "Distance index", ({ stats }) => f1(stats.living?.distance));
  add("Movement (average of the living)", "Steps stopped", ({ stats }) => f1(stats.living?.stepsStopped));

  const activity = "Activity (average per creature, dead or alive)";
  add(activity, "Children", ({ stats }) => f2(stats.perCreature?.children));
  if (any(({ traits }) => traits?.eatsPrey ?? false)) {
    const ifEats = (column: SpeciesColumn, value: (per: NonNullable<SpeciesStats["perCreature"]>) => string) =>
      column.traits?.eatsPrey && column.stats.perCreature ? value(column.stats.perCreature) : NONE;
    add(activity, "Attacks", (column) => ifEats(column, (per) => f2(per.attacks)));
    add(activity, "Bites (kills) of plants", (column) => ifEats(column, (per) => `${f2(per.plantBites)} (${f2(per.plantKills)})`));
    add(activity, "Bites (kills) of animals", (column) => ifEats(column, (per) => `${f2(per.animalBites)} (${f2(per.animalKills)})`));
  }

  if (any(({ traits }) => traits?.metabolismEnabled ?? false)) {
    const balance = "Mass balance (average per creature, dead or alive)";
    const line = (label: string, value: (b: NonNullable<SpeciesStats["perCreature"]>["balance"]) => number) =>
      add(balance, label, ({ stats, traits }) =>
        traits?.metabolismEnabled && stats.perCreature ? f2(value(stats.perCreature.balance)) : NONE);
    line("Mass at start", (b) => b.start);
    line("+ Photosynthesis", (b) => b.photosynthesis);
    if (any(({ traits }) => traits?.eatsPrey ?? false)) {
      line("+ Eaten from plants", (b) => b.fromPlants);
      line("+ Eaten from animals", (b) => b.fromAnimals);
    }
    line("− Basal", (b) => b.basal);
    line("− Thinking", (b) => b.thinking);
    line("− Moving", (b) => b.moving);
    if (any(({ traits }) => traits?.eatsPrey ?? false)) line("− Attacking", (b) => b.attacking);
    line("− Reproduction cost", (b) => b.reproductionCost);
    line("− Given to children", (b) => b.givenToChildren);
    if (any(({ stats }) => (stats.perCreature?.balance.takenByPredator ?? 0) > 0)) {
      line("− Bitten by predators", (b) => b.takenByPredator);
    }
    line("= Mass now or at death", (b) => b.end);
    line("Not assimilated", (b) => b.notAssimilated);
  }

  add("Deaths", "Average age", ({ stats }) => f1(stats.averageAgeAtDeath));
  // the causes that any of the species has, in the order of the labels
  for (const cause of Object.keys(DEATH_CAUSE_LABELS) as DeathCause[]) {
    if (!any(({ stats }) => stats.deathCauses.some((entry) => entry.cause === cause))) continue;
    add("Deaths", DEATH_CAUSE_LABELS[cause], ({ stats }) =>
      stats.died === 0 ? NONE : percent(stats.deathCauses.find((entry) => entry.cause === cause)?.percentage ?? 0));
  }

  add("Brain", "Genes", ({ traits }) => (traits ? String(traits.genes) : NONE));
  if (any(({ traits }) => traits !== null && traits.staminaGenes !== null)) {
    add("Brain", "Genes stamina", ({ traits }) => (traits?.staminaGenes == null ? NONE : String(traits.staminaGenes)));
  }
  if (any(({ traits }) => traits !== null && traits.birthMassGenes !== null)) {
    add("Brain", "Genes birth mass", ({ traits }) => (traits?.birthMassGenes == null ? NONE : String(traits.birthMassGenes)));
  }
  if (any(({ traits }) => traits !== null && traits.detectRadiusGenes !== null)) {
    add("Brain", "Genes detect radius", ({ traits }) => (traits?.detectRadiusGenes == null ? NONE : String(traits.detectRadiusGenes)));
  }
  if (any(({ traits }) => traits !== null && traits.oscillatorPeriodGenes !== null)) {
    add("Brain", "Genes oscillator period", ({ traits }) => (traits?.oscillatorPeriodGenes == null ? NONE : String(traits.oscillatorPeriodGenes)));
  }
  add("Brain", "Neurons", ({ traits }) => (traits ? String(traits.neurons) : NONE));
  add("Brain", "Connections", ({ traits }) => (traits ? String(traits.connections) : NONE));
  add("Brain", "Stamina", ({ traits }) => f2(traits?.stamina));
  if (any(({ traits }) => traits !== null && traits.birthMassFactor !== null)) {
    add("Brain", "Birth mass factor", ({ traits }) => (traits?.birthMassFactor == null ? NONE : `×${f2(traits.birthMassFactor)}`));
  }
  if (any(({ traits }) => traits !== null && traits.detectRadius !== null)) {
    add("Brain", "Detect radius (cells)", ({ traits }) => f0(traits?.detectRadius));
  }
  if (any(({ traits }) => traits !== null && traits.oscillatorPeriod !== null)) {
    add("Brain", "Oscillator period (steps)", ({ traits }) => f0(traits?.oscillatorPeriod));
  }

  return rows;
}
