import type { Gene } from "./Genome";

/**
 * The weight of a gene is its low 16 bits, read as -4..4 (see decodeGene). The high 16 bits are the
 * structure of the connection: its source and its sink.
 */

/** the largest weight 16 bits can hold */
export const MAX_GENE_WEIGHT = 4 - 1 / 8192;

/** defaults of the settings of weight drift, for files that do not have them */
export const WEIGHT_DRIFT_PROBABILITY_DEFAULT = 0;
export const WEIGHT_DRIFT_STEP_DEFAULT = 0.25;
export const SPECIES_WEIGHT_THRESHOLD_DEFAULT = 0;

export function geneWeight(gene: Gene): number {
  return (gene & 65535) / 8192 - 4;
}

/** the same connection with its weight moved by delta, kept within -4..MAX_GENE_WEIGHT */
export function shiftGeneWeight(gene: Gene, delta: number): Gene {
  const weight = Math.min(MAX_GENE_WEIGHT, Math.max(-4, geneWeight(gene) + delta));
  return (gene & ~65535) | Math.round((weight + 4) * 8192);
}

/** whether two genes are the same connection, whatever their weights */
export function sameConnection(a: Gene, b: Gene): boolean {
  return (a >>> 16) === (b >>> 16);
}

/**
 * Whether genes differ from reference only in the weights of their connections, each one by less
 * than threshold. Genes for which isFixed is true (the trait genes) must be equal. A threshold of 0
 * or less is never met.
 */
export function withinWeightThreshold(
  genes: readonly Gene[],
  reference: readonly Gene[],
  threshold: number,
  isFixed?: (gene: Gene) => boolean
): boolean {
  if (threshold <= 0 || genes.length !== reference.length) return false;
  for (let i = 0; i < genes.length; i++) {
    const gene = genes[i];
    const ref = reference[i];
    if (gene === ref) continue;
    if (!sameConnection(gene, ref)) return false;
    if (isFixed && isFixed(ref)) return false;
    if (Math.abs(geneWeight(gene) - geneWeight(ref)) >= threshold) return false;
  }
  return true;
}
