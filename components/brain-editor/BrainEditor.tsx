"use client";

import { ChangeEvent, ReactNode, useMemo, useRef, useState } from "react";
import classNames from "classnames";
import { saveAs } from "file-saver";
import { FaCheck, FaClipboard, FaClone, FaCode, FaTrash } from "react-icons/fa";
import Button from "@/components/global/Button";
import Genome, { Gene } from "@/simulation/creature/brain/Genome";
import { describeGenome, editorContext, EditorContext } from "@/simulation/creature/brain/genomeEditing";
import { sameGenes } from "@/simulation/creature/speciesId";
import { SavedSimulationData } from "@/simulation/serialization/data/SavedSimulationData";
import {
  DEFAULT_SPECIES_STRATEGY, GeneLists, GenomeEntry, applyGenomeEdits, changeGeneLists, editedFileName, listGenomes,
  parseSimFile, previewGeneLists, setupFileName, setupWithDefaultSpecies, stringifySimFile, translateGenes,
} from "@/simulation/serialization/genomeFile";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { decodeGene } from "@/simulation/creature/brain/buildNetwork";
import type { Genus } from "@/simulation/creature/genus";
import { GENUS_LABELS } from "@/components/simulation/tabs/population/genusLabels";
import GenomeEditor from "./GenomeEditor";
import GeneListsEditor from "./GeneListsEditor";
import useCopy from "./useCopy";

type Loaded = {
  name: string;
  /** the file with the applied sensors, actions and Max neurons; the genome edits are kept apart */
  data: SavedSimulationData;
  /** the sensors, actions and Max neurons of the file as it was opened */
  fileLists: GeneLists;
  entries: GenomeEntry[];
  /** species made in the editor by cloning a genome; they are not in data */
  clones: GenomeEntry[];
  context: EditorContext;
};

// the earlier genes of a genome, to undo
type UndoStep = Gene[];

const listsOf = (data: SavedSimulationData): GeneLists => ({
  enabledSensors: data.worldGenerationsData.enabledSensors,
  enabledActions: data.worldGenerationsData.enabledActions,
  maxNumberNeurons: data.worldGenerationsData.maxNumberNeurons,
});

const sameListOrder = (a: GeneLists, b: GeneLists) => a.maxNumberNeurons === b.maxNumberNeurons
  && a.enabledSensors.join() === b.enabledSensors.join() && a.enabledActions.join() === b.enabledActions.join();

const mapValues = <T, U>(record: Record<string, T>, map: (value: T) => U): Record<string, U> =>
  Object.fromEntries(Object.entries(record).map(([key, value]) => [key, map(value)]));

const SOURCE_TITLES: Record<GenomeEntry["source"], string> = {
  species: "Species in the world",
  startGenome: "Genomes that start the generation",
  defaultSpecies: "Species of generation 1 (POPULATION_DEFAULT_SPECIES)",
  plantGenes: "Plant genes",
  new: "New species (not in the file)",
};

// Opens a .sim file, shows the brain of each of its genomes, edits them and saves the file again.
// It does not depend on Next.js: the same component is the /brain-editor page of the app and the
// standalone public/brain-editor.html (see scripts/build-brain-editor.ts). backLink goes after the intro
export default function BrainEditor({ backLink }: { backLink?: ReactNode }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [current, setCurrent] = useState<Record<string, Gene[]>>({});
  const [undo, setUndo] = useState<Record<string, UndoStep[]>>({});
  // the tag of the last change of each genome: changes with the same tag (dragging a weight) are undone together
  const lastTag = useRef<Record<string, string | undefined>>({});
  // the state before each Apply of other sensors, actions or Max neurons, to undo it
  const [listsHistory, setListsHistory] = useState<{ loaded: Loaded; current: Record<string, Gene[]>; undo: Record<string, UndoStep[]> }[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  // the genomes ticked for Save as setup, by entry key
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [setupName, setSetupName] = useState("");
  const [setupMessage, setSetupMessage] = useState<string | null>(null);
  const { copied, copy } = useCopy();
  // the number of the next clone, for its key: never reused, so undo steps and ticks of a deleted clone are not inherited
  const nextClone = useRef(0);

  const genesOf = (entry: GenomeEntry) => current[entry.key] ?? entry.genes;
  // the genomes of the file and the new species
  const allEntries = loaded ? [...loaded.entries, ...loaded.clones] : [];
  const editedEntries = loaded?.entries.filter((entry) => !sameGenes(genesOf(entry), entry.genes)) ?? [];
  const listsChanged = loaded !== null && !sameListOrder(listsOf(loaded.data), loaded.fileLists);

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if ((editedEntries.length > 0 || listsChanged) && !window.confirm("The changes to the open file are not saved. Open the new file anyway?")) return;
    try {
      const data = parseSimFile(await file.text());
      const entries = listGenomes(data);
      setLoaded({ name: file.name, data, fileLists: listsOf(data), entries, clones: [], context: editorContext(data.worldGenerationsData, data.worldControllerData) });
      setCurrent({});
      setUndo({});
      setListsHistory([]);
      lastTag.current = {};
      setSelectedKey(entries[0]?.key ?? null);
      setFileName(editedFileName(file.name));
      setPicked(new Set());
      setSetupName(setupFileName(file.name));
      setError(null);
      setSaveMessage(null);
      setSetupMessage(null);
    } catch (err) {
      setError(`Could not open "${file.name}": ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const changeGenes = (key: string, genes: Gene[], tag?: string) => {
    const entry = [...loaded!.entries, ...loaded!.clones].find((e) => e.key === key)!;
    const previous = genesOf(entry);
    if (sameGenes(previous, genes)) return;
    const joinsLast = tag !== undefined && lastTag.current[key] === tag;
    lastTag.current[key] = tag;
    if (!joinsLast) setUndo((prev) => ({ ...prev, [key]: [...(prev[key] ?? []), previous] }));
    setCurrent((prev) => ({ ...prev, [key]: genes }));
    setSaveMessage(null);
  };

  const undoChange = (key: string) => {
    const steps = undo[key] ?? [];
    if (steps.length === 0) return;
    lastTag.current[key] = undefined;
    setCurrent((prev) => ({ ...prev, [key]: steps[steps.length - 1] }));
    setUndo((prev) => ({ ...prev, [key]: steps.slice(0, -1) }));
  };

  const revert = (entry: GenomeEntry) => changeGenes(entry.key, entry.genes);

  // other sensors, actions or Max neurons: every genome, edited or not, and the undo steps are rewritten
  const applyLists = (lists: GeneLists) => {
    if (!loaded) return;
    try {
      const from = listsOf(loaded.data);
      const change = changeGeneLists(loaded.data, lists);
      const to = listsOf(change.data);
      const translate = (genes: Gene[]) => translateGenes(genes, from, to);
      setListsHistory((prev) => [...prev, { loaded, current, undo }]);
      setLoaded({
        ...loaded,
        data: change.data,
        entries: listGenomes(change.data),
        clones: loaded.clones.map((clone) => ({ ...clone, genes: translate(clone.genes) })),
        context: editorContext(change.data.worldGenerationsData, change.data.worldControllerData),
      });
      setCurrent(mapValues(current, translate));
      setUndo(mapValues(undo, (steps) => steps.map(translate)));
      lastTag.current = {};
      setSaveMessage(null);
    } catch (err) {
      setError(`Could not change the sensors and actions: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const undoLists = () => {
    const last = listsHistory[listsHistory.length - 1];
    if (!last) return;
    setLoaded(last.loaded);
    setCurrent(last.current);
    setUndo(last.undo);
    lastTag.current = {};
    setListsHistory((prev) => prev.slice(0, -1));
  };

  // how many genomes use each enabled sensor and action, with their edits
  const usage = useMemo(() => {
    const counts = new Map<string, number>();
    if (!loaded) return counts;
    const { sensors, actions, counts: geneCounts } = loaded.context;
    for (const entry of [...loaded.entries, ...loaded.clones]) {
      const names = new Set<string>();
      for (const gene of current[entry.key] ?? entry.genes) {
        const c = decodeGene(gene, geneCounts);
        if (c.sourceType === NeuronType.SENSOR) names.add(sensors.enabledSensors[c.sourceId]);
        if (c.sinkType === NeuronType.ACTION) names.add(actions.enabledActions[c.sinkId]);
      }
      for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return counts;
  }, [loaded, current]);

  const save = () => {
    if (!loaded) return;
    try {
      const edits = new Map(editedEntries.map((entry) => [entry.key, genesOf(entry)]));
      const json = stringifySimFile(applyGenomeEdits(loaded.data, edits));
      const name = fileName.trim() === "" ? editedFileName(loaded.name) : fileName.trim().replace(/(\.sim)?$/i, ".sim");
      saveAs(new Blob([json], { type: "application/json;charset=utf-8" }), name);
      setSaveMessage(`Saved "${name}" with ${edits.size} edited genome${edits.size === 1 ? "" : "s"}.`);
    } catch (err) {
      setSaveMessage(`Could not save: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  // the name a genome gets in POPULATION_DEFAULT_SPECIES, as the Scenario tab names them
  const baseName = loaded?.name.replace(/\.(sim|json|txt)$/i, "") ?? "";
  const defaultSpeciesName = (entry: GenomeEntry) =>
    entry.source === "defaultSpecies" || entry.source === "new" ? entry.label : `${baseName} #${entry.index + 1}${entry.source === "species" ? "" : ` (${entry.label})`}`;
  const asJsonEntry = (entry: GenomeEntry) => JSON.stringify({ name: defaultSpeciesName(entry), genome: genesOf(entry) });

  // a new species with the genes the genome has now, ticked for Save as setup and selected
  const cloneEntry = (entry: GenomeEntry) => {
    if (!loaded) return;
    const index = nextClone.current++;
    const clone: GenomeEntry = {
      key: `new:${index}`, source: "new", index, label: `${defaultSpeciesName(entry)} copy`, creatures: 0, genes: genesOf(entry).slice(),
    };
    setLoaded({ ...loaded, clones: [...loaded.clones, clone] });
    setPicked((prev) => new Set(prev).add(clone.key));
    setSelectedKey(clone.key);
    setSetupMessage(null);
  };

  const renameClone = (key: string, label: string) => {
    if (!loaded) return;
    setLoaded({ ...loaded, clones: loaded.clones.map((clone) => (clone.key === key ? { ...clone, label } : clone)) });
    setSetupMessage(null);
  };

  const deleteClone = (key: string) => {
    if (!loaded) return;
    const clones = loaded.clones.filter((clone) => clone.key !== key);
    setLoaded({ ...loaded, clones });
    setPicked((prev) => { const next = new Set(prev); next.delete(key); return next; });
    if (selectedKey === key) setSelectedKey(loaded.entries[0]?.key ?? clones[0]?.key ?? null);
    setSetupMessage(null);
  };

  const pickedEntries = allEntries.filter((entry) => picked.has(entry.key));
  const togglePicked = (keys: string[], on: boolean) => {
    setPicked((prev) => {
      const next = new Set(prev);
      for (const key of keys) {
        if (on) next.add(key); else next.delete(key);
      }
      return next;
    });
    setSetupMessage(null);
  };

  const saveSetup = () => {
    if (!loaded) return;
    try {
      const species = pickedEntries.map((entry) => ({ name: defaultSpeciesName(entry), genome: genesOf(entry) }));
      const setup = setupWithDefaultSpecies(loaded.data, species);
      const name = setupName.trim() === "" ? setupFileName(loaded.name) : setupName.trim().replace(/(\.sim)?$/i, ".sim");
      saveAs(new Blob([stringifySimFile(setup)], { type: "application/json;charset=utf-8" }), name);
      const kept = setup.constants?.POPULATION_DEFAULT_SPECIES?.length ?? 0;
      const left = species.length - kept;
      setSetupMessage(species.length === 0
        ? `Saved "${name}" as a setup, with the strategy of the file.`
        : `Saved "${name}" as a setup with ${kept} species of generation 1${left > 0 ? ` (${left} identical genome${left === 1 ? "" : "s"} left out)` : ""}.`);
    } catch (err) {
      setSetupMessage(`Could not save: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const selected = allEntries.find((entry) => entry.key === selectedKey);

  // the genus of each genome, as its brain gives it
  const genera = useMemo(() => new Map(!loaded ? [] : [...loaded.entries, ...loaded.clones].map((entry) =>
    [entry.key, describeGenome(current[entry.key] ?? entry.genes, loaded.context).genus] as const)), [loaded, current]);

  return (
    <div className="section-container flex flex-col gap-6 py-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Brain editor</h1>
          <p className="text-sm">
            Open a .sim file to see the brains of its species, edit them and save the file with another name.
            {backLink && <> {backLink}</>}
          </p>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="brain-editor-file">Open .sim file</label>
          <input
            id="brain-editor-file"
            className={classNames(
              "text-sm file:mr-4 file:cursor-pointer file:rounded-md file:border-0 file:bg-grey-mid",
              "file:px-3 file:py-1 file:text-sm file:text-white hover:file:brightness-90"
            )}
            type="file"
            accept=".sim,.txt,.json"
            onChange={handleFile}
          />
        </div>
      </header>

      {error && <p role="alert" className="bg-red p-2">{error}</p>}

      {!loaded && !error && (
        <p className="max-w-2xl">
          The file is read in the browser and is not changed: the edited copy is downloaded as a new file, which
          you can load in the simulation (Scenario → Load .sim file).
        </p>
      )}

      {loaded && (
        <>
          <FileInfo loaded={loaded} />

          <GeneListsEditor
            lists={listsOf(loaded.data)}
            fileLists={loaded.fileLists}
            usage={usage}
            preview={(draft) => previewGeneLists(allEntries.map(genesOf), listsOf(loaded.data), draft)}
            onApply={applyLists}
            canUndo={listsHistory.length > 0}
            onUndo={undoLists}
          />

          <div className="grid gap-6 lg:grid-cols-[minmax(16rem,22rem)_1fr]">
            <GenomeList
              genesOf={genesOf}
              genera={genera}
              selectedKey={selectedKey}
              onSelect={setSelectedKey}
              copied={copied}
              onCopyHex={(entry) => copy(new Genome(genesOf(entry)).toHexadecimalString(), `hex:${entry.key}`)}
              onCopyJson={(entry) => copy(asJsonEntry(entry), `json:${entry.key}`)}
              onCopyAll={() => copy(`[${allEntries.map(asJsonEntry).join(",\n")}]`, "all")}
              entries={allEntries}
              onClone={cloneEntry}
              picked={picked}
              onPick={togglePicked}
            />

            <div className="min-w-0">
              {selected?.source === "new" && (
                <div className="mb-3 flex flex-wrap items-end gap-2 border border-grey-mid p-2">
                  <label className="flex min-w-64 flex-1 flex-col text-sm">
                    Name of the new species
                    <input className="bg-grey-mid p-1" value={selected.label} onChange={(e) => renameClone(selected.key, e.target.value)} />
                  </label>
                  <Button variant="grey" icon={<FaTrash className="inline-block" />} onClick={() => deleteClone(selected.key)}>
                    Delete
                  </Button>
                </div>
              )}
              {selected ? (
                <GenomeEditor
                  key={selected.key}
                  title={selected.label}
                  copyKey={selected.key}
                  creatures={selected.creatures}
                  speciesId={selected.speciesId}
                  genes={genesOf(selected)}
                  context={loaded.context}
                  controller={loaded.data.worldControllerData}
                  maxGenomeSize={loaded.data.worldGenerationsData.maxGenomeSize}
                  edited={!sameGenes(genesOf(selected), selected.genes)}
                  canUndo={(undo[selected.key] ?? []).length > 0}
                  onChange={(genes, tag) => changeGenes(selected.key, genes, tag)}
                  onUndo={() => undoChange(selected.key)}
                  onRevert={() => revert(selected)}
                  copied={copied}
                  onCopyHex={() => copy(new Genome(genesOf(selected)).toHexadecimalString(), `hex:${selected.key}`)}
                  onCopyJson={() => copy(asJsonEntry(selected), `json:${selected.key}`)}
                />
              ) : (
                <p>This file has no genomes: it is a setup, and its run starts with random genomes.</p>
              )}
            </div>
          </div>

          <section className="flex flex-col gap-2 border border-grey-mid p-3">
            <h2 className="text-lg font-bold">Save</h2>
            <p className="text-sm">
              {listsChanged && "The sensors, actions or Max neurons are changed, and every genome is rewritten for them. "}
              {editedEntries.length === 0
                ? listsChanged ? "No genome is edited." : "No genome is edited yet: the file would be saved as it is, in the current format."
                : `${editedEntries.length} edited genome${editedEntries.length === 1 ? "" : "s"}: ${editedEntries.map((e) => e.label).join(", ")}.`}{" "}
              An edited species is saved as a new species that comes from the one it was.
              {loaded.clones.length > 0 && <>
                {" "}The {loaded.clones.length} new species {loaded.clones.length === 1 ? "is" : "are"} not saved in this file:
                tick {loaded.clones.length === 1 ? "it" : "them"} for Save as setup, or copy {loaded.clones.length === 1 ? "it" : "them"} as JSON.
              </>}
            </p>
            <div className="flex flex-wrap items-end gap-2">
              <label className="flex min-w-64 flex-1 flex-col text-sm">
                File name
                <input className="bg-grey-mid p-1" value={fileName} onChange={(e) => setFileName(e.target.value)} />
              </label>
              <Button variant="primary" onClick={save}>Save .sim file</Button>
            </div>
            {saveMessage && <p role="status" className="text-sm">{saveMessage}</p>}
          </section>

          <SetupSection
            loaded={loaded}
            pickedEntries={pickedEntries}
            setupName={setupName}
            onSetupName={setSetupName}
            onSave={saveSetup}
            message={setupMessage}
          />
        </>
      )}
    </div>
  );
}

function FileInfo({ loaded }: { loaded: Loaded }) {
  const { data, context } = loaded;
  const generations = data.worldGenerationsData;
  const controller = data.worldControllerData;
  const totalCreatures = data.species?.reduce((sum, species) => sum + species.creatures.length, 0) ?? 0;
  return (
    <section className="flex flex-col gap-1 border border-grey-mid p-3 text-sm">
      <h2 className="text-lg font-bold">{loaded.name}</h2>
      <p>
        Simulation {controller.simCode ?? "?"} · generation {controller.currentGen ?? "?"} · {generations.simulationType} run ·{" "}
        {totalCreatures} creatures · format {data.version}
      </p>
      <p>
        {context.sensorLabels.length} enabled sensors, {context.actionLabels.length} enabled actions,{" "}
        Max neurons {context.counts.maxNeurons}, Max genome size {generations.maxGenomeSize}.{" "}
        Genes point to positions in these lists, so a brain can only use what the file enables.
      </p>
    </section>
  );
}

function GenomeList({ entries, genesOf, genera, selectedKey, onSelect, copied, onCopyHex, onCopyJson, onCopyAll, onClone, picked, onPick }: {
  entries: GenomeEntry[];
  genesOf: (entry: GenomeEntry) => Gene[];
  genera: Map<string, Genus>;
  selectedKey: string | null;
  onSelect: (key: string) => void;
  copied: string | null;
  onCopyHex: (entry: GenomeEntry) => void;
  onCopyJson: (entry: GenomeEntry) => void;
  onCopyAll: () => void;
  onClone: (entry: GenomeEntry) => void;
  picked: ReadonlySet<string>;
  onPick: (keys: string[], on: boolean) => void;
}) {
  const sources = Array.from(new Set(entries.map((entry) => entry.source)));

  return (
    <nav className="flex flex-col gap-3" aria-label="Genomes of the file">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Genomes</h2>
        {entries.length > 0 && (
          <Button
            variant="grey"
            className="text-sm"
            icon={copied === "all" ? <FaCheck className="inline-block" /> : <FaCode className="inline-block" />}
            title="Copy every genome as a JSON list for POPULATION_DEFAULT_SPECIES (Scenario → Constants)"
            onClick={onCopyAll}
          >
            Copy all as JSON
          </Button>
        )}
      </div>
      {sources.map((source) => {
        const group = entries.filter((entry) => entry.source === source);
        const allPicked = group.every((entry) => picked.has(entry.key));
        return (
          <div key={source} className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold">{SOURCE_TITLES[source]}</h3>
              <button
                type="button"
                className="shrink-0 text-xs underline"
                title="Tick or untick every genome of this group for Save as setup"
                onClick={() => onPick(group.map((entry) => entry.key), !allPicked)}
              >
                {allPicked ? "Untick all" : "Tick all"}
              </button>
            </div>
            <ol className="flex max-h-[60vh] flex-col gap-1 overflow-y-auto">
            {group.map((entry) => {
              const genes = genesOf(entry);
              const edited = !sameGenes(genes, entry.genes);
              const genus = genera.get(entry.key) ?? "unknown";
              return (
                <li
                  key={entry.key}
                  className={classNames(
                    "flex items-center gap-2 border p-1",
                    entry.key === selectedKey ? "border-white bg-grey-mid" : "border-grey-mid"
                  )}
                >
                  <input
                    type="checkbox"
                    className="shrink-0"
                    checked={picked.has(entry.key)}
                    aria-label={`Use ${entry.label} in the setup`}
                    title="Use it as a species of generation 1 in Save as setup"
                    onChange={(e) => onPick([entry.key], e.target.checked)}
                  />
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    aria-current={entry.key === selectedKey}
                    onClick={() => onSelect(entry.key)}
                  >
                    <span className="h-4 w-4 shrink-0 rounded-sm" style={{ backgroundColor: new Genome(genes).getColor() }} aria-hidden />
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate">
                        {entry.label}
                        {edited && <span className="ml-2 rounded bg-blue px-1 text-xs">edited</span>}
                      </span>
                      <span className="text-xs tabular-nums">
                        {entry.creatures > 0 && `${entry.creatures} creatures · `}
                        {genes.length} genes{genus !== "unknown" && ` · ${GENUS_LABELS[genus]}`}
                      </span>
                    </span>
                  </button>
                  <Button
                    variant="dark"
                    icon={copied === `hex:${entry.key}` ? <FaCheck className="inline-block" /> : <FaClipboard className="inline-block" />}
                    aria-label={`Copy the genome of ${entry.label}`}
                    title="Copy genome (hexadecimal)"
                    onClick={() => onCopyHex(entry)}
                  />
                  <Button
                    variant="dark"
                    icon={copied === `json:${entry.key}` ? <FaCheck className="inline-block" /> : <FaCode className="inline-block" />}
                    aria-label={`Copy ${entry.label} as JSON`}
                    title="Copy as JSON, to paste in the list of POPULATION_DEFAULT_SPECIES"
                    onClick={() => onCopyJson(entry)}
                  />
                  <Button
                    variant="dark"
                    icon={<FaClone className="inline-block" />}
                    aria-label={`Clone ${entry.label}`}
                    title="Clone: a new species with these genes, to edit and use in Save as setup"
                    onClick={() => onClone(entry)}
                  />
                </li>
              );
            })}
            </ol>
          </div>
        );
      })}
    </nav>
  );
}

function SetupSection({ loaded, pickedEntries, setupName, onSetupName, onSave, message }: {
  loaded: Loaded;
  pickedEntries: GenomeEntry[];
  setupName: string;
  onSetupName: (name: string) => void;
  onSave: () => void;
  message: string | null;
}) {
  const strategy = loaded.data.worldGenerationsData.populationStrategy;
  const count = pickedEntries.length;
  return (
    <section className="flex flex-col gap-2 border border-grey-mid p-3">
      <h2 className="text-lg font-bold">Save as setup</h2>
      <p className="text-sm">
        A setup has the settings and the map of the file, without its creatures, history or run state: loading it
        starts a new run from generation 1.{" "}
        {count === 0
          ? "Tick genomes in the list to start that run with them. With none ticked, the strategy of the file makes generation 1."
          : <>
              Generation 1 is made of the {count} ticked genome{count === 1 ? "" : "s"}, with their edits, in equal
              shares: they become <span className="font-mono">POPULATION_DEFAULT_SPECIES</span> and the strategy
              is <i>Default Species</i>.
              {strategy !== DEFAULT_SPECIES_STRATEGY && <> It replaces the strategy of the file, <span className="font-mono">{strategy}</span>.</>}
            </>}
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-64 flex-1 flex-col text-sm">
          File name
          <input className="bg-grey-mid p-1" value={setupName} onChange={(e) => onSetupName(e.target.value)} />
        </label>
        <Button variant="primary" onClick={onSave}>Save as setup</Button>
      </div>
      {message && <p role="status" className="text-sm">{message}</p>}
    </section>
  );
}
