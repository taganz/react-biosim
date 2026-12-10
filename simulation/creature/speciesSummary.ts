import Genome from "./brain/Genome";
import { SimulationData } from "../SimulationData";

export type SpeciesSummary = {
  genome: Genome;
  creatures: number;
  /** share of all the creatures in the file, 0-100 */
  percentage: number;
};

export type LoadedSpeciesSummary = {
  /** creatures in the file, of every species */
  totalCreatures: number;
  /** different genomes in the file */
  totalSpecies: number;
  /** the most numerous species first, only those with at least minPercentage */
  top: SpeciesSummary[];
  /** the species left out of top, and their creatures */
  rest: { species: number; creatures: number; percentage: number };
};

// The species with most creatures in a loaded file. A file saved during a generation has species,
// one saved at its start has one genome per creature, and a setup has neither (no creatures)
export function summarizeLoadedSpecies(simulationData: SimulationData, limit = 10, minPercentage = 1): LoadedSpeciesSummary {
  const entries = simulationData.startGenomes
    ? simulationData.startGenomes.map((genome) => ({ genome, creatures: 1 }))
    : (simulationData.species ?? []).map((species) => ({ genome: species.genome, creatures: species.creatures.length }));
  return summarizeGenomeCounts(entries, limit, minPercentage);
}

/**
 * The names of the species generation 1 of a setup is made of: those of POPULATION_DEFAULT_SPECIES when
 * the strategy is Default Species. null when generation 1 has random genomes (or genomes of a genus)
 */
export function firstGenerationSpeciesNames(simulationData: SimulationData): string[] | null {
  if (simulationData.worldGenerationsData.populationStrategy?.name !== "DefaultSpeciesPopulation") return null;
  const species: { name?: string; generation1?: boolean }[] = simulationData.constants?.POPULATION_DEFAULT_SPECIES ?? [];
  const names = species.map((entry, index) => ({ entry, name: entry.name || `Species ${index + 1}` }))
    .filter(({ entry }) => entry.generation1 !== false).map(({ name }) => name);
  return names.length > 0 ? names : null;
}

// Joins the entries with the same genome and keeps the most numerous ones
export function summarizeGenomeCounts(
  entries: Iterable<{ genome: Genome; creatures: number }>,
  limit = 10,
  minPercentage = 1
): LoadedSpeciesSummary {
  const counts = new Map<string, { genome: Genome; creatures: number }>();
  for (const { genome, creatures } of entries) {
    const key = genome.toDecimalString(false);
    const entry = counts.get(key);
    if (entry) entry.creatures += creatures;
    else counts.set(key, { genome, creatures });
  }

  const all = Array.from(counts.values()).filter((entry) => entry.creatures > 0);
  const totalCreatures = all.reduce((sum, entry) => sum + entry.creatures, 0);
  const top = all
    .sort((a, b) => b.creatures - a.creatures)
    .slice(0, limit)
    .map((entry) => ({ ...entry, percentage: (entry.creatures / totalCreatures) * 100 }))
    .filter((entry) => entry.percentage >= minPercentage);

  const restCreatures = totalCreatures - top.reduce((sum, entry) => sum + entry.creatures, 0);
  const rest = {
    species: all.length - top.length,
    creatures: restCreatures,
    percentage: totalCreatures > 0 ? (restCreatures / totalCreatures) * 100 : 0,
  };

  return { totalCreatures, totalSpecies: all.length, top, rest };
}
