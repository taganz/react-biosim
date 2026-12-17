import type WorldController from "@/simulation/world/WorldController";
import type Creature from "@/simulation/creature/Creature";
import { missingForGenomes, translateGenome } from "@/simulation/creature/brain/geneTranslation";
import type { PlaceMode } from "./store/labAtoms";

export type PlaceOutcome = {
  message: { text: string; error: boolean };
  /** leave place mode */
  stop: boolean;
  creature?: Creature;
};

const REFUSALS = {
  outside: "That cell is outside the world.",
  obstacle: "That cell is an obstacle: a creature cannot be placed there.",
  noGenes: "The genome has no genes.",
  waiting: "Wait for the next generation to start: the world is between two generations.",
};

// A click on the world in place mode: the genes rewritten for the running simulation, and placed
export function placeOnWorld(world: WorldController, mode: PlaceMode, x: number, y: number): PlaceOutcome {
  const decoding = world.generations.geneDecoding;
  // the Lab asks to enable what is missing before place mode starts; an Update simulation since may have removed it
  const missing = missingForGenomes([mode.genes], mode.decoding, decoding);
  const lacks = [...missing.sensors, ...missing.actions, ...(missing.maxNeurons !== null ? [`Max neurons ${missing.maxNeurons}`] : [])];
  if (lacks.length > 0) {
    return {
      stop: true,
      message: {
        error: true,
        text: `The simulation no longer has ${lacks.join(", ")}, which ${mode.label} uses. Place it again from its tab.`,
      },
    };
  }
  const genes = translateGenome(mode.genes, mode.decoding, decoding).genes;
  const result = world.placeCreature(x, y, genes, mode.label, mode.locks ?? null);
  if (result.error) return { stop: false, message: { error: true, text: REFUSALS[result.error] } };
  const { creature, replaced } = result;
  return {
    stop: false,
    creature,
    message: {
      error: false,
      text: `Creature #${creature.id} placed at (${x}, ${y})` + (replaced ? `, replacing creature #${replaced.id}.` : "."),
    },
  };
}
