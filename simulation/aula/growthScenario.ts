import type WorldController from "@/simulation/world/WorldController";
import type { SimulationData } from "@/simulation/SimulationData";
import type { SavedSimulationData } from "@/simulation/serialization/data/SavedSimulationData";
import { AulaKind, applyAulaOptions, aulaSpecies } from "./aulaScenario";
import deserializeSimulationData from "@/simulation/serialization/formatters/simulationDataSerialization";

/*
The scenario of /aula/poblaciones, population growth and carrying capacity: the scenario of /aula/ecosistema
(its base, public/aula/escenario.sim) without carnivores, starting from a few living things, so that
the population first grows fast (a J) and then levels off at what the world can feed (an S, K).

The three settings of the page:
- who lives: only plants, or plants and herbivores;
- rain: the water of the world, a share of the base's (GROWTH_TUNING);
- how many at the start: a few or many, in absolute numbers (GROWTH_START), not a factor of the base.
Plants grow faster than on /aula/ecosistema (GROWTH_TUNING). Everything else is the base's own.
*/

export type GrowthOptions = {
  /** who lives in the world */
  life: "plants" | "herbivores";
  /** rain: how much water the plants get */
  rain: "low" | "normal" | "high";
  /** how many living things at the start */
  start: "few" | "many";
};

export const GROWTH_DEFAULT_OPTIONS: GrowthOptions = { life: "plants", rain: "normal", start: "few" };

/** living things at the start of each kind; herbivores only with life "herbivores" */
export const GROWTH_START = {
  few: { plants: 20, herbivores: 4 },
  many: { plants: 1500, herbivores: 150 },
};

/**
 * What the page changes in the base, besides the species. Living things are made of water, and the
 * water of a world is all it has. With the water of /aula/ecosistema, plants fill every free cell with any rain,
 * so the limit is the space. With a tenth of it, the water runs out first: K is about the water of the
 * world over the water in a plant, and it grows with the rain. To grow as fast with so little water,
 * plants keep all the water they take (efficiency 1) and reproduce at twice their birth mass.
 * Experiments change it to tune the page.
 */
export const GROWTH_TUNING = {
  /** the total water, the rain per cell and the first rain of the base times this, for each rain */
  rain: { low: 0.06, normal: 0.1, high: 0.13 } as Record<GrowthOptions["rain"], number>,
  /** the share of the water a plant takes that becomes its mass */
  plantEfficiency: 1,
  /** REPRODUCTION_MULTIPLE_MASS_AT_BIRTH */
  reproductionMultiple: 2,
};

type SavedSpeciesEntry = { name?: string; genome: number[]; share?: number; generation1?: boolean; [key: string]: unknown };

/**
 * The base with the settings of the page. The species of generation 1 get the counts of
 * GROWTH_START, shared out among the species of each kind as in the base; carnivores and any other
 * kind get none. Throws when the base has no plant species.
 */
export function applyGrowthOptions(base: SavedSimulationData, options: GrowthOptions): SavedSimulationData {
  // the water and the forced settings of /aula/ecosistema; normal herbivores and no carnivores, replaced below
  const saved = applyAulaOptions(base, { carnivores: "none", herbivores: "normal", rain: "normal" });
  const species: SavedSpeciesEntry[] = base.constants?.POPULATION_DEFAULT_SPECIES ?? [];
  const kinds = aulaSpecies(base);
  const wanted: Partial<Record<AulaKind, number>> = {
    plants: GROWTH_START[options.start].plants,
    herbivores: options.life === "herbivores" ? GROWTH_START[options.start].herbivores : 0,
  };
  if (!kinds.some(({ kind, count }) => kind === "plants" && count > 0)) throw new Error("it has no plant species.");
  // the share of each species within its kind, by its count in the base
  const totalOfKind = (kind: AulaKind) => kinds.reduce((sum, k) => sum + (k.kind === kind ? k.count : 0), 0);
  const counts = kinds.map(({ kind, count }) => {
    const total = totalOfKind(kind);
    return count === 0 || total === 0 ? 0 : Math.round(((wanted[kind] ?? 0) * count) / total);
  });
  const total = counts.reduce((sum, count) => sum + count, 0);
  const scaled = species.map((entry, index) =>
    kinds[index].count === 0 ? entry : { ...entry, share: counts[index], generation1: counts[index] > 0 });
  const rain = GROWTH_TUNING.rain[options.rain];
  const water = base.waterData;
  const efficiency = saved.worldControllerData.ASSIMILATION_EFFICIENCY;
  return {
    ...saved,
    constants: { ...saved.constants, POPULATION_DEFAULT_SPECIES: scaled },
    worldGenerationsData: { ...saved.worldGenerationsData, initialPopulation: total },
    worldControllerData: {
      ...saved.worldControllerData,
      REPRODUCTION_MULTIPLE_MASS_AT_BIRTH: GROWTH_TUNING.reproductionMultiple,
      ASSIMILATION_EFFICIENCY: {
        ...efficiency,
        plant: { ...efficiency?.plant, photosynthesis: GROWTH_TUNING.plantEfficiency },
      },
    },
    waterData: {
      ...water,
      waterTotalPerCell: water.waterTotalPerCell * rain,
      waterRainMaxPerCell: water.waterRainMaxPerCell * rain,
      waterFirstRainPerCell: water.waterFirstRainPerCell * rain,
    },
  };
}

/** the SimulationData of a run of the page */
export function growthSimulationData(
  worldController: WorldController, base: SavedSimulationData, options: GrowthOptions, seed?: number,
): SimulationData {
  const saved = applyGrowthOptions(base, options);
  if (seed !== undefined) saved.worldControllerData = { ...saved.worldControllerData, seed };
  return deserializeSimulationData(worldController, saved);
}
