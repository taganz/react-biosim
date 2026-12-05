"use client";

import { useMemo } from "react";
import { useAtom } from "jotai";
import { FaTrash } from "react-icons/fa";
import Button from "@/components/global/Button";
import { simulationDataAtom } from "../../store";
import { CONSTANTS_DEFAULT } from "@/simulation/constantsDefault";
import ImportSpecies from "./ImportSpecies";
import NumberInput from "@/components/global/inputs/NumberInput";
import { creaturesBySpecies, speciesShare } from "@/simulation/generations/population/DefaultSpeciesPopulation";
import { editorContext, genusOfGenes } from "@/simulation/creature/brain/genomeEditing";
import { GENUS_LABELS } from "../population/genusLabels";
import { speciesColor } from "./speciesColor";
import SendToLabButton from "../lab/SendToLabButton";
import { decodingFromData } from "@/simulation/creature/brain/geneTranslation";

type SpeciesList = typeof CONSTANTS_DEFAULT["POPULATION_DEFAULT_SPECIES"];

// The genomes of generation 1 for the Default Species strategy (constants.POPULATION_DEFAULT_SPECIES in the draft)
export default function DefaultSpeciesList() {
  const [simulationData, setSimulationData] = useAtom(simulationDataAtom);
  const species: SpeciesList = simulationData.constants?.POPULATION_DEFAULT_SPECIES ?? [];
  const population = simulationData.worldGenerationsData.initialPopulation;
  const colorMode = simulationData.worldGenerationsData.phenotypeColorMode;
  // the genomes are read with the enabled lists of the draft, as generation 1 will build them
  const context = useMemo(
    () => editorContext(simulationData.worldGenerationsData, simulationData.worldControllerData),
    [simulationData.worldGenerationsData, simulationData.worldControllerData]
  );

  const update = (change: (list: SpeciesList) => SpeciesList) => {
    setSimulationData((prev) => ({
      ...prev,
      constants: {
        ...prev.constants,
        POPULATION_DEFAULT_SPECIES: change(prev.constants?.POPULATION_DEFAULT_SPECIES as SpeciesList ?? []),
      },
    }));
  };

  const remove = (index: number) => update((list) => list.filter((_, i) => i !== index));

  const setShare = (index: number, share: number) =>
    update((list) => list.map((entry, i) => (i === index ? { ...entry, share } : entry)));

  const decoding = useMemo(() => decodingFromData(simulationData.worldGenerationsData), [simulationData.worldGenerationsData]);

  // the same rounding as the strategy: in proportion to the shares, the remainder to the largest fractions
  const counts = creaturesBySpecies(species, population);
  const shareSum = species.reduce((sum, entry) => sum + speciesShare(entry), 0);

  return (
    <div className="flex flex-col gap-2 rounded-md border border-grey-mid p-3">
      <h4 className="font-bold">Species of generation 1</h4>
      <p className="text-xs">
        Generation 1 is made of these genomes, copied without mutation. Each one gets a number of creatures in
        proportion to its Share (2 gets twice as many as 1, 0 gets none). Later generations
        are children of the survivors, as in Asexual Zone. Add species from a .sim file below, with the + button
        of &quot;Top species in the loaded file&quot;, or edit POPULATION_DEFAULT_SPECIES under Constants. Genes
        refer to sensors and actions by their position among the enabled ones: species imported from a file are
        rewritten for the ones enabled now, so enable the sensors and actions first. Apply changes with Restart.
      </p>
      {species.length > 0 ? (
        <ol className="flex flex-col gap-2">
          {species.map((entry, index) => {
            const { name, genome } = entry;
            const genus = genusOfGenes(genome, context);
            return (
              <li key={index} className="flex items-start gap-3 border border-grey-mid p-2">
                <span
                  className="mt-1 h-4 w-4 shrink-0 rounded-sm"
                  style={{ backgroundColor: speciesColor(genome, genus, colorMode) }}
                  aria-hidden
                />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="break-all">{name || `Species ${index + 1}`}</span>
                  <span className="text-xs tabular-nums">
                    {genus !== "unknown" && `${GENUS_LABELS[genus]} · `}
                    {genome.length} {genome.length === 1 ? "gene" : "genes"} · {counts[index]} creatures
                    {shareSum > 0 && ` (${(100 * speciesShare(entry) / shareSum).toFixed(1)}%)`}
                  </span>
                </div>
                <div className="w-20 shrink-0">
                  <NumberInput
                    label={<span className="text-xs">Share</span>}
                    value={speciesShare(entry)}
                    onChange={(value) => setShare(index, value)}
                    step={1}
                    min={0}
                  />
                </div>
                <SendToLabButton genes={genome} decoding={decoding} name={name || `Species ${index + 1}`} source="species of generation 1" />
                <Button
                  variant="dark"
                  icon={<FaTrash className="inline-block" />}
                  aria-label={`Remove ${name || `species ${index + 1}`}`}
                  title="Remove"
                  className="shrink-0"
                  onClick={() => remove(index)}
                />
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="bg-red p-2 text-sm">
          The list is empty, so generation 1 gets random genomes, as in Asexual Zone.
        </p>
      )}
      <ImportSpecies />
    </div>
  );
}
