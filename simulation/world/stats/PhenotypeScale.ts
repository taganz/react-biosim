import type Creature from "../../creature/Creature";
import type { KnownTrophicLevel } from "../../creature/genus";
import { PhenotypeMetric, isTraitMetric, metricRate, traitPosition } from "../../creature/phenotypeMetrics";

/** the part of the creatures with a value that stays below the top of the scale */
const TOP_PERCENTILE = 0.95;

/**
 * The scale of the shades of the "fitness" phenotype mode. For a rate, each trophic level has its own top:
 * the highest 95th percentile its creatures have reached in the run. It never goes down, so a world that
 * gets more intense is a population that does better, which a scale of the current creatures would hide.
 * Creatures at 0 are left out of the percentile, or a level where few succeed would have a top of 0.
 *
 * Only kept while the mode is on, and started again when the metric changes. Not saved.
 */
export default class PhenotypeScale {
  private metric: PhenotypeMetric | null = null;
  private tops = PhenotypeScale.noTops();

  private static noTops(): Record<KnownTrophicLevel, number> {
    return { plant: 0, animal_small: 0, animal_large: 0 };
  }

  update(creatures: readonly Creature[], metric: PhenotypeMetric): void {
    if (metric !== this.metric) {
      this.metric = metric;
      this.tops = PhenotypeScale.noTops();
    }
    if (isTraitMetric(metric)) return;
    const rates: Record<KnownTrophicLevel, number[]> = { plant: [], animal_small: [], animal_large: [] };
    for (const creature of creatures) {
      const level = creature.trophicLevel;
      if (!creature.isAlive || level === "unknown") continue;
      const rate = metricRate(creature, metric);
      if (rate > 0) rates[level].push(rate);
    }
    for (const level of Object.keys(rates) as KnownTrophicLevel[]) {
      const sorted = rates[level].sort((a, b) => a - b);
      if (sorted.length === 0) continue;
      const top = sorted[Math.ceil(sorted.length * TOP_PERCENTILE) - 1];
      if (top > this.tops[level]) this.tops[level] = top;
    }
  }

  /** the top of a rate for this level; 0 before any creature has a value */
  top(level: KnownTrophicLevel, metric: PhenotypeMetric): number {
    return metric === this.metric ? this.tops[level] : 0;
  }

  /** where a creature is in the scale, from 0 (low) to 1 (high) */
  position(creature: Creature, metric: PhenotypeMetric): number {
    if (isTraitMetric(metric)) return traitPosition(creature, metric);
    const level = creature.trophicLevel;
    if (level === "unknown") return 0;
    const rate = metricRate(creature, metric);
    if (rate <= 0) return 0;
    const top = this.top(level, metric);
    return top > 0 ? Math.min(1, rate / top) : 1;
  }
}
