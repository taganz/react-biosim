"use client";

import { ChangeEvent, useMemo, useState } from "react";
import { useAtom } from "jotai";
import classNames from "classnames";
import { FaCheck, FaExclamationTriangle, FaPlus } from "react-icons/fa";
import Button from "@/components/global/Button";
import { ToggleGroup } from "@/components/global/ToggleGroup";
import Toggle from "@/components/global/Toggle";
import Genome from "@/simulation/creature/brain/Genome";
import { simulationDataAtom } from "../../store";
import { speciesColor } from "./speciesColor";
import {
  draftWithMissingEnabled,
  importGenome,
  missingInScenario,
  readSpeciesFile,
  sameGeneMeaning,
  SpeciesFile,
} from "@/simulation/creature/importSpecies";
import { MissingDecoding } from "@/simulation/creature/brain/geneTranslation";
import { CONSTANTS_DEFAULT } from "@/simulation/constantsDefault";
import { editorContext, genusOfGenes } from "@/simulation/creature/brain/genomeEditing";
import { GENUS_LABELS } from "../population/genusLabels";

type SpeciesList = typeof CONSTANTS_DEFAULT["POPULATION_DEFAULT_SPECIES"];

type Imported = { fileName: string; file: SpeciesFile };

/** where the species of the file come from: its creatures or its species of generation 1 */
type Source = "creatures" | "defaultSpecies";

type Item = { name: string; genome: Genome; detail?: string; share?: number };

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

// "Enable 2 sensors and 1 action", "Raise Max neurons to 30", or both
function enableLabel(missing: MissingDecoding): string {
  const lists = [
    missing.sensors.length > 0 && plural(missing.sensors.length, "sensor"),
    missing.actions.length > 0 && plural(missing.actions.length, "action"),
  ].filter(Boolean);
  const enable = lists.length > 0 ? `Enable ${lists.join(" and ")}` : "";
  const raise = missing.maxNeurons !== null ? `raise Max neurons to ${missing.maxNeurons}` : "";
  if (enable && raise) return `${enable} and ${raise}`;
  return enable || raise.charAt(0).toUpperCase() + raise.slice(1);
}

function describeError(error: unknown): string {
  if (error instanceof SyntaxError) return "it is not a valid simulation file (invalid JSON).";
  if (error instanceof Error) return error.message;
  return String(error);
}

// Reads the species of a .sim file, without loading it, to add them to POPULATION_DEFAULT_SPECIES:
// those of its creatures, or its own species of generation 1 (what a setup of the brain editor has).
// Their genes are rewritten for the sensors, actions and Max neurons of the scenario (the draft)
export default function ImportSpecies() {
  const [simulationData, setSimulationData] = useAtom(simulationDataAtom);
  const [imported, setImported] = useState<Imported | null>(null);
  const [source, setSource] = useState<Source>("creatures");
  const [error, setError] = useState<string | null>(null);
  // the species of this file already added, as "source:place in the list"
  const [added, setAdded] = useState<Set<string>>(() => new Set());

  const scenario = simulationData.worldGenerationsData;
  // the genus of a species as it would be added: its genes rewritten for the scenario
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
      : defaultSpecies.map(({ name, genome, share }) => ({ name, genome, share }));

  const key = (index: number) => `${source}:${index}`;

  const add = (indexes: number[]) => {
    if (!imported) return;
    const entries = indexes.map((index) => ({
      name: items[index].name,
      genome: importGenome(items[index].genome, imported.file.decoding, scenario).genes,
      ...(items[index].share !== undefined ? { share: items[index].share } : {}),
    }));
    setSimulationData((prev) => ({
      ...prev,
      constants: {
        ...prev.constants,
        POPULATION_DEFAULT_SPECIES: [...((prev.constants?.POPULATION_DEFAULT_SPECIES as SpeciesList) ?? []), ...entries],
      },
    }));
    setAdded((prev) => {
      const next = new Set(prev);
      indexes.forEach((index) => next.add(key(index)));
      return next;
    });
  };

  const notAdded = items.map((_, index) => index).filter((index) => !added.has(key(index)));
  const translated = imported ? !sameGeneMeaning(imported.file.decoding, scenario) : false;
  // what the scenario lacks for the listed species to keep every gene and neuron
  const missing = imported && translated ? missingInScenario(items.map((item) => item.genome), imported.file.decoding, scenario) : null;
  const lacksSomething = !!missing && (missing.sensors.length > 0 || missing.actions.length > 0 || missing.maxNeurons !== null);

  const enableMissing = () => {
    if (!missing) return;
    setSimulationData((prev) => draftWithMissingEnabled(prev, missing));
  };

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
          {translated && items.length > 0 && !lacksSomething && (
            <p className="text-xs">
              The file has other sensors, actions or Max neurons than this scenario, so the genes are rewritten to
              keep their connections.
            </p>
          )}
          {lacksSomething && missing && (
            <div role="alert" className="flex flex-col items-start gap-2 rounded-md border-2 border-red p-3 text-sm">
              <p className="flex items-center gap-2 font-bold">
                <FaExclamationTriangle className="shrink-0 text-red" aria-hidden />
                These species need what this scenario lacks
              </p>
              <ul className="list-inside list-disc text-xs">
                {missing.sensors.length > 0 && <li>Sensors: {missing.sensors.join(", ")}</li>}
                {missing.actions.length > 0 && <li>Actions: {missing.actions.join(", ")}</li>}
                {missing.maxNeurons !== null && (
                  <li>
                    Max neurons {missing.maxNeurons} (here {scenario.maxNumberNeurons})
                  </li>
                )}
              </ul>
              <p className="text-xs">
                Added now, they lose the genes that use a missing sensor or action, and those with a missing neuron
                connect to another one. Enable them first: the species already in the list keep their brains.
              </p>
              <Button variant="primary" icon={<FaCheck className="inline-block" />} onClick={enableMissing}>
                {enableLabel(missing)}
              </Button>
            </div>
          )}
          {items.length > 0 && (
            <>
              <ol className="flex max-h-96 flex-col gap-2 overflow-y-auto">
                {items.map(({ name, genome, detail }, index) => {
                  const { genes, removed, folded } = importGenome(genome, imported.file.decoding, scenario);
                  const isAdded = added.has(key(index));
                  const genus = genusOfGenes(genes, context);
                  return (
                    <li key={key(index)} className="flex items-start gap-3 border border-grey-mid p-2">
                      {/* the colour of the genome as it would be added, as the list above shows it */}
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
                          {removed > 0 && ` · ${removed} deleted`}
                          {folded > 0 && ` · ${folded} to another neuron`}
                        </span>
                      </div>
                      <Button
                        variant="dark"
                        icon={isAdded ? <FaCheck className="inline-block" /> : <FaPlus className="inline-block" />}
                        aria-label={`Add ${name} to the species of generation 1`}
                        title={isAdded ? "Added (click to add it again)" : "Add to the species of generation 1"}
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
                      ? "Add all"
                      : `Add the other ${notAdded.length}`}
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
