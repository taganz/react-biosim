import CreaturePhenothype from "@/simulation/creature/CreaturePhenothype";
import { PhenoTypeColorMode } from "@/simulation/creature/PhenoTypeColorMode";
import Genome, { Gene } from "@/simulation/creature/brain/Genome";
import { Genus } from "@/simulation/creature/genus";
import { computeSpeciesId } from "@/simulation/creature/speciesId";

/**
 * The colour a creature with these genes and genus (see genusOfGenes) gets in generation 1, in the
 * phenotype mode: as a creature without a parent, its species is computed from its genes alone
 */
export function speciesColor(genes: readonly Gene[], genus: Genus, mode: PhenoTypeColorMode): string {
  return CreaturePhenothype.genomeColor(mode, genus, new Genome(genes.slice()), computeSpeciesId(genes, null));
}
