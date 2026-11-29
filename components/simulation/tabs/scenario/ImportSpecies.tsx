"use client";

import { ChangeEvent, useState } from "react";
import { useAtom } from "jotai";
import classNames from "classnames";
import { FaCheck, FaPlus } from "react-icons/fa";
import Button from "@/components/global/Button";
import Genome from "@/simulation/creature/brain/Genome";
import { simulationDataAtom } from "../../store";
import { importGenome, readSpeciesFile, sameGeneMeaning, SpeciesFile } from "@/simulation/creature/importSpecies";
import { CONSTANTS_DEFAULT } from "@/simulation/constantsDefault";

type SpeciesList = typeof CONSTANTS_DEFAULT["POPULATION_DEFAULT_SPECIES"];

type Imported = { fileName: string; file: SpeciesFile };

function describeError(error: unknown): string {
  if (error instanceof SyntaxError) return "it is not a valid simulation file (invalid JSON).";
  if (error instanceof Error) return error.message;
  return String(error);
}

// Reads the species of a .sim file, without loading it, to add them to POPULATION_DEFAULT_SPECIES.
// Their genes are rewritten for the sensors, actions and Max neurons of the scenario (the draft)
export default function ImportSpecies() {
  const [simulationData, setSimulationData] = useAtom(simulationDataAtom);
  const [imported, setImported] = useState<Imported | null>(null);
  const [error, setError] = useState<string | null>(null);
  // the species of this file already added, by their place in the list
  const [added, setAdded] = useState<Set<number>>(() => new Set());

  const scenario = simulationData.worldGenerationsData;

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const fileInput = e.target.files?.[0];
    // reset the input so choosing the same file again reads it again
    e.target.value = "";
    if (!fileInput) return;
    try {
      const file = readSpeciesFile(await fileInput.text());
      setImported({ fileName: fileInput.name, file });
      setAdded(new Set());
      setError(null);
    } catch (err) {
      console.error(`Error reading ${fileInput.name}:`, err);
      setImported(null);
      setError(`Could not read "${fileInput.name}": ${describeError(err)}`);
    }
  };

  const baseName = imported?.fileName.replace(/\.(sim|txt|json)$/i, "") ?? "";
  const speciesName = (index: number) => `${baseName} #${index + 1}`;

  const add = (indexes: number[]) => {
    if (!imported) return;
    const entries = indexes.map((index) => ({
      name: speciesName(index),
      genome: importGenome(imported.file.summary.top[index].genome, imported.file.decoding, scenario).genes,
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
      indexes.forEach((index) => next.add(index));
      return next;
    });
  };

  const summary = imported?.file.summary;
  const notAdded = summary ? summary.top.map((_, index) => index).filter((index) => !added.has(index)) : [];
  const translated = imported ? !sameGeneMeaning(imported.file.decoding, scenario) : false;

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
          <p className="text-xs">
            {summary.totalCreatures > 0
              ? `"${imported.fileName}": ${summary.totalCreatures} creatures of ${summary.totalSpecies} species` +
                (summary.rest.species > 0 ? `. The ${summary.top.length} with most creatures:` : ":")
              : `"${imported.fileName}" has no creatures: it is a setup, so it has no species to import.`}
          </p>
          {translated && summary.top.length > 0 && (
            <p className="text-xs">
              The file has other sensors, actions or Max neurons than this scenario, so the genes are rewritten to
              keep their connections. Genes that use a sensor or action not enabled here are deleted.
            </p>
          )}
          {summary.top.length > 0 && (
            <>
              <ol className="flex max-h-96 flex-col gap-2 overflow-y-auto">
                {summary.top.map(({ genome, creatures, percentage }, index) => {
                  const { genes, removed, folded } = importGenome(genome, imported.file.decoding, scenario);
                  // the colour of the genome as it would be added, as the list above shows it
                  const isAdded = added.has(index);
                  return (
                    <li key={index} className="flex items-start gap-3 border border-grey-mid p-2">
                      <span
                        className="mt-1 h-4 w-4 shrink-0 rounded-sm"
                        style={{ backgroundColor: new Genome(genes).getColor() }}
                        aria-hidden
                      />
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="break-all">{speciesName(index)}</span>
                        <span className="text-xs tabular-nums">
                          {percentage.toFixed(2)}% · {creatures} creatures · {genome.genes.length} genes
                          {removed > 0 && ` · ${removed} deleted`}
                          {folded > 0 && ` · ${folded} to another neuron`}
                        </span>
                      </div>
                      <Button
                        variant="dark"
                        icon={isAdded ? <FaCheck className="inline-block" /> : <FaPlus className="inline-block" />}
                        aria-label={`Add ${speciesName(index)} to the species of generation 1`}
                        title={isAdded ? "Added (click to add it again)" : "Add to the species of generation 1"}
                        className="shrink-0"
                        onClick={() => add([index])}
                      />
                    </li>
                  );
                })}
              </ol>
              {summary.rest.species > 0 && (
                <p className="text-xs tabular-nums">
                  Not shown: {summary.rest.species} species, {summary.rest.creatures} creatures (
                  {summary.rest.percentage.toFixed(2)}%).
                </p>
              )}
              <div>
                <Button variant="dark" disabled={notAdded.length === 0} onClick={() => add(notAdded)}>
                  {notAdded.length === 0
                    ? "All added"
                    : notAdded.length === summary.top.length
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
