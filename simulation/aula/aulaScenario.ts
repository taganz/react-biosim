import type WorldController from "@/simulation/world/WorldController";
import type { SimulationData } from "@/simulation/SimulationData";
import type { SavedSimulationData } from "@/simulation/serialization/data/SavedSimulationData";
import { TrophicLevel, trophicLevel } from "@/simulation/creature/genus";
import { applyOverrides, SimulationOverrides, withDefaultConstants } from "@/simulation/headless/runHeadless";
import deserializeSimulationData, { serializeSetup } from "@/simulation/serialization/formatters/simulationDataSerialization";
import migrateSavedSimulationData from "@/simulation/serialization/migrateSavedSimulationData";
import { editorContext, encodeGene, genusOfGenes } from "@/simulation/creature/brain/genomeEditing";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { creaturesBySpecies } from "@/simulation/generations/population/DefaultSpeciesPopulation";

/*
The classroom scenario of the /aula/ecosistema page: a food chain of plants, herbivores and carnivores in a
continuous run, without mutations, so what changes is ecology and not evolution.

The page starts from a BASE, a saved simulation: public/aula/escenario.sim, saved from the main app
(Files -> Save), or the built-in scenario below when that file is missing. The base is the "normal"
setting of everything. The three settings of the page scale it (applyAulaOptions):
- herbivores and carnivores at the start: the species of generation 1 of each trophic level
  (small and large animals), worked out from their genes, get their count times a factor;
- rain: the total water, the rain per cell and the first rain times a factor.
Everything else is the base's own: costs, ages, map, brains. A few settings are forced so that the
page works: a new random seed every run, restart only when everything dies, trophic level colours.

The built-in scenario:
- Planta:     Random -> Photosynthesis, Random -> Reproduction
- Herbivoro:  grazes: Random -> RandomMove, Threat -> Attack (-) bites the plant next to it,
              Oscillator -> Reproduction. It does not seek plants: herbivores that chase them eat
              every plant in a few dozen steps
- Carnivoro:  hunts: Threat -> FleeOrChase (+) heads for the closest herbivore, plus the same
              Attack, RandomMove and Reproduction genes, and a BirthMass gene that makes it a
              large animal: it eats herbivores and has no predator

PROVISIONAL VALUES. The built-in scenario is not tuned: herbivores overgraze and the chain does not
hold for long. experiments/aula-build.ts writes it to public/aula/escenario.sim, the file to open
in the app, tune and save back.

Two traps found while building it:
- A gene weight of +4 does not fit in the 16 bits of a gene: (4 + 4) * 8192 = 65536 carries into the
  action id. gene() goes through encodeGene(), which keeps it at 4 - 1/8192.
- Before version 0.2.0 a creature died only when its mass reached 0, and the basal consumption is a
  share of the mass, so a starving animal never got there: it stayed on its cell, too light to move,
  until it died of age. THINK_COST_PER_CONNECTION, a fixed cost per step, worked around it. Now a
  creature starves below MASS_MIN_MULTIPLE_MASS_AT_BIRTH × its birth mass, so that cost may be
  lowered when the scenario is tuned again.

Plain TypeScript, no React: the page, experiments/aula-build.ts and experiments/aula-tune.ts share it.
*/

export type AulaOptions = {
  /** carnivores at the start */
  carnivores: "none" | "few" | "many";
  /** herbivores at the start */
  herbivores: "few" | "normal" | "many";
  /** rain: how much water the plants get */
  rain: "low" | "normal" | "high";
};

export const AULA_DEFAULT_OPTIONS: AulaOptions = { carnivores: "few", herbivores: "normal", rain: "normal" };

export const AULA_SIZE = 40;

const SENSORS = ["Oscillator", "Random", "Threat"];
// in the order of the data tables of CreatureSensors / CreatureActions: genes address the
// position in the enabled list, which follows that order
const ACTIONS = ["RandomMove", "Photosynthesis", "Reproduction", "Attack", "FleeOrChase", "BirthMass"];

/** a gene from a sensor to an action (see docs/reference/sensors-and-actions.md#gene-encoding) */
function gene(sensor: string, action: string, weight: number): number {
  const sensorId = SENSORS.indexOf(sensor);
  const actionId = ACTIONS.indexOf(action);
  if (sensorId < 0 || actionId < 0) throw new Error(`unknown ${sensor} or ${action}`);
  // encodeGene keeps the weight below +4: (4 + 4) * 8192 does not fit in 16 bits and would
  // add 1 to the action id
  return encodeGene({ sourceType: NeuronType.SENSOR, sourceId: sensorId, sinkType: NeuronType.ACTION, sinkId: actionId, weight });
}

/** weights of the animal genes that a tuning run may change */
export type AulaBrainWeights = { herbivoreMove: number; carnivoreMove: number; reproduction: number };
const BRAIN_WEIGHTS: AulaBrainWeights = { herbivoreMove: 1, carnivoreMove: 1, reproduction: 2 };

/** grazes: walks at random and bites the plant next to it; it does not look for plants */
const herbivoreBrain = (w: AulaBrainWeights) => [
  gene("Threat", "Attack", -4),
  gene("Random", "RandomMove", w.herbivoreMove),
  gene("Oscillator", "Reproduction", w.reproduction),
  gene("Random", "BirthMass", 0),
];
/** hunts: heads for the closest herbivore and bites it; BirthMass 2.2 makes it a large animal (x2.1) */
const carnivoreBrain = (w: AulaBrainWeights) => [
  gene("Threat", "FleeOrChase", 4),
  gene("Threat", "Attack", -4),
  gene("Random", "RandomMove", w.carnivoreMove),
  gene("Oscillator", "Reproduction", w.reproduction),
  gene("Random", "BirthMass", 2.2),
];

/** the built-in scenario: creatures of each kind at the start, and its water */
const BUILT_IN_START = { plants: 300, herbivores: 90, carnivores: 8 };
const BUILT_IN_WATER = { waterTotalPerCell: 16, waterRainMaxPerCell: 8, waterFirstRainPerCell: 8 };

/** what each setting of the page multiplies; "normal" (and "few" carnivores) is the base as it is */
export const AULA_FACTORS = {
  herbivores: { few: 1 / 3, normal: 1, many: 2.2 },
  carnivores: { none: 0, few: 1, many: 3.75 },
  rain: { low: 0.5, normal: 1, high: 2 },
};

/**
 * Overrides that turn the startup settings into the built-in scenario. tuning is applied on top,
 * and its `brain` key sets weights of the animal genes.
 */
export function aulaBuiltInOverrides(tuning: SimulationOverrides = {}): SimulationOverrides {
  const { brain, ...settings } = tuning as SimulationOverrides & { brain?: Partial<AulaBrainWeights> };
  const weights = { ...BRAIN_WEIGHTS, ...brain };
  const start = BUILT_IN_START;
  const species = [
    { name: "Planta", share: start.plants, genome: [gene("Random", "Photosynthesis", 3), gene("Random", "Reproduction", 3)] },
    { name: "Herbivoro", share: start.herbivores, genome: herbivoreBrain(weights) },
    { name: "Carnivoro", share: start.carnivores, genome: carnivoreBrain(weights) },
  ];
  const overrides: SimulationOverrides = {
    worldObjects: [],
    constants: { POPULATION_DEFAULT_SPECIES: species },
    worldControllerData: {
      size: AULA_SIZE,
      stepsPerGen: 100,
      PHOTOSYNTHESIS_WATER_UPTAKE_PER_STEP: 0.25,
      MASS_BASAL_CONSUMPTION_PER_MASS: 0.002,
      MASS_BASAL_EXPONENT: 1,
      // a fixed cost per step, so that animals that do not eat die (see the header)
      THINK_COST_PER_CONNECTION: 0.005,
      SEARCH_COST_PER_CELL: 0,
      SENSOR_COSTS: {},
      ACTION_COSTS: {},
      MOVE_COST_PER_MASS: 0.04,
      // a prey may weigh up to twice its attacker: herbivores (3) eat grown plants,
      // carnivores (~6.4) any herbivore
      ATTACK_MIN_PREY_MASS_FACTOR: 0.5,
      // animals live only from what they eat
      ASSIMILATION_EFFICIENCY: {
        plant: { photosynthesis: 1 },
        animal_small: { photosynthesis: 0, prey: 1 },
        animal_large: { photosynthesis: 0, prey: 1 },
      },
      restartWhen: "extinct",
    },
    worldGenerationsData: {
      simulationType: "continuous",
      metabolismEnabled: true,
      maxAge: 1000,
      populationStrategy: "DefaultSpeciesPopulation",
      initialPopulation: start.plants + start.herbivores + start.carnivores,
      initialGenomeSize: 4,
      maxGenomeSize: 8,
      maxNumberNeurons: 1,
      // no mutations: only the three species, as they are
      mutationProbability: 0,
      geneInsertionDeletionProbability: 0,
      enabledSensors: SENSORS,
      enabledActions: ACTIONS,
      // green plants, blue small animals, red large animals
      phenotypeColorMode: "trophicLevel",
    },
    waterData: { ...BUILT_IN_WATER, rainType: "rainTypeUniform" },
  };
  return applyOverrides(overrides, settings);
}

/** the built-in scenario as a saved file, the base the page uses when public/aula/escenario.sim is missing */
export function aulaBuiltInBase(worldController: WorldController, tuning?: SimulationOverrides): SavedSimulationData {
  return migrateSavedSimulationData(applyOverrides(serializeSetup(worldController), aulaBuiltInOverrides(tuning)));
}

/**
 * A .sim file as a base for the page: parsed and brought to the current format as Load does.
 * Throws if it is not a simulation file or cannot make the classroom scenario.
 */
export function readAulaBase(text: string): SavedSimulationData {
  const base = withDefaultConstants(migrateSavedSimulationData(JSON.parse(text)));
  if (base.worldGenerationsData.populationStrategy !== "DefaultSpeciesPopulation") {
    throw new Error("its population strategy is not Lab Species, so generation 1 is not made of its species.");
  }
  if (!aulaSpecies(base).some((species) => species.count > 0)) {
    throw new Error("it has no species of generation 1.");
  }
  return base;
}

export type AulaKind = keyof AulaCounts | "other";

/** a species of generation 1 of the base, its kind and how many it starts with */
export type AulaSpecies = { name: string; kind: AulaKind; count: number };

const KIND_OF_LEVEL: Record<TrophicLevel, AulaKind> = {
  plant: "plants", animal_small: "herbivores", animal_large: "carnivores", unknown: "other",
};

type SavedSpeciesEntry = { name?: string; genome: number[]; share?: number; generation1?: boolean; [key: string]: unknown };

/** the species of generation 1 of a base, with the count each one gets, and its kind by its genes */
export function aulaSpecies(base: SavedSimulationData): AulaSpecies[] {
  const species: SavedSpeciesEntry[] = base.constants?.POPULATION_DEFAULT_SPECIES ?? [];
  const generations = base.worldGenerationsData;
  const context = editorContext(generations, base.worldControllerData);
  const counts = creaturesBySpecies(species, generations.initialPopulation);
  return species.map((entry, index) => ({
    name: entry.name ?? `Especie ${index + 1}`,
    kind: KIND_OF_LEVEL[trophicLevel(genusOfGenes(entry.genome, context))],
    count: counts[index],
  }));
}

/**
 * The base with the settings of the page: herbivores and carnivores of generation 1 and the water
 * scaled by AULA_FACTORS, and the settings the page needs forced. Not the base's run: no creatures,
 * stats or cell water, and no seed, so that every run is different.
 */
export function applyAulaOptions(base: SavedSimulationData, options: AulaOptions): SavedSimulationData {
  const species: SavedSpeciesEntry[] = base.constants?.POPULATION_DEFAULT_SPECIES ?? [];
  const kinds = aulaSpecies(base);
  const factor = (kind: AulaKind) =>
    kind === "herbivores" ? AULA_FACTORS.herbivores[options.herbivores]
    : kind === "carnivores" ? AULA_FACTORS.carnivores[options.carnivores] : 1;
  // a species that starts with some keeps at least one unless its factor is 0
  const counts = kinds.map(({ kind, count }) =>
    count === 0 ? 0 : factor(kind) === 0 ? 0 : Math.max(1, Math.round(count * factor(kind))));
  const total = counts.reduce((sum, count) => sum + count, 0);
  if (total === 0) throw new Error("no creature would start.");
  // the shares become the counts; a species of generation 1 with none gets share 0 and is left out
  const scaled = species.map((entry, index) =>
    kinds[index].count === 0 ? entry : { ...entry, share: counts[index], generation1: counts[index] > 0 });

  const rain = AULA_FACTORS.rain[options.rain];
  const water = base.waterData;
  const { rngState, seed, ...worldControllerData } = base.worldControllerData;
  void rngState; void seed;
  const { species: _creatures, stats, startGenomes, cellWater, cellRadiation, lab, ...setup } = base;
  return {
    ...setup,
    constants: { ...base.constants, POPULATION_DEFAULT_SPECIES: scaled },
    worldGenerationsData: { ...base.worldGenerationsData, initialPopulation: total, phenotypeColorMode: "trophicLevel" },
    worldControllerData: { ...worldControllerData, restartWhen: "extinct", currentGen: 1, currentStep: 1 },
    waterData: {
      ...water,
      waterTotalPerCell: water.waterTotalPerCell * rain,
      waterRainMaxPerCell: water.waterRainMaxPerCell * rain,
      waterFirstRainPerCell: water.waterFirstRainPerCell * rain,
    },
  };
}

/** the SimulationData of a run of the page: the base with its settings, through the same deserializer as Load */
export function aulaSimulationData(
  worldController: WorldController, base: SavedSimulationData, options: AulaOptions, seed?: number,
): SimulationData {
  const saved = applyAulaOptions(base, options);
  if (seed !== undefined) saved.worldControllerData = { ...saved.worldControllerData, seed };
  return deserializeSimulationData(worldController, saved);
}

/** creatures alive now by trophic level */
export type AulaCounts = { plants: number; herbivores: number; carnivores: number };

/** the colour each kind is drawn with now, for the legend; missing while none is alive */
export function aulaColors(worldController: WorldController): Partial<Record<keyof AulaCounts, string>> {
  const colors: Partial<Record<keyof AulaCounts, string>> = {};
  const key: Record<TrophicLevel, keyof AulaCounts | null> = {
    plant: "plants", animal_small: "herbivores", animal_large: "carnivores", unknown: null,
  };
  for (const creature of worldController.generations.currentCreatures) {
    const level = key[creature.trophicLevel];
    if (creature.isAlive && level && !colors[level]) colors[level] = creature.getColor();
  }
  return colors;
}

export function countAula(worldController: WorldController): AulaCounts {
  const counts: Record<TrophicLevel, number> = { plant: 0, animal_small: 0, animal_large: 0, unknown: 0 };
  for (const creature of worldController.generations.currentCreatures) {
    if (creature.isAlive) counts[creature.trophicLevel]++;
  }
  return { plants: counts.plant, herbivores: counts.animal_small, carnivores: counts.animal_large };
}
