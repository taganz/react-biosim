"use client";

import { useMemo, useState } from "react";
import { useAtomValue } from "jotai";
import { FaCheck, FaClipboard } from "react-icons/fa";
import Button from "@/components/global/Button";
import { loadedSpeciesAtom, simulationDataAtom } from "@/components/simulation/store";
import Genome from "@/simulation/creature/brain/Genome";
import ScenarioSection from "./ScenarioSection";
import { editorContext, genusOfGenes } from "@/simulation/creature/brain/genomeEditing";
import { speciesColor } from "./speciesColor";
import { importGenome } from "@/simulation/creature/importSpecies";
import SendToLabButton from "../lab/SendToLabButton";
import { useT } from "@/components/i18n/useLang";

// a number for each loaded file, so its section is mounted again, and open, after every load
const loadIds = new WeakMap<object, number>();
const getLoadId = (loaded: object) => {
  if (!loadIds.has(loaded)) loadIds.set(loaded, nextLoadId++);
  return loadIds.get(loaded)!;
};
let nextLoadId = 0;

// The species with most creatures in the last loaded file, with their genome to copy in hexadecimal
// or to send to the lab, where species are marked for generation 1 (Lab Species strategy)
export default function LoadedSpecies() {
  const loaded = useAtomValue(loadedSpeciesAtom);
  const simulationData = useAtomValue(simulationDataAtom);
  // the colours of the species as the draft reads them
  const context = useMemo(
    () => editorContext(simulationData.worldGenerationsData, simulationData.worldControllerData),
    [simulationData.worldGenerationsData, simulationData.worldControllerData]
  );
  const colorMode = simulationData.worldGenerationsData.phenotypeColorMode;
  const t = useT();
  // the genome copied last, to show it was copied
  const [copied, setCopied] = useState<string | null>(null);

  if (!loaded) return null;
  const { sourceName, summary, firstGenerationSpecies, decoding } = loaded;
  // the genes of the file rewritten for the draft, which may enable other sensors, actions or Max neurons
  const forDraft = (genome: Genome) => importGenome(genome, decoding, simulationData.worldGenerationsData).genes;

  const copy = (text: string, key: string) => {
    navigator.clipboard.writeText(text).then(
      () => setCopied(key),
      (error) => console.error("Could not copy the genome:", error)
    );
  };

  // the name a species gets in the lab: the file and its place in the list
  const speciesName = (index: number) => `${sourceName.replace(/^"(.*)"$/, "$1")} #${index + 1}`;

  return (
    <ScenarioSection
      key={getLoadId(loaded)}
      id="species"
      defaultOpen
      title={t({ en: "Top species in the loaded file", es: "Especies principales del archivo cargado", ca: "Espècies principals del fitxer carregat" })}
      description={
        summary.totalCreatures > 0
          ? t({ en: "{source}: {creatures} creatures of {species} species. Up to 10 with most creatures and at least 1% of them, with their share of all the creatures.", es: "{source}: {creatures} criaturas de {species} especies. Hasta 10 con más criaturas y al menos el 1 % de ellas, con su parte del total de criaturas.", ca: "{source}: {creatures} criatures de {species} espècies. Fins a 10 amb més criatures i almenys l'1 % d'elles, amb la seva part del total de criatures." }, { source: sourceName, creatures: summary.totalCreatures, species: summary.totalSpecies })
          : firstGenerationSpecies
            ? t({ en: "{source} has no creatures: it is a setup. Generation 1 is made of its {count} species of the Lab Species strategy: {list}.", es: "{source} no tiene criaturas: es una configuración inicial. La generación 1 está formada por sus {count} especies de la estrategia Especies del laboratorio: {list}.", ca: "{source} no té criatures: és una configuració inicial. La generació 1 està formada per les seves {count} espècies de l'estratègia Espècies del laboratori: {list}." }, { source: sourceName, count: firstGenerationSpecies.length, list: firstGenerationSpecies.join(", ") })
            : t({ en: "{source} has no creatures: it is a setup, so the run starts with random genomes.", es: "{source} no tiene criaturas: es una configuración inicial, así que la ejecución empieza con genomas aleatorios.", ca: "{source} no té criatures: és una configuració inicial, així que l'execució comença amb genomes aleatoris." }, { source: sourceName })
      }
    >
      {summary.top.length > 0 && (
        <ol className="flex flex-col gap-2">
          {summary.top.map(({ genome, creatures, percentage }, index) => {
            const hex = genome.toHexadecimalString();
            const genes = forDraft(genome);
            return (
              <li key={hex} className="flex items-start gap-3 border border-grey-mid p-2">
                <span className="w-6 shrink-0 text-right tabular-nums">{index + 1}.</span>
                <span
                  className="mt-1 h-4 w-4 shrink-0 rounded-sm"
                  style={{ backgroundColor: speciesColor(genes, genusOfGenes(genes, context), colorMode) }}
                  aria-hidden
                />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="tabular-nums">
                    <strong>{percentage.toFixed(2)}%</strong> · {creatures} {t({ en: "creatures", es: "criaturas", ca: "criatures" })} · {genome.genes.length} {t({ en: "genes", es: "genes", ca: "gens" })}
                  </span>
                  <code className="word-spacing-md break-all text-xs">{hex}</code>
                </div>
                <Button
                  variant="dark"
                  icon={copied === `hex:${hex}` ? <FaCheck className="inline-block" /> : <FaClipboard className="inline-block" />}
                  aria-label={t({ en: "Copy genome", es: "Copiar el genoma", ca: "Copia el genoma" })}
                  title={copied === `hex:${hex}` ? t({ en: "Copied", es: "Copiado", ca: "Copiat" }) : t({ en: "Copy genome", es: "Copiar el genoma", ca: "Copia el genoma" })}
                  className="shrink-0"
                  onClick={() => copy(hex, `hex:${hex}`)}
                />
                <SendToLabButton genes={genome.genes} decoding={decoding} name={speciesName(index)} source={sourceName.replace(/^"(.*)"$/, "$1")} />
              </li>
            );
          })}
        </ol>
      )}
      {summary.rest.species > 0 && (
        <p className="tabular-nums">
          {summary.top.length > 0 ? t({ en: "Other: ", es: "Otras: ", ca: "Altres: " }) : t({ en: "All under 1%: ", es: "Todas por debajo del 1 %: ", ca: "Totes per sota de l'1 %: " })}
          {summary.rest.species} {t({ en: "species", es: "especies", ca: "espècies" })} {summary.rest.percentage.toFixed(2)}% {summary.rest.creatures} {t({ en: "creatures", es: "criaturas", ca: "criatures" })}
        </p>
      )}
    </ScenarioSection>
  );
}
