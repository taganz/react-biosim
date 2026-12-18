"use client";

import useWorldValue from "@/hooks/useWorldValue";
import { AnimalSpeciesRef } from "@/simulation/generations/creatureQueries";
import { useT } from "@/components/i18n/useLang";

function SpeciesCode({ species }: { species: AnimalSpeciesRef }) {
  return (
    <span className="text-shadow-sm px-1 font-bold" style={{ backgroundColor: species.color }}>
      {species.code}
    </span>
  );
}

// Genome sizes of the animals. Unlike the summary line, it only changes when a generation ends.
export default function AnimalGenomeSummary() {
  const stats = useWorldValue((world) => world.generations.lastAnimalGenomeStats, null);
  const t = useT();
  if (!stats || (stats.alive === 0 && !stats.mostOldAgeDeaths)) return null;

  const { generation, largest, averageGenomeSize, mostOldAgeDeaths } = stats;

  return (
    <div className="flex flex-col gap-1 tabular-nums">
      <strong>{t({ en: "Animals at the end of generation {generation}", es: "Animales al final de la generación {generation}", ca: "Animals al final de la generació {generation}" }, { generation })}</strong>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
        <span title={t({ en: "Among the animals alive when the generation ended. When several species have this size, the one with most creatures is shown", es: "Entre los animales vivos al acabar la generación. Cuando varias especies tienen este tamaño, se muestra la que tiene más criaturas", ca: "Entre els animals vius en acabar la generació. Quan diverses espècies tenen aquesta mida, es mostra la que té més criatures" })}>
          {t({ en: "Largest genome:", es: "Genoma más grande:", ca: "Genoma més gran:" })}{" "}
          {largest
            ? <>{largest.species.genomeSize} {t({ en: "genes", es: "genes", ca: "gens" })}, <SpeciesCode species={largest.species} /></>
            : t({ en: "none alive", es: "ninguno vivo", ca: "cap de viu" })}
        </span>
        <span title={t({ en: "Among the animals alive when the generation ended", es: "Entre los animales vivos al acabar la generación", ca: "Entre els animals vius en acabar la generació" })}>
          {t({ en: "Average genome:", es: "Genoma medio:", ca: "Genoma mitjà:" })} {averageGenomeSize !== null
            ? t({ en: "{n} genes", es: "{n} genes", ca: "{n} gens" }, { n: averageGenomeSize.toFixed(1) })
            : t({ en: "none alive", es: "ninguno vivo", ca: "cap de viu" })}
        </span>
        <span title={t({ en: "Counted during the generation", es: "Contadas durante la generación", ca: "Comptades durant la generació" })}>
          {t({ en: "Most deaths of old age:", es: "Más muertes por vejez:", ca: "Més morts per vellesa:" })}{" "}
          {mostOldAgeDeaths ? (
            <>
              <SpeciesCode species={mostOldAgeDeaths.species} /> {t({ en: "{deaths} deaths, {genes} genes", es: "{deaths} muertes, {genes} genes", ca: "{deaths} morts, {genes} gens" }, { deaths: mostOldAgeDeaths.deaths, genes: mostOldAgeDeaths.species.genomeSize })}
            </>
          ) : t({ en: "none", es: "ninguna", ca: "cap" })}
        </span>
      </div>
    </div>
  );
}
