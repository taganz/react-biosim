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

// a number for each loaded file, so its section is mounted again, and open, after every load
const loadIds = new WeakMap<object, number>();
const getLoadId = (loaded: object) => {
  if (!loadIds.has(loaded)) loadIds.set(loaded, nextLoadId++);
  return loadIds.get(loaded)!;
};
let nextLoadId = 0;

// The species with most creatures in the last loaded file, with their genome to copy in hexadecimal
// or to send to the lab, where species are marked for generation 1 (Default Species strategy)
export default function LoadedSpecies() {
  const loaded = useAtomValue(loadedSpeciesAtom);
  const simulationData = useAtomValue(simulationDataAtom);
  // the colours of the species as the draft reads them
  const context = useMemo(
    () => editorContext(simulationData.worldGenerationsData, simulationData.worldControllerData),
    [simulationData.worldGenerationsData, simulationData.worldControllerData]
  );
  const colorMode = simulationData.worldGenerationsData.phenotypeColorMode;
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
      title="Top species in the loaded file"
      description={
        summary.totalCreatures > 0
          ? `${sourceName}: ${summary.totalCreatures} creatures of ${summary.totalSpecies} species. ` +
            `Up to 10 with most creatures and at least 1% of them, with their share of all the creatures.`
          : firstGenerationSpecies
            ? `${sourceName} has no creatures: it is a setup. Generation 1 is made of its ` +
              `${firstGenerationSpecies.length === 1 ? "species" : `${firstGenerationSpecies.length} species`} of the ` +
              `Default Species strategy: ${firstGenerationSpecies.join(", ")}.`
            : `${sourceName} has no creatures: it is a setup, so the run starts with random genomes.`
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
                    <strong>{percentage.toFixed(2)}%</strong> · {creatures} creatures · {genome.genes.length} genes
                  </span>
                  <code className="word-spacing-md break-all text-xs">{hex}</code>
                </div>
                <Button
                  variant="dark"
                  icon={copied === `hex:${hex}` ? <FaCheck className="inline-block" /> : <FaClipboard className="inline-block" />}
                  aria-label="Copy genome"
                  title={copied === `hex:${hex}` ? "Copied" : "Copy genome"}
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
          {summary.top.length > 0 ? "Other: " : "All under 1%: "}
          {summary.rest.species} species {summary.rest.percentage.toFixed(2)}% {summary.rest.creatures} creatures
        </p>
      )}
    </ScenarioSection>
  );
}
