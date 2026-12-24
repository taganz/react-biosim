import useWorldValue from "@/hooks/useWorldValue";
import { useT } from "@/components/i18n/useLang";
import { rankingFitness } from "@/components/i18n/engineText";
import { geneTraitSettings } from "@/simulation/generations/selection/geneTraitRanking";

/**
 * The name of the fitness of the running simulation, in the language of the interface. isSurvivalRate: the
 * selection method has no ranking with a value of its own, so the fitness is the share that survived
 */
export default function useFitnessText(): { label: string; unit: string; name: string; isSurvivalRate: boolean } {
  const t = useT();
  const ranking = useWorldValue((world) => world.generations.selectionMethod.ranking.name, "");
  const trait = useWorldValue((world) => geneTraitSettings(world.simData.constants).trait, "Stamina");
  const fitness = rankingFitness(ranking, trait);
  const label = fitness ? t(fitness.label) : t({ en: "Survival rate", es: "Tasa de supervivencia", ca: "Taxa de supervivència" });
  const unit = fitness ? (fitness.unit ? t(fitness.unit) : "") : "%";
  return { label, unit, name: unit ? `${label} (${unit})` : label, isSurvivalRate: fitness === null };
}
