import type WorldController from "@/simulation/world/WorldController";
import type Creature from "@/simulation/creature/Creature";
import { missingForGenomes, translateGenome } from "@/simulation/creature/brain/geneTranslation";
import type { PlaceMode } from "./store/labAtoms";
import type { Words } from "@/components/i18n/lang";
import type { Translate } from "@/components/i18n/useLang";

export type PlaceOutcome = {
  message: { text: string; error: boolean };
  /** leave place mode */
  stop: boolean;
  creature?: Creature;
};

const REFUSALS: Record<"outside" | "obstacle" | "noGenes" | "waiting", Words> = {
  outside: { en: "That cell is outside the world.", es: "Esa celda está fuera del mundo.", ca: "Aquesta cel·la és fora del món." },
  obstacle: { en: "That cell is an obstacle: a creature cannot be placed there.", es: "Esa celda es un obstáculo: no se puede colocar allí una criatura.", ca: "Aquesta cel·la és un obstacle: no s'hi pot col·locar una criatura." },
  noGenes: { en: "The genome has no genes.", es: "El genoma no tiene genes.", ca: "El genoma no té gens." },
  waiting: { en: "Wait for the next generation to start: the world is between two generations.", es: "Espera a que empiece la siguiente generación: el mundo está entre dos generaciones.", ca: "Espera que comenci la generació següent: el món és entre dues generacions." },
};

// A click on the world in place mode: the genes rewritten for the running simulation, and placed
export function placeOnWorld(world: WorldController, mode: PlaceMode, x: number, y: number, t: Translate): PlaceOutcome {
  const decoding = world.generations.geneDecoding;
  // the Lab asks to enable what is missing before place mode starts; an Update simulation since may have removed it
  const missing = missingForGenomes([mode.genes], mode.decoding, decoding);
  const lacks = [...missing.sensors, ...missing.actions, ...(missing.maxNeurons !== null ? [t({ en: "Max neurons {max}", es: "Máx. neuronas {max}", ca: "Màx. neurones {max}" }, { max: missing.maxNeurons })] : [])];
  if (lacks.length > 0) {
    return {
      stop: true,
      message: {
        error: true,
        text: t({ en: "The simulation no longer has {lacks}, which {name} uses. Place it again from its tab.", es: "La simulación ya no tiene {lacks}, que usa {name}. Colócala otra vez desde su pestaña.", ca: "La simulació ja no té {lacks}, que fa servir {name}. Col·loca-la una altra vegada des de la seva pestanya." }, { lacks: lacks.join(", "), name: mode.label }),
      },
    };
  }
  const genes = translateGenome(mode.genes, mode.decoding, decoding).genes;
  const result = world.placeCreature(x, y, genes, mode.label, mode.locks ?? null);
  if (result.error) return { stop: false, message: { error: true, text: t(REFUSALS[result.error]) } };
  const { creature, replaced } = result;
  return {
    stop: false,
    creature,
    message: {
      error: false,
      text: replaced
        ? t({ en: "Creature #{id} placed at ({x}, {y}), replacing creature #{replaced}.", es: "Criatura #{id} colocada en ({x}, {y}), en lugar de la criatura #{replaced}.", ca: "Criatura #{id} col·locada a ({x}, {y}), en lloc de la criatura #{replaced}." }, { id: creature.id, x, y, replaced: replaced.id })
        : t({ en: "Creature #{id} placed at ({x}, {y}).", es: "Criatura #{id} colocada en ({x}, {y}).", ca: "Criatura #{id} col·locada a ({x}, {y})." }, { id: creature.id, x, y }),
    },
  };
}
