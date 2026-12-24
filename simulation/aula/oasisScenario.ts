import type WorldController from "@/simulation/world/WorldController";
import type { SimulationData } from "@/simulation/SimulationData";
import type { SavedSimulationData } from "@/simulation/serialization/data/SavedSimulationData";
import type SavedWorldObject from "@/simulation/serialization/data/SavedWorldObject";
import { AulaCounts, AulaKind, applyAulaOptions, aulaSpecies } from "./aulaScenario";
import deserializeSimulationData from "@/simulation/serialization/formatters/simulationDataSerialization";
import { deserializeObjects } from "@/simulation/serialization/formatters/objectsSerialization";
import worldControllerSimDataHotChange from "@/simulation/world/worldControllerSimDataHotChange";

/*
The scenario of /aula/oasis, desert and oases: the food chain of /aula/ecosistema (its base,
public/aula/escenario.sim) in a world where it rains only on the oases. Living things are made of
water, so plants grow only there, and the animals that eat them stay near them.

The three settings of the page:
- the oases: one large oasis in the middle, four small ones with the same area in all (the large
  one broken up), or one small one, a quarter of the large one;
- who lives: only plants, plants and herbivores, or the whole food chain;
- a drought, a button during the run: every oasis shrinks to half its width (a quarter of its area).
Everything else is the base's own, as on /aula/ecosistema, but the map: the oases replace its rain areas, its
rock and its spawn areas, and every species of generation 1 is born inside the oases.
*/

export type OasisOptions = {
  /** where it rains */
  oases: "large" | "four" | "small";
  /** who lives in the world */
  life: "plants" | "herbivores" | "all";
};

export const OASIS_DEFAULT_OPTIONS: OasisOptions = { oases: "large", life: "all" };

/**
 * What the page changes in the base besides the map. Experiments change it to tune the page.
 */
export const OASIS_TUNING = {
  /** the diameter of the large oasis, as a share of the world; a small one is half of it */
  oneDiameter: 0.56,
  /**
   * the creatures of generation 1 of each kind with the large oasis, times their counts in the base;
   * with other oases, times their area over that of the large one too (a quarter with one small)
   */
  start: { plants: 0.5, herbivores: 0.5, carnivores: 0.5 } as Record<Exclude<AulaKind, "other">, number>,
  /** the drought multiplies the width and the height of every oasis by this */
  drought: 0.5,
  /**
   * ACTION_COSTS.Photosynthesis: the mass a plant spends at every step its brain runs. The base has
   * no upkeep, so without it a seed that falls in the desert never grows but never dies either, and
   * the oases get a ring of plants around them. Only plants have the Photosynthesis gene.
   */
  plantUpkeep: 0.02,
  /**
   * REPRODUCTION_OFFSPRING_MAX_DISTANCE_PERCENT. Children are born as far as they can, so the plants
   * at the edge of an oasis throw their seeds this far into the desert.
   */
  seedDistance: 2,
};

/** an oasis: its centre and its diameter, as shares of the world */
export type Oasis = { x: number; y: number; diameter: number };

/** the oases of each setting */
export function oasesOf(oases: OasisOptions["oases"]): Oasis[] {
  const d = OASIS_TUNING.oneDiameter;
  if (oases === "large") return [{ x: 0.5, y: 0.5, diameter: d }];
  if (oases === "small") return [{ x: 0.5, y: 0.5, diameter: d / 2 }];
  return [0.25, 0.75].flatMap((y) => [0.25, 0.75].map((x) => ({ x, y, diameter: d / 2 })));
}

/** the area of the oases of a setting, as a share of the world */
export const oasisArea = (oases: OasisOptions["oases"]) =>
  oasesOf(oases).reduce((sum, { diameter }) => sum + (Math.PI * diameter * diameter) / 4, 0);

const rainArea = ({ x, y, diameter }: Oasis): SavedWorldObject => ({
  type: "EllipseRainArea",
  data: { x: x - diameter / 2, y: y - diameter / 2, width: diameter, height: diameter, relative: true, rain: 1 },
});

/** the square inside the circle of an oasis, where generation 1 is born */
const spawnArea = ({ x, y, diameter }: Oasis): SavedWorldObject => {
  const side = diameter / Math.SQRT2;
  return { type: "RectangleSpawnArea", data: { x: x - side / 2, y: y - side / 2, width: side, height: side, relative: true, zone: 1 } };
};

/**
 * The map of a setting: a rain area per oasis and a spawn area inside each, every one zone 1. With
 * drought, the oases have OASIS_TUNING.drought of their width.
 */
export function oasisMap(oases: OasisOptions["oases"], drought = false): SavedWorldObject[] {
  const scale = drought ? OASIS_TUNING.drought : 1;
  const list = oasesOf(oases).map((oasis) => ({ ...oasis, diameter: oasis.diameter * scale }));
  return [...list.map(rainArea), ...list.map(spawnArea)];
}

type SavedSpeciesEntry = { name?: string; genome: number[]; share?: number; generation1?: boolean; zone?: number; [key: string]: unknown };

/**
 * The base with the settings of the page: the oases as its map, rain only on them, and the species
 * of generation 1 of the kinds that live, OASIS_TUNING.start of their counts scaled by the area of
 * the oases, all born in zone 1.
 * Throws when the base has no plant species.
 */
export function applyOasisOptions(base: SavedSimulationData, options: OasisOptions): SavedSimulationData {
  const saved = applyAulaOptions(base, { carnivores: "few", herbivores: "normal", rain: "normal" });
  const species: SavedSpeciesEntry[] = base.constants?.POPULATION_DEFAULT_SPECIES ?? [];
  const kinds = aulaSpecies(base);
  if (!kinds.some(({ kind, count }) => kind === "plants" && count > 0)) throw new Error("it has no plant species.");
  const lives = (kind: AulaKind) =>
    kind === "plants" || (kind === "herbivores" && options.life !== "plants") || (kind === "carnivores" && options.life === "all");
  // so that they fit in the spawn areas, which are as large as the oases
  const area = oasisArea(options.oases) / oasisArea("large");
  const counts = kinds.map(({ kind, count }) =>
    count === 0 || kind === "other" || !lives(kind) ? 0 : Math.max(1, Math.round(count * OASIS_TUNING.start[kind] * area)));
  const total = counts.reduce((sum, count) => sum + count, 0);
  const scaled = species.map((entry, index) =>
    kinds[index].count === 0 ? entry : { ...entry, share: counts[index], generation1: counts[index] > 0, zone: 1 });
  return {
    ...saved,
    constants: { ...saved.constants, POPULATION_DEFAULT_SPECIES: scaled },
    worldGenerationsData: { ...saved.worldGenerationsData, initialPopulation: total },
    worldControllerData: {
      ...saved.worldControllerData,
      ACTION_COSTS: { ...saved.worldControllerData.ACTION_COSTS, Photosynthesis: OASIS_TUNING.plantUpkeep },
      REPRODUCTION_OFFSPRING_MAX_DISTANCE_PERCENT: OASIS_TUNING.seedDistance,
    },
    worldObjects: oasisMap(options.oases),
    waterData: { ...saved.waterData, rainType: "rainTypeZones" },
  };
}

/** the SimulationData of a run of the page */
export function oasisSimulationData(
  worldController: WorldController, base: SavedSimulationData, options: OasisOptions, seed?: number,
): SimulationData {
  const saved = applyOasisOptions(base, options);
  if (seed !== undefined) saved.worldControllerData = { ...saved.worldControllerData, seed };
  return deserializeSimulationData(worldController, saved);
}

/**
 * The drought: the map of the run on screen becomes that of oasisMap(oases, true), in the middle of
 * the run, keeping its creatures and the water of its cells. Outside the smaller oases it stops
 * raining, so their cells dry up as the plants drink and the water evaporates.
 */
export function applyDrought(worldController: WorldController, oases: OasisOptions["oases"]): void {
  const current = worldController.simData;
  worldControllerSimDataHotChange(worldController, {
    ...current,
    worldObjects: deserializeObjects(oasisMap(oases, true)),
    worldGenerationsData: { ...current.worldGenerationsData },
    worldControllerData: { ...current.worldControllerData },
  });
}

/** how far from an oasis a living thing still counts as of that oasis, times its radius */
const OASIS_REACH = 1.25;

/**
 * The living things of each kind near each oasis of a setting (the oases without the drought, so
 * that an oasis keeps its number), within OASIS_REACH of its radius; the animals that wander far
 * into the desert count in none.
 */
export function countByOasis(worldController: WorldController, oases: OasisOptions["oases"]): AulaCounts[] {
  const size = worldController.size;
  const list = oasesOf(oases);
  const counts = list.map(() => ({ plants: 0, herbivores: 0, carnivores: 0 }));
  const kind = { plant: "plants", animal_small: "herbivores", animal_large: "carnivores", unknown: null } as const;
  for (const creature of worldController.generations.currentCreatures) {
    const key = kind[creature.trophicLevel];
    if (!creature.isAlive || !key) continue;
    const x = (creature.position[0] + 0.5) / size;
    const y = (creature.position[1] + 0.5) / size;
    const index = list.findIndex((o) => Math.hypot(x - o.x, y - o.y) <= (o.diameter / 2) * OASIS_REACH);
    if (index >= 0) counts[index][key]++;
  }
  return counts;
}
