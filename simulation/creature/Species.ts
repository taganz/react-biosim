import type Creature from "@/simulation/creature/Creature";
import Genome from "@/simulation/creature/brain/Genome";
import { computeSpeciesId } from "./speciesId";
import CreaturePhenothype from "./CreaturePhenothype";

/** the reference genome of a creature's species (see Creature.speciesGenes): its own genome when it has the same genes */
export function speciesGenome(creature: Creature): Genome {
  const genome = creature.brain.genome;
  return creature.speciesGenes === genome.genes ? genome : new Genome([...creature.speciesGenes]);
}

/** A species (a lineage, see speciesId.ts) and some of its creatures */
export class Species {
  /** speciesId of its creatures */
  id: string;
  /** the species it came from, null for a root */
  parentId: string | null;
  /** generation in which it appeared, when known */
  firstGen?: number;

  constructor(public genome: Genome, public creatures: Creature[] = [], id?: string, parentId: string | null = null, firstGen?: number) {
    this.id = id ?? computeSpeciesId(genome.genes, null);
    this.parentId = id === undefined ? null : parentId;
    this.firstGen = firstGen;
  }

  /** the species of a creature, with it as its only known creature */
  static of(creature: Creature): Species {
    return new Species(speciesGenome(creature).clone(), [creature], creature.speciesId, creature.speciesParentId);
  }

  // same colour as the creatures on the world, so it follows the phenotype mode. In the "fitness" mode,
  // where each creature has its own shade, the average of the living ones (of all when none is alive)
  getColor(): string {
    const first = this.creatures[0];
    if (first?.generations.phenotypeColorMode === "fitness") {
      const living = this.creatures.filter((creature) => creature.isAlive);
      const counted = living.length > 0 ? living : this.creatures;
      const total = counted.reduce((sum, creature) => sum + creature.fitnessPosition, 0);
      return CreaturePhenothype.fitnessColor(first.trophicLevel, total / counted.length);
    }
    return first?.getColor() ?? this.genome.getColor();
  }
}
