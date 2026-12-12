"use client";

import { ChangeEvent, useMemo, useState } from "react";
import { useAtomValue, useSetAtom } from "jotai";
import { FaCheck, FaExclamationTriangle, FaFlask } from "react-icons/fa";
import Button from "@/components/global/Button";
import FileInput from "@/components/global/inputs/FileInput";
import { ToggleGroup } from "@/components/global/ToggleGroup";
import Toggle from "@/components/global/Toggle";
import { Gene } from "@/simulation/creature/brain/Genome";
import { addLabSpeciesAtom, sendToLabAtom, simulationDataAtom } from "../../store";
import { speciesColor } from "../scenario/speciesColor";
import { ImportFile, readImportFile } from "@/simulation/creature/importSpecies";
import { decodingFromData, translateGenome } from "@/simulation/creature/brain/geneTranslation";
import { fromLabSpecies } from "@/simulation/lab/labSpecies";
import { APP_VERSION, CHANGELOG_URL, FIRST_APP_VERSION, isOlderVersion } from "@/simulation/appVersion";
import { editorContext, genusOfGenes } from "@/simulation/creature/brain/genomeEditing";
import { GENUS_LABELS } from "../population/genusLabels";

type Imported = { fileName: string; file: ImportFile };

/**
 * where the species of the file come from: its creatures, its species of generation 1, or its lab
 * species (those of a species file, or of a .sim saved with the lab)
 */
type Source = "creatures" | "defaultSpecies" | "lab";

type Item = {
  name: string;
  /** the genes as the scenario reads them, for the colour and the genus */
  genes: Gene[];
  geneCount: number;
  detail?: string;
  /** adds it to the lab */
  add: () => void;
};

function describeError(error: unknown): string {
  if (error instanceof SyntaxError) return "it is not a valid simulation file (invalid JSON).";
  if (error instanceof Error) return error.message;
  return String(error);
}

// Reads the species of a .sim file, without loading it, to add them to the lab: those of its
// creatures, its own species of generation 1 (what a setup has) or the lab species saved with it.
// It also reads species files exported from the lab (.species.json). The lab keeps every sensor and
// action, so their genes keep their brains whatever the scenario enables.
export default function ImportSpecies() {
  const simulationData = useAtomValue(simulationDataAtom);
  const sendToLab = useSetAtom(sendToLabAtom);
  const addLabSpecies = useSetAtom(addLabSpeciesAtom);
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
      const file = readImportFile(await fileInput.text());
      setImported({ fileName: fileInput.name, file });
      // a setup has no creatures: show its species of generation 1, or else its lab species
      const sim = file.sim;
      setSource(
        !sim ? "lab"
          : sim.summary.top.length > 0 ? "creatures"
          : sim.defaultSpecies.length > 0 ? "defaultSpecies"
          : file.lab.length > 0 ? "lab"
          : "creatures"
      );
      setAdded(new Set());
      setError(null);
    } catch (err) {
      console.error(`Error reading ${fileInput.name}:`, err);
      setImported(null);
      setError(`Could not read "${fileInput.name}": ${describeError(err)}`);
    }
  };

  const baseName = imported?.fileName.replace(/(\.species)?\.(sim|txt|json)$/i, "") ?? "";
  const sim = imported?.file.sim ?? null;
  const summary = sim?.summary;
  const defaultSpecies = sim?.defaultSpecies ?? [];
  const labSpecies = imported?.file.lab ?? [];
  const hasCreatures = (summary?.top.length ?? 0) > 0;
  const hasDefaultSpecies = defaultSpecies.length > 0;
  const hasLab = labSpecies.length > 0;
  const sourceCount = [hasCreatures, hasDefaultSpecies, hasLab].filter(Boolean).length;
  const scenarioDecoding = useMemo(() => decodingFromData(scenario), [scenario]);

  const fromSim = (genes: readonly Gene[], name: string, detail?: string): Item => ({
    name,
    genes: sim ? translateGenome(genes, sim.decoding, scenarioDecoding).genes : [],
    geneCount: genes.length,
    detail,
    add: () => sim && sendToLab({ genes, decoding: sim.decoding, name, source: baseName }),
  });

  const items: Item[] = !imported
    ? []
    : source === "lab"
      ? labSpecies.map((entry) => ({
          name: entry.name,
          genes: fromLabSpecies(entry, scenarioDecoding).genes,
          geneCount: entry.genes.length,
          detail: `Max neurons ${entry.maxNeurons}${entry.source ? ` · from ${entry.source}` : ""}`,
          add: () => addLabSpecies({ species: entry, source: entry.source ? `${baseName} · ${entry.source}` : baseName }),
        }))
      : !summary
        ? []
        : source === "creatures"
          ? summary.top.map(({ genome, creatures, percentage }, index) =>
              fromSim(genome.genes, `${baseName} #${index + 1}`, `${percentage.toFixed(2)}% · ${creatures} creatures`))
          : defaultSpecies.map(({ name, genome }) => fromSim(genome.genes, name));

  const key = (index: number) => `${source}:${index}`;

  const add = (indexes: number[]) => {
    if (!imported) return;
    for (const index of indexes) items[index].add();
    setAdded((prev) => {
      const next = new Set(prev);
      indexes.forEach((index) => next.add(key(index)));
      return next;
    });
  };

  const notAdded = items.map((_, index) => index).filter((index) => !added.has(key(index)));

  const description = () => {
    if (!imported) return "";
    const file = `"${imported.fileName}"`;
    if (source === "lab") {
      const version = imported.file.appVersion ? `, exported with version ${imported.file.appVersion} of the app` : "";
      return `${file}: ${labSpecies.length} lab species${sim ? " saved with the simulation" : version}:`;
    }
    if (!summary) return "";
    if (!hasCreatures && !hasDefaultSpecies) {
      return `${file} has no creatures, no species of generation 1 and no lab species: there are no species to import.`;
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
      <FileInput
        id="import-species-file"
        label="Import species from a .sim or .species.json file"
        buttonText="Choose a file"
        labelClassName="text-sm"
        accept=".sim,.txt,.json"
        onChange={handleFile}
      />
      {error && <p className="bg-red p-2 text-sm">{error}</p>}
      {imported && (
        <div className="flex flex-col gap-2">
          {sourceCount > 1 && (
            <ToggleGroup
              role="group"
              aria-label="Species to import"
              className="self-start"
              value={source}
              onChange={(value: Source) => setSource(value)}
            >
              {hasCreatures && <Toggle value="creatures">Creatures</Toggle>}
              {hasDefaultSpecies && <Toggle value="defaultSpecies">Species of generation 1</Toggle>}
              {hasLab && <Toggle value="lab">Lab species</Toggle>}
            </ToggleGroup>
          )}
          <p className="text-xs">{description()}</p>
          {isOlderVersion(imported.file.appVersion) && (
            <p role="alert" className="flex items-start gap-2 border-2 border-red p-2 text-xs">
              <FaExclamationTriangle className="mt-0.5 shrink-0 text-red" aria-hidden />
              <span>
                The file was written with{" "}
                {imported.file.appVersion ? `version ${imported.file.appVersion}` : `a version before ${FIRST_APP_VERSION}`} of the
                app, and this is version {APP_VERSION}. What some sensors, actions or the energy rules do may have changed
                since, so its species may behave differently here. See the{" "}
                <a href={CHANGELOG_URL} target="_blank" rel="noopener" className="underline">changelog</a>.
              </span>
            </p>
          )}
          {items.length > 0 && (
            <>
              <ol className="flex max-h-96 flex-col gap-2 overflow-y-auto">
                {items.map(({ name, genes, geneCount, detail }, index) => {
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
                          {geneCount} {geneCount === 1 ? "gene" : "genes"}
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
              {source === "creatures" && summary && summary.rest.species > 0 && (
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
