"use client";

import useWorldValue from "@/hooks/useWorldValue";
import { TrophicLevel } from "@/simulation/creature/genus";
import { TROPHIC_LEVEL_PLURALS } from "./genusLabels";
import { useT } from "@/components/i18n/useLang";

interface Props {
  speciesCount: number;
}

const COUNTED_GENERA: TrophicLevel[] = ["plant", "animal_small", "animal_large"];

// One line with the state of the whole population. Everything but the species count is live;
// the species are grouped at the start of each generation.
export default function PopulationSummary({ speciesCount }: Props) {
  const alive = useWorldValue((world) => world.generations.currentCreatures.length, 0);
  const t = useT();
  // a string, so the snapshot is a primitive and React only re-renders when a count changes
  const genusCounts = useWorldValue((world) => {
    const counts = COUNTED_GENERA.map(() => 0);
    for (const creature of world.generations.currentCreatures) {
      const index = COUNTED_GENERA.indexOf(creature.trophicLevel);
      if (index >= 0) counts[index]++;
    }
    return counts.join(",");
  }, "");

  const genera = genusCounts
    .split(",")
    .map((count, index) => ({ genus: COUNTED_GENERA[index], count: Number(count) }))
    .filter(({ count }) => count > 0);

  return (
    <div className="flex flex-wrap gap-x-6 gap-y-1 tabular-nums lg:text-lg">
      <span>
        <strong>{t({ en: "Alive creatures:", es: "Criaturas vivas:", ca: "Criatures vives:" })}</strong> {alive}
      </span>
      <span title={t({ en: "Counted at the start of the generation", es: "Contadas al inicio de la generación", ca: "Comptades a l'inici de la generació" })}>
        <strong>{t({ en: "Species:", es: "Especies:", ca: "Espècies:" })}</strong> {speciesCount}
      </span>
      {genera.length > 0 && (
        <span>
          {genera.map(({ genus, count }) => `${t(TROPHIC_LEVEL_PLURALS[genus])} ${count}`).join(" · ")}
        </span>
      )}
    </div>
  );
}
