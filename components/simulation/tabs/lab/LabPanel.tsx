"use client";

import { useContext, useEffect, useMemo, useRef, useState } from "react";
import classNames from "classnames";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { FaCheck, FaClone, FaExclamationTriangle, FaFlask, FaTrash, FaUsers } from "react-icons/fa";
import Button from "@/components/global/Button";
import NumberInput from "@/components/global/inputs/NumberInput";
import TextInput from "@/components/global/inputs/TextInput";
import GenomeEditor from "./GenomeEditor";
import useCopy from "./useCopy";
import {
  labSelectedIdAtom, labSpeciesAtom, labUndoAtom, newLabId, placeModeAtom, selectedSpeciesAtom, sendToLabAtom, simulationDataAtom,
  startPlaceModeAtom, worldControllerAtom,
} from "../../store";
import { tabsContext } from "@/components/global/tabs/Tabs";
import { speciesName } from "../population/speciesName";
import worldControllerSimDataHotChange from "@/simulation/world/worldControllerSimDataHotChange";
import PlaceButton from "./PlaceButton";
import { getChangedSections } from "../scenario/scenarioSectionChanges";
import Genome, { Gene } from "@/simulation/creature/brain/Genome";
import { decodingFromData, MissingDecoding, translateGenome } from "@/simulation/creature/brain/geneTranslation";
import { editorContext, genusOfGenes } from "@/simulation/creature/brain/genomeEditing";
import { sameGenes } from "@/simulation/creature/speciesId";
import { draftWithMissingEnabled } from "@/simulation/creature/importSpecies";
import {
  LabSpecies, fromLabSpecies, labDecoding, labLists, lacksSomething, missingForLab, withMaxNeurons,
} from "@/simulation/lab/labSpecies";
import { GENUS_LABELS } from "../population/genusLabels";
import { speciesColor } from "../scenario/speciesColor";
import { Generation1Entry, entryOf } from "@/simulation/lab/labGeneration1";
import { creaturesBySpecies, speciesShare } from "@/simulation/generations/population/DefaultSpeciesPopulation";
import ImportSpecies from "./ImportSpecies";
import { POPULATION_TAB_INDEX } from "./labTab";

// the position of the Population tab (app/page.tsx), for the button of the empty lab

const MAX_NEURONS_LIMIT = 128;

function missingText(missing: MissingDecoding, maxNeuronsNow: number): string[] {
  return [
    missing.sensors.length > 0 && `Sensors: ${missing.sensors.join(", ")}`,
    missing.actions.length > 0 && `Actions: ${missing.actions.join(", ")}`,
    missing.maxNeurons !== null && `Max neurons ${missing.maxNeurons} (now ${maxNeuronsNow})`,
  ].filter((line): line is string => !!line);
}

// The Lab tab: species to edit, kept in memory until the page is reloaded. They come from the top species of a loaded file,
// from a .sim file and from the Population tab. The species marked here are those of generation 1 in
// the Default Species strategy: the scenario keeps a copy of them (POPULATION_DEFAULT_SPECIES, linked by
// labId and kept up to date by syncGeneration1Atom).
export default function LabPanel() {
  const [species, setSpecies] = useAtom(labSpeciesAtom);
  const [selectedId, setSelectedId] = useAtom(labSelectedIdAtom);
  const [simulationData, setSimulationData] = useAtom(simulationDataAtom);
  const [undo, setUndo] = useAtom(labUndoAtom);
  const lastTag = useRef<Record<string, string | undefined>>({});
  // the species waiting for the user to confirm what sending or placing it enables: in the
  // scenario (the draft) or in the running simulation (and the draft)
  const [pending, setPending] = useState<{ id: string; target: "scenario" | "world" } | null>(null);
  const [checked, setChecked] = useState<Set<string>>(() => new Set());
  const worldController = useAtomValue(worldControllerAtom);
  const [placeMode, setPlaceMode] = useAtom(placeModeAtom);
  const startPlaceMode = useSetAtom(startPlaceModeAtom);
  const { copied, copy } = useCopy();

  const draft = simulationData.worldGenerationsData;
  const generation1: Generation1Entry[] = simulationData.constants?.POPULATION_DEFAULT_SPECIES ?? [];
  const usesGeneration1 = draft.populationStrategy.name === "DefaultSpeciesPopulation";
  // the creatures of generation 1 of each marked species, with the rounding of the strategy
  const counts = creaturesBySpecies(generation1, draft.initialPopulation);
  const shareSum = generation1.reduce((sum, item) => sum + speciesShare(item), 0);
  const draftDecoding = useMemo(() => decodingFromData(draft), [draft]);
  const draftContext = useMemo(
    () => editorContext(draft, simulationData.worldControllerData),
    [draft, simulationData.worldControllerData]
  );
  const colorMode = draft.phenotypeColorMode;

  const selected = species.find((entry) => entry.id === selectedId) ?? species[0];

  const update = (id: string, change: (entry: LabSpecies) => LabSpecies) =>
    setSpecies((prev) => prev.map((entry) => (entry.id === id ? change(entry) : entry)));

  const changeGenes = (entry: LabSpecies, genes: Gene[], tag?: string) => {
    if (sameGenes(entry.genes, genes)) return;
    const joinsLast = tag !== undefined && lastTag.current[entry.id] === tag;
    lastTag.current[entry.id] = tag;
    if (!joinsLast) setUndo((prev) => ({ ...prev, [entry.id]: [...(prev[entry.id] ?? []), entry.genes] }));
    update(entry.id, (current) => ({ ...current, genes }));
  };

  const undoChange = (entry: LabSpecies) => {
    const steps = undo[entry.id] ?? [];
    if (steps.length === 0) return;
    lastTag.current[entry.id] = undefined;
    update(entry.id, (current) => ({ ...current, genes: steps[steps.length - 1] }));
    setUndo((prev) => ({ ...prev, [entry.id]: steps.slice(0, -1) }));
  };

  const setMaxNeurons = (entry: LabSpecies, maxNeurons: number) => {
    update(entry.id, (current) => withMaxNeurons(current, maxNeurons));
    // the undo steps were written with the old Max neurons
    setUndo((prev) => ({ ...prev, [entry.id]: [] }));
    lastTag.current[entry.id] = undefined;
  };

  const duplicate = (entry: LabSpecies) => {
    const copyOf: LabSpecies = { ...entry, id: newLabId(), name: `${entry.name} (copy)`, originalGenes: entry.genes.slice() };
    setSpecies((prev) => {
      const index = prev.findIndex((item) => item.id === entry.id);
      return [...prev.slice(0, index + 1), copyOf, ...prev.slice(index + 1)];
    });
    setSelectedId(copyOf.id);
  };

  const removeIds = (ids: Set<string>) => {
    setGeneration1((list) => list.filter((item) => !item.labId || !ids.has(item.labId)));
    setSpecies((prev) => prev.filter((item) => !ids.has(item.id)));
    setChecked((prev) => new Set([...prev].filter((id) => !ids.has(id))));
    if (pending && ids.has(pending.id)) setPending(null);
    if (placeMode?.labId && ids.has(placeMode.labId)) setPlaceMode(null);
  };

  const remove = (entry: LabSpecies) => {
    const marked = !!entryOf(generation1, entry.id);
    const question = `Delete "${entry.name}" from the lab?${marked ? " It also leaves the species of generation 1." : ""} It cannot be undone.`;
    if (!window.confirm(question)) return;
    removeIds(new Set([entry.id]));
  };

  // the species ticked for deletion, kept only while they are in the lab
  const checkedEntries = species.filter((entry) => checked.has(entry.id));
  const allChecked = species.length > 0 && checkedEntries.length === species.length;

  const toggleChecked = (id: string) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const removeChecked = () => {
    if (checkedEntries.length === 0) return;
    const markedCount = checkedEntries.filter((entry) => entryOf(generation1, entry.id)).length;
    const leaves = markedCount === 0 ? ""
      : markedCount === 1 ? " One of them is marked and also leaves the species of generation 1."
      : ` ${markedCount} of them are marked and also leave the species of generation 1.`;
    if (!window.confirm(`Delete ${checkedEntries.length} selected species from the lab?${leaves} It cannot be undone.`)) return;
    removeIds(new Set(checkedEntries.map((entry) => entry.id)));
  };

  // marks a species for generation 1: the scenario gets a copy, with the sensors and actions of the draft
  const mark = (entry: LabSpecies, enable: MissingDecoding | null) => {
    setSimulationData((prev) => {
      const next = enable ? draftWithMissingEnabled(prev, enable) : prev;
      const list: Generation1Entry[] = next.constants?.POPULATION_DEFAULT_SPECIES ?? [];
      if (entryOf(list, entry.id)) return next;
      const genes = fromLabSpecies(entry, decodingFromData(next.worldGenerationsData)).genes;
      return {
        ...next,
        constants: { ...next.constants, POPULATION_DEFAULT_SPECIES: [...list, { name: entry.name, genome: genes, share: 1, labId: entry.id }] },
      };
    });
    setPending(null);
  };

  const setGeneration1 = (change: (list: Generation1Entry[]) => Generation1Entry[]) =>
    setSimulationData((prev) => ({
      ...prev,
      constants: { ...prev.constants, POPULATION_DEFAULT_SPECIES: change(prev.constants?.POPULATION_DEFAULT_SPECIES ?? []) },
    }));

  const unmark = (entry: LabSpecies) => setGeneration1((list) => list.filter((item) => item.labId !== entry.id));

  const setShare = (entry: LabSpecies, share: number) =>
    setGeneration1((list) => list.map((item) => (item.labId === entry.id ? { ...item, share } : item)));

  const toggleMark = (entry: LabSpecies) => {
    if (entryOf(generation1, entry.id)) return unmark(entry);
    if (lacksSomething(missingForLab([entry], draftDecoding))) setPending({ id: entry.id, target: "scenario" });
    else mark(entry, null);
  };

  // enables in the scenario what the marked species need to keep every gene
  const enableInScenario = (missing: MissingDecoding) => setSimulationData((prev) => draftWithMissingEnabled(prev, missing));

  const placeModeOf = (entry: LabSpecies) => ({
    label: entry.name, genes: entry.genes.slice(), decoding: labDecoding(entry.maxNeurons), labId: entry.id,
  });

  // place mode follows the edits of its species, so a click places the genes shown
  useEffect(() => {
    if (!placeMode?.labId) return;
    const entry = species.find((item) => item.id === placeMode.labId);
    if (!entry) return setPlaceMode(null);
    if (entry.name !== placeMode.label || entry.maxNeurons !== placeMode.decoding.maxNeurons || !sameGenes(entry.genes, placeMode.genes)) {
      setPlaceMode(placeModeOf(entry));
    }
  }, [species, placeMode, setPlaceMode]);

  // enables what is missing in the running simulation, as Update simulation does (the living creatures
  // keep their brains), and in the draft, so the Scenario tab still matches it
  const enableInWorld = (missing: MissingDecoding) => {
    if (!worldController) return;
    const next = draftWithMissingEnabled(worldController.simData, missing);
    const applied = { ...next, worldControllerData: { ...next.worldControllerData } };
    // a draft with nothing waiting becomes the applied data, as after Update simulation, so it still
    // matches the run (the hot change writes the generation and step into it); otherwise it keeps its changes
    const draftWasApplied = getChangedSections(simulationData, worldController.simData).size === 0;
    worldControllerSimDataHotChange(worldController, applied);
    setSimulationData((prev) => (draftWasApplied ? applied : draftWithMissingEnabled(prev, missing)));
  };

  const requestPlace = (entry: LabSpecies, enable: MissingDecoding | null = null) => {
    if (!worldController) return;
    if (enable) enableInWorld(enable);
    else if (lacksSomething(missingForLab([entry], worldController.generations.geneDecoding))) {
      setPending({ id: entry.id, target: "world" });
      return;
    }
    setPending(null);
    startPlaceMode(placeModeOf(entry));
  };

  // the genes as the scenario reads them: what is copied and what decides the colour
  const forDraft = (entry: LabSpecies) => fromLabSpecies(entry, draftDecoding).genes;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">
        Species to edit. They are lost when the page is reloaded: to keep them, tick Include the lab species in Files → Save. Send species here with the lab buttons of Scenario → Top species in
        the loaded file and Population → the selected species, or import them from a .sim file at the bottom. In the
        lab a species can use any sensor and action: when it is marked for generation 1 or placed on the world, what
        is missing is enabled after asking, and the species already there keep their brains. The pin button places
        creatures of a species on the world, one per click on a cell; Esc stops.
      </p>

      <div className="flex flex-col gap-1 rounded-md border border-grey-mid p-3 text-sm">
        <h4 className="font-bold">Generation 1</h4>
        <p className="text-xs">
          Tick &quot;Generation 1&quot; on a species to start the Default Species strategy with it. Each marked species
          gets a number of creatures in proportion to its Share (2 gets twice as many as 1, 0 gets none), copied
          without mutation. The scenario keeps a copy of the marked species, saved in .sim files, and edits made here
          go to it. Like any change in the Scenario tab, it applies with Restart.
        </p>
        <p className="text-xs tabular-nums">
          {generation1.length === 0
            ? "No species is marked."
            : `${generation1.length} marked species, ${draft.initialPopulation} creatures in generation 1.`}
        </p>
        {!usesGeneration1 && generation1.length > 0 && (
          <p className="bg-grey-mid p-2 text-xs">
            The scenario uses another population strategy, so the marked species are not used. Choose Default Species
            in Scenario → Generations to use them.
          </p>
        )}
        {usesGeneration1 && generation1.length === 0 && (
          <p className="bg-red p-2 text-xs">
            The scenario uses the Default Species strategy and no species is marked, so generation 1 gets random genomes.
          </p>
        )}
      </div>

      {species.length === 0 ? (
        <EmptyLab />
      ) : (
        <>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              aria-label="Select all species"
              checked={allChecked}
              ref={(input) => {
                if (input) input.indeterminate = checkedEntries.length > 0 && !allChecked;
              }}
              onChange={() => setChecked(allChecked ? new Set() : new Set(species.map((entry) => entry.id)))}
            />
            Select all
          </label>
          <span className="text-xs tabular-nums">{checkedEntries.length} selected</span>
          <Button
            variant="dark"
            icon={<FaTrash className="inline-block" />}
            disabled={checkedEntries.length === 0}
            onClick={removeChecked}
          >
            Delete selected
          </Button>
        </div>
        <ol className="flex flex-col gap-2" aria-label="Lab species">
          {species.map((entry) => {
            const genes = forDraft(entry);
            const genus = genusOfGenes(genes, draftContext);
            const isSelected = entry.id === selected?.id;
            const target = pending?.id === entry.id ? pending.target : null;
            const missing = target === "scenario" ? missingForLab([entry], draftDecoding)
              : target === "world" && worldController ? missingForLab([entry], worldController.generations.geneDecoding)
              : null;
            const generationIndex = generation1.findIndex((item) => item.labId === entry.id);
            const marked = generationIndex >= 0 ? generation1[generationIndex] : undefined;
            // a marked species that uses what the scenario does not enable loses those genes in generation 1
            const markedMissing = marked && !target ? missingForLab([entry], draftDecoding) : null;
            return (
              <li key={entry.id} className={classNames("flex flex-col gap-2 border p-2", isSelected ? "border-blue" : "border-grey-mid")}>
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    className="mt-1 shrink-0"
                    aria-label={`Select ${entry.name}`}
                    title="Select for Delete selected"
                    checked={checked.has(entry.id)}
                    onChange={() => toggleChecked(entry.id)}
                  />
                  <span
                    className="mt-1 h-4 w-4 shrink-0 rounded-sm"
                    style={{ backgroundColor: speciesColor(genes, genus, colorMode) }}
                    aria-hidden
                  />
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 flex-col gap-1 text-left"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedId(entry.id)}
                  >
                    <span className="break-all">{entry.name}</span>
                    <span className="text-xs tabular-nums">
                      {genus !== "unknown" && `${GENUS_LABELS[genus]} · `}
                      {entry.genes.length} {entry.genes.length === 1 ? "gene" : "genes"} · Max neurons {entry.maxNeurons}
                      {entry.source && ` · from ${entry.source}`}
                    </span>
                  </button>
                  <PlaceButton label={entry.name} onClick={() => requestPlace(entry)} />
                  <Button
                    variant="dark"
                    icon={<FaClone className="inline-block" />}
                    aria-label={`Duplicate ${entry.name}`}
                    title="Duplicate"
                    className="shrink-0"
                    onClick={() => duplicate(entry)}
                  />
                  <Button
                    variant="dark"
                    icon={<FaTrash className="inline-block" />}
                    aria-label={`Delete ${entry.name}`}
                    title="Delete from the lab"
                    className="shrink-0"
                    onClick={() => remove(entry)}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      aria-label={`${entry.name} in generation 1`}
                      checked={!!marked || target === "scenario"}
                      onChange={() => (target === "scenario" ? setPending(null) : toggleMark(entry))}
                    />
                    Generation 1
                  </label>
                  {marked && (
                    <>
                      <div className="w-20">
                        <NumberInput
                          label={<span className="sr-only">Share of {entry.name}</span>}
                          value={speciesShare(marked)}
                          onChange={(value) => setShare(entry, value)}
                          step={1}
                          min={0}
                        />
                      </div>
                      <span className="text-xs tabular-nums">
                        Share · {counts[generationIndex]} creatures
                        {shareSum > 0 && ` (${(100 * speciesShare(marked) / shareSum).toFixed(1)}%)`}
                      </span>
                    </>
                  )}
                </div>
                {markedMissing && lacksSomething(markedMissing) && (
                  <div role="alert" className="flex flex-col items-start gap-2 rounded-md border-2 border-red p-3 text-sm">
                    <p className="flex items-center gap-2 font-bold">
                      <FaExclamationTriangle className="shrink-0 text-red" aria-hidden />
                      Generation 1 gets it without some genes: the scenario lacks
                    </p>
                    <ul className="list-inside list-disc text-xs">
                      {missingText(markedMissing, draft.maxNumberNeurons).map((line) => <li key={line}>{line}</li>)}
                    </ul>
                    <Button variant="primary" icon={<FaCheck className="inline-block" />} onClick={() => enableInScenario(markedMissing)}>
                      Enable in the scenario
                    </Button>
                  </div>
                )}
                {missing && target && (
                  <div role="alert" className="flex flex-col items-start gap-2 rounded-md border-2 border-red p-3 text-sm">
                    <p className="flex items-center gap-2 font-bold">
                      <FaExclamationTriangle className="shrink-0 text-red" aria-hidden />
                      {target === "scenario" ? "Marking it enables in the scenario" : "Placing it enables in the running simulation"}
                    </p>
                    <ul className="list-inside list-disc text-xs">
                      {missingText(missing, target === "scenario" ? draft.maxNumberNeurons : worldController?.generations.maxNumberNeurons ?? 0)
                        .map((line) => <li key={line}>{line}</li>)}
                    </ul>
                    <p className="text-xs">
                      {target === "scenario"
                        ? "The marked species and the plant genes already in the scenario are rewritten, so they keep their brains. Like any change in the Scenario tab, it applies with Restart."
                        : "It is applied now, as Update simulation does: the living creatures are rewritten, so they keep their brains. The Scenario tab gets the same change; other changes waiting there are not applied."}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="primary"
                        icon={<FaCheck className="inline-block" />}
                        onClick={() => (target === "scenario" ? mark(entry, missing) : requestPlace(entry, missing))}
                      >
                        {target === "scenario" ? "Enable and mark" : "Enable and place"}
                      </Button>
                      <Button variant="grey" onClick={() => setPending(null)}>Cancel</Button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        </>
      )}

      {selected && (
        <div className="flex flex-col gap-4 border-t border-grey-mid pt-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-48 flex-1">
              <TextInput
                key={selected.id}
                label={<span className="text-sm">Name</span>}
                value={selected.name}
                onChange={(name) => update(selected.id, (current) => ({ ...current, name }))}
              />
            </div>
            <div className="w-32">
              <NumberInput
                key={selected.id}
                label={<span className="text-sm">Max neurons</span>}
                value={selected.maxNeurons}
                onChange={(value) => setMaxNeurons(selected, value)}
                step={1}
                min={1}
                max={MAX_NEURONS_LIMIT}
                integer
              />
            </div>
          </div>
          <GenomeEditor
            key={selected.id}
            title={selected.name}
            copyKey={selected.id}
            genes={selected.genes}
            context={editorContext(labLists(selected.maxNeurons), simulationData.worldControllerData)}
            controller={simulationData.worldControllerData}
            maxGenomeSize={draft.maxGenomeSize}
            revertTitle="Back to the genes it had when it came into the lab"
            pasteSource="the scenario (Scenario tab)"
            translatePasted={(genes) => translateGenome(genes, draftDecoding, labDecoding(selected.maxNeurons)).genes}
            edited={!sameGenes(selected.genes, selected.originalGenes)}
            canUndo={(undo[selected.id] ?? []).length > 0}
            onChange={(genes, tag) => changeGenes(selected, genes, tag)}
            onUndo={() => undoChange(selected)}
            onRevert={() => changeGenes(selected, selected.originalGenes)}
            copied={copied}
            onCopyHex={() => copy(new Genome(forDraft(selected)).toHexadecimalString(), `hex:${selected.id}`)}
            onCopyJson={() => copy(JSON.stringify({ name: selected.name, genome: forDraft(selected) }), `json:${selected.id}`)}
          />
          <p className="text-xs">
            Copy genome and Copy JSON give the genes for the sensors and actions the scenario enables now; genes of a
            sensor or action it does not enable are left out.
          </p>
        </div>
      )}

      <div className="border-t border-grey-mid pt-4">
        <ImportSpecies />
      </div>
    </div>
  );
}

// What to do with an empty lab, with buttons instead of directions to other tabs
function EmptyLab() {
  const worldController = useAtomValue(worldControllerAtom);
  const selectedSpecies = useAtomValue(selectedSpeciesAtom);
  const sendToLab = useSetAtom(sendToLabAtom);
  const { setCurrentIndex } = useContext(tabsContext);
  // a species selected in Population that is still in the running world
  const canAddSelected = worldController !== null && worldController !== undefined && selectedSpecies !== undefined;

  return (
    <div className="flex flex-col gap-2 bg-grey-mid p-3 text-sm">
      <p className="font-bold">The lab is empty.</p>
      <p>Bring a species here to edit it:</p>
      <div className="flex flex-wrap gap-2">
        {canAddSelected ? (
          <Button
            variant="dark"
            icon={<FaFlask className="inline-block" />}
            onClick={() =>
              sendToLab({
                genes: selectedSpecies.genome.genes,
                decoding: worldController.generations.geneDecoding,
                name: speciesName(selectedSpecies.id),
                source: `Population, generation ${worldController.currentGen}`,
              })
            }
          >
            Add {speciesName(selectedSpecies.id)}, selected in Population
          </Button>
        ) : (
          <Button variant="dark" icon={<FaUsers className="inline-block" />} onClick={() => setCurrentIndex(POPULATION_TAB_INDEX)}>
            Choose a species in Population
          </Button>
        )}
      </div>
      <p className="text-xs">Or import species from a .sim file below.</p>
    </div>
  );
}
