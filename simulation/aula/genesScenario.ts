import type WorldController from "@/simulation/world/WorldController";
import type { SimulationOverrides } from "@/simulation/headless/runHeadless";
import type { Gene } from "@/simulation/creature/brain/Genome";
import { encodeGene } from "@/simulation/creature/brain/genomeEditing";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { random, randomInt } from "@/simulation/helpers/random";
import { START_COLOR, ZONE_COLOR } from "./evolutionScenarios";

/*
The scenario of the classroom page "De los genes al comportamiento" (/aula/genes): the student writes
the genes of a creature, up to three, each one "if this sense, then this action, with this strength",
and runs copies of it to see what they do. Each challenge is a goal area (green) and where the copies
are born (yellow): go to the right, go to the top-left corner, or stay in the middle strip.

A gene here is a direct connection from a sensor to an action, without inner neurons, so that one
gene is one rule the student can read. It is encoded as a real gene of the engine, which the page shows
as its code (the "DNA").

Plain TypeScript, no React: the page, the tests and the tuning script share it.
*/

// in the order of the table of CreatureSensors, which is how genes address them
export const GENES_SENSORS = ["HorizontalPosition", "VerticalPosition", "Age", "Oscillator", "Random"] as const;
// likewise, in the order of CreatureActions
export const GENES_ACTIONS = ["MoveNorth", "MoveSouth", "MoveEast", "MoveWest", "RandomMove"] as const;

export type GenesSensor = (typeof GENES_SENSORS)[number];
export type GenesAction = (typeof GENES_ACTIONS)[number];

/** a gene of the page: off, or a rule from a sense to an action with a strength from -4 to 4 */
export type RuleGene = { sensor: GenesSensor | null; action: GenesAction; weight: number };

export const MAX_RULE_GENES = 3;
export const RULE_WEIGHTS = [-4, -3, -2, -1, 0, 1, 2, 3, 4] as const;

export type GenesChallenge = "right" | "corner" | "middle";

export const GENES_SIZE = 40;
export const GENES_STEPS = 80;
export const GENES_COPIES = 30;

type Box = { x: number; y: number; width: number; height: number };
const area = (type: string, box: Box) => ({ type, data: { ...box, relative: true } });

/** where the copies are born and where they must end, as fractions of the world */
export const CHALLENGES: Record<GenesChallenge, { start: Box; goal: Box[] }> = {
  // one gene is enough: east
  right: { start: { x: 0.3, y: 0.3, width: 0.4, height: 0.4 }, goal: [{ x: 0.85, y: 0, width: 0.15, height: 1 }] },
  // two genes: north and west
  corner: { start: { x: 0.3, y: 0.3, width: 0.4, height: 0.4 }, goal: [{ x: 0, y: 0, width: 0.25, height: 0.25 }] },
  // born on both sides; they must go to the middle and stay: two genes that pull against each other
  middle: {
    start: { x: 0, y: 0, width: 0.15, height: 1 },
    goal: [{ x: 0.35, y: 0, width: 0.3, height: 1 }],
  },
};

/** the middle challenge is born on both sides: a second start area on the right */
const MIDDLE_RIGHT_START: Box = { x: 0.85, y: 0, width: 0.15, height: 1 };

export function genesOverrides(challenge: GenesChallenge): SimulationOverrides {
  const { start, goal } = CHALLENGES[challenge];
  const starts = challenge === "middle" ? [start, MIDDLE_RIGHT_START] : [start];
  return {
    worldObjects: [
      ...starts.map((box) => area("RectangleSpawnArea", box)),
      ...goal.map((box) => area("RectangleReproductionArea", box)),
    ],
    worldControllerData: { size: GENES_SIZE, stepsPerGen: GENES_STEPS, restartWhen: "extinct" },
    worldGenerationsData: {
      simulationType: "generational",
      metabolismEnabled: false,
      populationStrategy: "AsexualZonePopulation",
      selectionMethod: { filter: "ReproductionAreaFilter", ranking: "NoRanking" },
      initialPopulation: GENES_COPIES,
      initialGenomeSize: 1,
      maxGenomeSize: MAX_RULE_GENES,
      maxNumberNeurons: 1,
      mutationProbability: 0,
      geneInsertionDeletionProbability: 0,
      enabledSensors: [...GENES_SENSORS],
      enabledActions: [...GENES_ACTIONS],
    },
    constants: { colors: { reproduction: ZONE_COLOR, spawn: START_COLOR } },
  };
}

/** the gene of the engine for a rule; the sensors and actions are in the order of the tables */
export const ruleToGene = (rule: RuleGene & { sensor: GenesSensor }): Gene => encodeGene({
  sourceType: NeuronType.SENSOR,
  sourceId: GENES_SENSORS.indexOf(rule.sensor),
  sinkType: NeuronType.ACTION,
  sinkId: GENES_ACTIONS.indexOf(rule.action),
  weight: rule.weight,
});

/** the genome of the rules that are on; a gene with strength 0 is kept, and does nothing */
export const rulesToGenes = (rules: readonly RuleGene[]): Gene[] =>
  rules.filter((rule): rule is RuleGene & { sensor: GenesSensor } => rule.sensor !== null).map(ruleToGene);

/** the code of a gene, as the page shows it: 8 hexadecimal digits */
export const geneCode = (gene: Gene) => (gene >>> 0).toString(16).toUpperCase().padStart(8, "0");

const pick = <T,>(list: readonly T[]): T => list[randomInt(list.length)];

/** a gene with a random sense, action and strength */
export function randomRule(): RuleGene {
  return { sensor: pick(GENES_SENSORS), action: pick(GENES_ACTIONS), weight: pick(RULE_WEIGHTS) };
}

/**
 * A mutation: one gene that is on changes one thing at random, its sense, its action or its
 * strength. Without any gene on, the first one gets a random gene. Returns the new rules and which
 * gene changed.
 */
export function mutateRules(rules: readonly RuleGene[]): { rules: RuleGene[]; index: number; part: "sensor" | "action" | "weight" | "new" } {
  const on = rules.map((rule, index) => ({ rule, index })).filter(({ rule }) => rule.sensor !== null);
  const next = rules.map((rule) => ({ ...rule }));
  if (on.length === 0) {
    next[0] = randomRule();
    return { rules: next, index: 0, part: "new" };
  }
  const { rule, index } = pick(on);
  const roll = random();
  if (roll < 1 / 3) {
    const others = GENES_SENSORS.filter((sensor) => sensor !== rule.sensor);
    next[index] = { ...rule, sensor: pick(others) };
    return { rules: next, index, part: "sensor" };
  }
  if (roll < 2 / 3) {
    const others = GENES_ACTIONS.filter((action) => action !== rule.action);
    next[index] = { ...rule, action: pick(others) };
    return { rules: next, index, part: "action" };
  }
  const others = RULE_WEIGHTS.filter((weight) => weight !== rule.weight);
  next[index] = { ...rule, weight: pick(others) };
  return { rules: next, index, part: "weight" };
}

export type GenesScore = { goalPercent: number; inGoal: number };

/** how many copies are in the goal at the last step */
export function measureGenes(worldController: WorldController): GenesScore {
  const generations = worldController.generations;
  const creatures = generations.selectableCreatures;
  let inside = 0;
  for (const creature of creatures) {
    if (!creature.isAlive) continue;
    const cell = generations.grid.cell(creature.position[0], creature.position[1]);
    if (cell.objects.some((obj) => obj.areaType === 0)) inside++;
  }
  return { inGoal: inside, goalPercent: creatures.length ? (inside / creatures.length) * 100 : 0 };
}
