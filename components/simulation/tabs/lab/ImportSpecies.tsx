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
import { Translate, useT } from "@/components/i18n/useLang";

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

function describeError(error: unknown, t: Translate): string {
  if (error instanceof SyntaxError) {
    return t({ en: "it is not a valid simulation file (invalid JSON).", es: "no es un archivo de simulación válido (JSON no válido).", ca: "no és un fitxer de simulació vàlid (JSON no vàlid)." });
  }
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
  const t = useT();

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
      setError(t({ en: "Could not read \"{name}\": {error}", es: "No se pudo leer \"{name}\": {error}", ca: "No s'ha pogut llegir \"{name}\": {error}" }, { name: fileInput.name, error: describeError(err, t) }));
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
          detail: entry.source
            ? t({ en: "Max neurons {max} · from {source}", es: "Máx. neuronas {max} · de {source}", ca: "Màx. neurones {max} · de {source}" }, { max: entry.maxNeurons, source: entry.source })
            : t({ en: "Max neurons {max}", es: "Máx. neuronas {max}", ca: "Màx. neurones {max}" }, { max: entry.maxNeurons }),
          add: () => addLabSpecies({ species: entry, source: entry.source ? `${baseName} · ${entry.source}` : baseName }),
        }))
      : !summary
        ? []
        : source === "creatures"
          ? summary.top.map(({ genome, creatures, percentage }, index) =>
              fromSim(genome.genes, `${baseName} #${index + 1}`, t({ en: "{percentage}% · {creatures} creatures", es: "{percentage}% · {creatures} criaturas", ca: "{percentage}% · {creatures} criatures" }, { percentage: percentage.toFixed(2), creatures })))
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
      const version = imported.file.appVersion
        ? t({ en: ", exported with version {version} of the app", es: ", exportadas con la versión {version} de la aplicación", ca: ", exportades amb la versió {version} de l'aplicació" }, { version: imported.file.appVersion })
        : "";
      const saved = sim ? t({ en: " saved with the simulation", es: " guardadas con la simulación", ca: " desades amb la simulació" }) : version;
      return t({ en: "{file}: {count} lab species{saved}:", es: "{file}: {count} especies del laboratorio{saved}:", ca: "{file}: {count} espècies del laboratori{saved}:" }, { file, count: labSpecies.length, saved });
    }
    if (!summary) return "";
    if (!hasCreatures && !hasDefaultSpecies) {
      return t({ en: "{file} has no creatures, no species of generation 1 and no lab species: there are no species to import.", es: "{file} no tiene criaturas, ni especies de la generación 1, ni especies del laboratorio: no hay especies para importar.", ca: "{file} no té criatures, ni espècies de la generació 1, ni espècies del laboratori: no hi ha espècies per importar." }, { file });
    }
    if (source === "defaultSpecies") {
      return t({ en: "{file}: {count} species of generation 1 (POPULATION_DEFAULT_SPECIES of the file):", es: "{file}: {count} especies de la generación 1 (POPULATION_DEFAULT_SPECIES del archivo):", ca: "{file}: {count} espècies de la generació 1 (POPULATION_DEFAULT_SPECIES del fitxer):" }, { file, count: defaultSpecies.length });
    }
    const vars = { file, creatures: summary.totalCreatures, species: summary.totalSpecies, top: summary.top.length };
    return summary.rest.species > 0
      ? t({ en: "{file}: {creatures} creatures of {species} species. The {top} with most creatures:", es: "{file}: {creatures} criaturas de {species} especies. Las {top} con más criaturas:", ca: "{file}: {creatures} criatures de {species} espècies. Les {top} amb més criatures:" }, vars)
      : t({ en: "{file}: {creatures} creatures of {species} species:", es: "{file}: {creatures} criaturas de {species} especies:", ca: "{file}: {creatures} criatures de {species} espècies:" }, vars);
  };

  return (
    <div className="flex flex-col gap-2">
      <FileInput
        id="import-species-file"
        label={t({ en: "Import species from a .sim or .species.json file", es: "Importar especies desde un archivo .sim o .species.json", ca: "Importa espècies des d'un fitxer .sim o .species.json" })}
        buttonText={t({ en: "Choose a file", es: "Elegir un archivo", ca: "Tria un fitxer" })}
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
              aria-label={t({ en: "Species to import", es: "Especies para importar", ca: "Espècies per importar" })}
              className="self-start"
              value={source}
              onChange={(value: Source) => setSource(value)}
            >
              {hasCreatures && <Toggle value="creatures">{t({ en: "Creatures", es: "Criaturas", ca: "Criatures" })}</Toggle>}
              {hasDefaultSpecies && <Toggle value="defaultSpecies">{t({ en: "Species of generation 1", es: "Especies de la generación 1", ca: "Espècies de la generació 1" })}</Toggle>}
              {hasLab && <Toggle value="lab">{t({ en: "Lab species", es: "Especies del laboratorio", ca: "Espècies del laboratori" })}</Toggle>}
            </ToggleGroup>
          )}
          <p className="text-xs">{description()}</p>
          {isOlderVersion(imported.file.appVersion) && (
            <p role="alert" className="flex items-start gap-2 border-2 border-red p-2 text-xs">
              <FaExclamationTriangle className="mt-0.5 shrink-0 text-red" aria-hidden />
              <span>
                {imported.file.appVersion
                  ? t({ en: "The file was written with version {version} of the app, and this is version {current}.", es: "El archivo se escribió con la versión {version} de la aplicación, y esta es la versión {current}.", ca: "El fitxer es va escriure amb la versió {version} de l'aplicació, i aquesta és la versió {current}." }, { version: imported.file.appVersion, current: APP_VERSION })
                  : t({ en: "The file was written with a version before {first} of the app, and this is version {current}.", es: "El archivo se escribió con una versión anterior a la {first} de la aplicación, y esta es la versión {current}.", ca: "El fitxer es va escriure amb una versió anterior a la {first} de l'aplicació, i aquesta és la versió {current}." }, { first: FIRST_APP_VERSION, current: APP_VERSION })}
                {" "}
                {t({ en: "What some sensors, actions or the energy rules do may have changed since, so its species may behave differently here. See the", es: "Lo que hacen algunos sensores, acciones o las reglas de energía puede haber cambiado desde entonces, así que sus especies pueden comportarse de otra forma aquí. Mira el", ca: "El que fan alguns sensors, accions o les regles d'energia pot haver canviat des d'aleshores, així que les seves espècies es poden comportar d'una altra manera aquí. Mira el" })}{" "}
                <a href={CHANGELOG_URL} target="_blank" rel="noopener" className="underline">{t({ en: "changelog", es: "registro de cambios", ca: "registre de canvis" })}</a>.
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
                          {genus !== "unknown" && `${t(GENUS_LABELS[genus])} · `}
                          {detail && `${detail} · `}
                          {geneCount === 1
                            ? t({ en: "1 gene", es: "1 gen", ca: "1 gen" })
                            : t({ en: "{count} genes", es: "{count} genes", ca: "{count} gens" }, { count: geneCount })}
                        </span>
                      </div>
                      <Button
                        variant="dark"
                        icon={isAdded ? <FaCheck className="inline-block" /> : <FaFlask className="inline-block" />}
                        aria-label={t({ en: "Add {name} to the lab", es: "Añadir {name} al laboratorio", ca: "Afegeix {name} al laboratori" }, { name })}
                        title={isAdded
                          ? t({ en: "Added to the lab (click to add it again)", es: "Añadida al laboratorio (haz clic para añadirla otra vez)", ca: "Afegida al laboratori (fes clic per afegir-la una altra vegada)" })
                          : t({ en: "Add to the lab", es: "Añadir al laboratorio", ca: "Afegeix al laboratori" })}
                        className="shrink-0"
                        onClick={() => add([index])}
                      />
                    </li>
                  );
                })}
              </ol>
              {source === "creatures" && summary && summary.rest.species > 0 && (
                <p className="text-xs tabular-nums">
                  {t({ en: "Not shown: {species} species, {creatures} creatures ({percentage}%).", es: "No se muestran: {species} especies, {creatures} criaturas ({percentage}%).", ca: "No es mostren: {species} espècies, {creatures} criatures ({percentage}%)." }, { species: summary.rest.species, creatures: summary.rest.creatures, percentage: summary.rest.percentage.toFixed(2) })}
                </p>
              )}
              <div>
                <Button variant="dark" disabled={notAdded.length === 0} onClick={() => add(notAdded)}>
                  {notAdded.length === 0
                    ? t({ en: "All added", es: "Todas añadidas", ca: "Totes afegides" })
                    : notAdded.length === items.length
                      ? t({ en: "Add all to the lab", es: "Añadir todas al laboratorio", ca: "Afegeix-les totes al laboratori" })
                      : t({ en: "Add the other {count} to the lab", es: "Añadir las otras {count} al laboratorio", ca: "Afegeix les altres {count} al laboratori" }, { count: notAdded.length })}
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
