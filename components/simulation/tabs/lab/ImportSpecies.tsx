"use client";

import { ChangeEvent, useMemo, useState } from "react";
import { useAtomValue, useSetAtom } from "jotai";
import classNames from "classnames";
import { FaCheck, FaFlask } from "react-icons/fa";
import Button from "@/components/global/Button";
import { ToggleGroup } from "@/components/global/ToggleGroup";
import Toggle from "@/components/global/Toggle";
import Genome from "@/simulation/creature/brain/Genome";
import { sendToLabAtom, simulationDataAtom } from "../../store";
import { speciesColor } from "../scenario/speciesColor";
import { importGenome, readSpeciesFile, SpeciesFile } from "@/simulation/creature/importSpecies";
import { editorContext, genusOfGenes } from "@/simulation/creature/brain/genomeEditing";
import { GENUS_LABELS } from "../population/genusLabels";

type Imported = { fileName: string; file: SpeciesFile };

/** where the species of the file come from: its creatures or its species of generation 1 */
type Source = "creatures" | "defaultSpecies";

type Item = { name: string; genome: Genome; detail?: string };

function describeError(error: unknown): string {
  if (error instanceof SyntaxError) return "it is not a valid simulation file (invalid JSON).";
  if (error instanceof Error) return error.message;
  return String(error);
}

// Reads the species of a .sim file, without loading it, to add them to the lab: those of its
// creatures, or its own species of generation 1 (what a setup has). The lab keeps every sensor and
// action, so their genes keep their brains whatever the scenario enables.
export default function ImportSpecies() {
  const simulationData = useAtomValue(simulationDataAtom);
  const sendToLab = useSetAtom(sendToLabAtom);
  const [imported, setImported] = useState<Imported | null>(null);
  const [source, setSource] = useState<Source>("creatures");
  const [error, setError] = useState<string | null>(null);
  // the species of this file already added, as "source:place in the list"
  const [added, setAdded] = useState<Set<string>>(() => new Set());

  const scenario = simulationData.worldGenerationsData;
  // the colour and genus of a species as the scenario reads it, as the lab list shows them
  const context = useMemo(
    () => editorContext(scenario, simulationData.worldControllerData),
    [scenario, simulationData.worldControllerData]
  );

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const fileInput = e.target.files?.[0];
    // reset the input so choosing the same file again reads it again
    e.target.value = "";
    if (!fileInput) return;
    try {
      const file = readSpeciesFile(await fileInput.text());
      setImported({ fileName: fileInput.name, file });
      // a setup has no creatures: show its species of generation 1
      setSource(file.summary.top.length === 0 && file.defaultSpecies.length > 0 ? "defaultSpecies" : "creatures");
      setAdded(new Set());
      setError(null);
    } catch (err) {
      console.error(`Error reading ${fileInput.name}:`, err);
      setImported(null);
      setError(`Could not read "${fileInput.name}": ${describeError(err)}`);
    }
  };

  const baseName = imported?.fileName.replace(/\.(sim|txt|json)$/i, "") ?? "";
  const summary = imported?.file.summary;
  const defaultSpecies = imported?.file.defaultSpecies ?? [];
  const hasCreatures = (summary?.top.length ?? 0) > 0;
  const hasDefaultSpecies = defaultSpecies.length > 0;

  const items: Item[] = !summary
    ? []
    : source === "creatures"
      ? summary.top.map(({ genome, creatures, percentage }, index) => ({
          name: `${baseName} #${index + 1}`,
          genome,
          detail: `${percentage.toFixed(2)}% · ${creatures} creatures`,
        }))
      : defaultSpecies.map(({ name, genome }) => ({ name, genome }));

  const key = (index: number) => `${source}:${index}`;

  const add = (indexes: number[]) => {
    if (!imported) return;
    for (const index of indexes) {
      sendToLab({ genes: items[index].genome.genes, decoding: imported.file.decoding, name: items[index].name, source: baseName });
    }
    setAdded((prev) => {
      const next = new Set(prev);
      indexes.forEach((index) => next.add(key(index)));
      return next;
    });
  };

  const notAdded = items.map((_, index) => index).filter((index) => !added.has(key(index)));

  const description = () => {
    if (!imported || !summary) return "";
    const file = `"${imported.fileName}"`;
    if (!hasCreatures && !hasDefaultSpecies) {
      return `${file} has no creatures and no species of generation 1: there are no species to import.`;
    }
    if (source === "defaultSpecies") {
      return `${file}: ${defaultSpecies.length} species of generation 1 (POPULATION_DEFAULT_SPECIES of the file):`;
    }
    return (
      `${file}: ${summary.totalCreatures} creatures of ${summary.totalSpecies} species` +
      (summary.rest.species > 0 ? `. The ${summary.top.length} with most creatures:` : ":")
    );
  };

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="import-species-file" className="text-sm">
        Import species from a .sim file
      </label>
      <input
        id="import-species-file"
        className={classNames(
          "text-sm file:mr-4 file:cursor-pointer file:rounded-md file:border-0 file:bg-grey-mid",
          "file:px-3 file:py-1 file:text-sm file:text-white hover:file:brightness-90"
        )}
        type="file"
        accept=".sim,.txt,.json"
        onChange={handleFile}
      />
      {error && <p className="bg-red p-2 text-sm">{error}</p>}
      {imported && summary && (
        <div className="flex flex-col gap-2">
          {hasCreatures && hasDefaultSpecies && (
            <ToggleGroup
              role="group"
              aria-label="Species to import"
              className="self-start"
              value={source}
              onChange={(value: Source) => setSource(value)}
            >
              <Toggle value="creatures">Creatures</Toggle>
              <Toggle value="defaultSpecies">Species of generation 1</Toggle>
            </ToggleGroup>
          )}
          <p className="text-xs">{description()}</p>
          {items.length > 0 && (
            <>
              <ol className="flex max-h-96 flex-col gap-2 overflow-y-auto">
                {items.map(({ name, genome, detail }, index) => {
                  // the genes as the scenario reads them, for the colour
                  const genes = importGenome(genome, imported.file.decoding, scenario).genes;
                  const isAdded = added.has(key(index));
                  const genus = genusOfGenes(genes, context);
                  return (
                    <li key={key(index)} className="flex items-start gap-3 border border-grey-mid p-2">
                      <span
                        className="mt-1 h-4 w-4 shrink-0 rounded-sm"
                        style={{ backgroundColor: speciesColor(genes, genus, scenario.phenotypeColorMode) }}
                        aria-hidden
                      />
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="break-all">{name}</span>
                        <span className="text-xs tabular-nums">
                          {genus !== "unknown" && `${GENUS_LABELS[genus]} · `}
                          {detail && `${detail} · `}
                          {genome.genes.length} genes
                        </span>
                      </div>
                      <Button
                        variant="dark"
                        icon={isAdded ? <FaCheck className="inline-block" /> : <FaFlask className="inline-block" />}
                        aria-label={`Add ${name} to the lab`}
                        title={isAdded ? "Added to the lab (click to add it again)" : "Add to the lab"}
                        className="shrink-0"
                        onClick={() => add([index])}
                      />
                    </li>
                  );
                })}
              </ol>
              {source === "creatures" && summary.rest.species > 0 && (
                <p className="text-xs tabular-nums">
                  Not shown: {summary.rest.species} species, {summary.rest.creatures} creatures (
                  {summary.rest.percentage.toFixed(2)}%).
                </p>
              )}
              <div>
                <Button variant="dark" disabled={notAdded.length === 0} onClick={() => add(notAdded)}>
                  {notAdded.length === 0
                    ? "All added"
                    : notAdded.length === items.length
                      ? "Add all to the lab"
                      : `Add the other ${notAdded.length} to the lab`}
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
