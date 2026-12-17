"use client";

import { useContext, useEffect, useMemo, useRef, useState } from "react";
import classNames from "classnames";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { FaCheck, FaClone, FaExclamationTriangle, FaFileExport, FaFlask, FaSeedling, FaTrash, FaUsers } from "react-icons/fa";
import { saveAs } from "file-saver";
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
  LabSpecies, basicPlant, fromLabSpecies, labDecoding, labLists, lacksSomething, missingForLab, saveSpeciesFile, speciesFileName,
  toggleLock, withGenes, withMaxNeurons,
} from "@/simulation/lab/labSpecies";
import { sameLocks } from "@/simulation/creature/brain/geneLocks";
import { GENUS_LABELS } from "../population/genusLabels";
import { speciesColor } from "../scenario/speciesColor";
import { Generation1Entry, entryOf } from "@/simulation/lab/labGeneration1";
import { creaturesBySpecies, fixedCreaturesBySpecies, isFixed, isGeneration1, speciesFixed, speciesMutates, speciesShare } from "@/simulation/generations/population/DefaultSpeciesPopulation";
import ImportSpecies from "./ImportSpecies";
import { speciesZone } from "@/simulation/generations/population/spawnZones";
import { ZoneInfo, crowdedZones, mapZones, zoneMissing } from "@/simulation/lab/labZones";
import { POPULATION_TAB_INDEX } from "./labTab";

// The spawn zone of a marked species: any zone, or one of the numbered spawn areas of the draft's map
function ZoneRow({ entry, marked, zones, onChange }: {
  entry: LabSpecies; marked: Generation1Entry; zones: ZoneInfo[]; onChange: (zone: number | null) => void;
}) {
  const zone = speciesZone(marked);
  const missing = zoneMissing(marked, zones);
  return (
    <div className="flex flex-col gap-1 text-sm">
      <label className="flex flex-wrap items-center gap-2" title="Where its creatures of generation 1 and its fixed copies are born">
        Spawn zone
        <select
          aria-label={`Spawn zone of ${entry.name}`}
          className="min-w-0 bg-grey-mid p-1"
          value={zone === null ? "" : String(zone)}
          disabled={zones.length === 0 && zone === null}
          onChange={(event) => onChange(event.target.value === "" ? null : Number(event.target.value))}
        >
          <option value="">Any zone</option>
          {zones.map((item) => (
            <option key={item.number} value={item.number}>Zone {item.number} · {item.cells} cells</option>
          ))}
          {missing && <option value={zone!}>Zone {zone} (not on the map)</option>}
        </select>
        {zones.length === 0 && zone === null && (
          <span className="text-xs">The map has no spawn areas: creatures are born at random cells.</span>
        )}
      </label>
      {missing && (
        <p className="bg-red p-2 text-xs">
          The map has no spawn zone {zone}: {entry.name} is born in any zone. Choose another zone, or add a spawn area
          with number {zone} in Scenario → Map.
        </p>
      )}
    </div>
  );
}

// the position of the Population tab (app/page.tsx), for the button of the empty lab

const MAX_NEURONS_LIMIT = 128;

// the marks of a species of the scenario, and the percentage a fixed one starts with
type Mark = "generation1" | "fixed";
const DEFAULT_FIXED = 10;

function missingText(missing: MissingDecoding, maxNeuronsNow: number): string[] {
  return [
    missing.sensors.length > 0 && `Sensors: ${missing.sensors.join(", ")}`,
    missing.actions.length > 0 && `Actions: ${missing.actions.join(", ")}`,
    missing.maxNeurons !== null && `Max neurons ${missing.maxNeurons} (now ${maxNeuronsNow})`,
  ].filter((line): line is string => !!line);
}

// The Lab tab: species to edit, kept in memory until the page is reloaded. They come from the top species of a loaded file,
// from a .sim file and from the Population tab. The species marked here are those of generation 1 in
// the Lab Species strategy: the scenario keeps a copy of them (POPULATION_DEFAULT_SPECIES, linked by
// labId and kept up to date by syncGeneration1Atom).
export default function LabPanel() {
  const [species, setSpecies] = useAtom(labSpeciesAtom);
  const [selectedId, setSelectedId] = useAtom(labSelectedIdAtom);
  const [simulationData, setSimulationData] = useAtom(simulationDataAtom);
  const [undo, setUndo] = useAtom(labUndoAtom);
  const lastTag = useRef<Record<string, string | undefined>>({});
  // the species waiting for the user to confirm what sending or placing it enables: in the
  // scenario (the draft) or in the running simulation (and the draft)
  // and, in the scenario, which mark it gets
  const [pending, setPending] = useState<{ id: string; target: "scenario" | "world"; mark?: Mark } | null>(null);
  const [checked, setChecked] = useState<Set<string>>(() => new Set());
  const worldController = useAtomValue(worldControllerAtom);
  const [placeMode, setPlaceMode] = useAtom(placeModeAtom);
  const startPlaceMode = useSetAtom(startPlaceModeAtom);
  const { copied, copy } = useCopy();

  const draft = simulationData.worldGenerationsData;
  const generation1: Generation1Entry[] = simulationData.constants?.POPULATION_DEFAULT_SPECIES ?? [];
  const usesGeneration1 = draft.populationStrategy.name === "DefaultSpeciesPopulation";
  // the creatures of generation 1 of each marked species, with the rounding of the strategy
  // the fixed copies of each species in every generation, and the creatures of generation 1 of each
  // species marked for it, among the rest, with the rounding of the strategy
  const fixedCounts = fixedCreaturesBySpecies(generation1, draft.initialPopulation);
  const fixedTotal = fixedCounts.reduce((sum, count) => sum + count, 0);
  const fixedSum = generation1.reduce((sum, item) => sum + speciesFixed(item), 0);
  const counts = creaturesBySpecies(generation1, draft.initialPopulation - fixedTotal);
  const shareSum = generation1.filter(isGeneration1).reduce((sum, item) => sum + speciesShare(item), 0);
  const generation1Count = generation1.filter(isGeneration1).length;
  const fixedCount = generation1.filter(isFixed).length;
  // a continuous run only creates generation 1, so a fixed percentage gives copies only in it: the lab
  // hides it there, and keeps the value for when the run is generational again
  const isContinuous = draft.simulationType === "continuous";
  // the spawn zones of the draft's map, and those that get more creatures than cells from the species set to
  // them (generation 1 has the most: its share and its fixed copies)
  const worldSize = simulationData.worldControllerData.size;
  const zones = useMemo(() => mapZones(simulationData.worldObjects, worldSize), [simulationData.worldObjects, worldSize]);
  const crowded = crowdedZones(
    generation1, generation1.map((_, index) => (usesGeneration1 ? counts[index] : 0) + fixedCounts[index]), zones
  );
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
    // a lock goes with the last gene of its sensor or action
    update(entry.id, (current) => withGenes(current, genes));
  };

  // Revert also takes back the locks the species had when it came into the lab
  const revert = (entry: LabSpecies) => {
    changeGenes(entry, entry.originalGenes);
    update(entry.id, (current) => withGenes(current, current.genes, entry.originalLocks));
  };

  const undoChange = (entry: LabSpecies) => {
    const steps = undo[entry.id] ?? [];
    if (steps.length === 0) return;
    lastTag.current[entry.id] = undefined;
    update(entry.id, (current) => withGenes(current, steps[steps.length - 1]));
    setUndo((prev) => ({ ...prev, [entry.id]: steps.slice(0, -1) }));
  };

  const setMaxNeurons = (entry: LabSpecies, maxNeurons: number) => {
    update(entry.id, (current) => withMaxNeurons(current, maxNeurons));
    // the undo steps were written with the old Max neurons
    setUndo((prev) => ({ ...prev, [entry.id]: [] }));
    lastTag.current[entry.id] = undefined;
  };

  const duplicate = (entry: LabSpecies) => {
    const { originalLocks: _originalLocks, ...rest } = entry;
    const copyOf: LabSpecies = {
      ...rest, id: newLabId(), name: `${entry.name} (copy)`, originalGenes: entry.genes.slice(),
      ...(entry.locks ? { originalLocks: entry.locks } : {}),
    };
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
    const question = `Delete "${entry.name}" from the lab?${marked ? " It also leaves the species of the scenario." : ""} It cannot be undone.`;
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
      : markedCount === 1 ? " One of them is marked and also leaves the species of the scenario."
      : ` ${markedCount} of them are marked and also leave the species of the scenario.`;
    if (!window.confirm(`Delete ${checkedEntries.length} selected species from the lab?${leaves} It cannot be undone.`)) return;
    removeIds(new Set(checkedEntries.map((entry) => entry.id)));
  };

  // downloads the selected species as a species file, to import them in another scenario
  const exportChecked = () => {
    if (checkedEntries.length === 0) return;
    const blob = new Blob([JSON.stringify(saveSpeciesFile(checkedEntries))], { type: "application/json;charset=utf-8" });
    saveAs(blob, speciesFileName(checkedEntries));
  };

  // gives a species a mark: the scenario gets a copy of it, with the sensors and actions of the draft,
  // if it has none yet
  const mark = (entry: LabSpecies, enable: MissingDecoding | null, kind: Mark) => {
    setSimulationData((prev) => {
      const next = enable ? draftWithMissingEnabled(prev, enable) : prev;
      const list: Generation1Entry[] = next.constants?.POPULATION_DEFAULT_SPECIES ?? [];
      const withMark = (item: Generation1Entry): Generation1Entry =>
        kind === "generation1" ? { ...item, generation1: true, share: item.share ?? 1 } : { ...item, fixed: item.fixed ?? DEFAULT_FIXED };
      const current = entryOf(list, entry.id);
      const species = current
        ? list.map((item) => (item === current ? withMark(item) : item))
        : [...list, withMark({
          name: entry.name, genome: fromLabSpecies(entry, decodingFromData(next.worldGenerationsData)).genes,
          generation1: false, labId: entry.id,
        })];
      return { ...next, constants: { ...next.constants, POPULATION_DEFAULT_SPECIES: species } };
    });
    setPending(null);
  };

  const setGeneration1 = (change: (list: Generation1Entry[]) => Generation1Entry[]) =>
    setSimulationData((prev) => ({
      ...prev,
      constants: { ...prev.constants, POPULATION_DEFAULT_SPECIES: change(prev.constants?.POPULATION_DEFAULT_SPECIES ?? []) },
    }));

  // takes a mark away; a species with no mark leaves the scenario
  const unmark = (entry: LabSpecies, kind: Mark) => setGeneration1((list) => list.flatMap((item) => {
    if (item.labId !== entry.id) return [item];
    if (kind === "generation1" ? !isFixed(item) : !isGeneration1(item)) return [];
    if (kind === "generation1") return [{ ...item, generation1: false }];
    const { fixed: _fixed, ...rest } = item;
    return [rest];
  }));

  const setShare = (entry: LabSpecies, share: number) =>
    setGeneration1((list) => list.map((item) => (item.labId === entry.id ? { ...item, share } : item)));

  const setFixed = (entry: LabSpecies, fixed: number) =>
    setGeneration1((list) => list.map((item) => (item.labId === entry.id ? { ...item, fixed } : item)));

  // a species that mutates has no mark: only the one that does not keeps mutates: false
  const setMutates = (entry: LabSpecies, mutates: boolean) =>
    setGeneration1((list) => list.map((item) => {
      if (item.labId !== entry.id) return item;
      const { mutates: _mutates, ...rest } = item;
      return mutates ? rest : { ...rest, mutates: false };
    }));

  // null: any zone
  const setZone = (entry: LabSpecies, zone: number | null) =>
    setGeneration1((list) => list.map((item) => {
      if (item.labId !== entry.id) return item;
      const { zone: _zone, ...rest } = item;
      return zone === null ? rest : { ...rest, zone };
    }));

  const addBasicPlant = () => {
    const plant = basicPlant({ id: newLabId(), name: "Basic plant", source: "a new basic plant" });
    setSpecies((prev) => [...prev, plant]);
    setSelectedId(plant.id);
  };

  const toggleMark = (entry: LabSpecies, kind: Mark) => {
    const current = entryOf(generation1, entry.id);
    if (current && (kind === "generation1" ? isGeneration1(current) : isFixed(current))) return unmark(entry, kind);
    // a species already in the scenario has its own warning for what the scenario lacks
    if (!current && lacksSomething(missingForLab([entry], draftDecoding))) setPending({ id: entry.id, target: "scenario", mark: kind });
    else mark(entry, null, kind);
  };

  // enables in the scenario what the marked species need to keep every gene
  const enableInScenario = (missing: MissingDecoding) => setSimulationData((prev) => draftWithMissingEnabled(prev, missing));

  const placeModeOf = (entry: LabSpecies) => ({
    label: entry.name, genes: entry.genes.slice(), decoding: labDecoding(entry.maxNeurons), labId: entry.id, locks: entry.locks ?? null,
  });

  // place mode follows the edits of its species, so a click places the genes shown
  useEffect(() => {
    if (!placeMode?.labId) return;
    const entry = species.find((item) => item.id === placeMode.labId);
    if (!entry) return setPlaceMode(null);
    if (entry.name !== placeMode.label || entry.maxNeurons !== placeMode.decoding.maxNeurons || !sameGenes(entry.genes, placeMode.genes)
      || !sameLocks(entry.locks, placeMode.locks)) {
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
        Species to edit. They are lost when the page is reloaded: to keep them, save a .sim file in Files → Save with Include the lab species ticked (the default). Send species here with the lab buttons of Scenario → Top species in
        the loaded file and Population → the selected species, or import them from a .sim or .species.json file at the bottom; Export selected saves species to a .species.json file. In the
        lab a species can use any sensor and action: when it is marked for generation 1 or placed on the world, what
        is missing is enabled after asking, and the species already there keep their brains. The pin button places
        creatures of a species on the world, one per click on a cell; Esc stops.
      </p>

      <div className="flex flex-col gap-1 rounded-md border border-grey-mid p-3 text-sm">
        <h4 className="font-bold">Species of the scenario</h4>
        <p className="text-xs">
          Two marks, each on its own. <b>Generation 1 · Lab Species</b>: the Lab Species strategy starts
          generation 1 with it, with a number of creatures in proportion to its Share (2 gets twice as many as 1, 0
          gets none). <b>Mutates</b> (ticked by default): its descendants mutate as usual; unticked, its children are
          exact copies of their parent in every generation, and so are theirs. <b>Fixed species · all generations</b>: with any population strategy, every generation, the
          first one included, has that percentage of the population as copies of it, whatever the selection method
          keeps; the strategy makes the rest. Both are copied without mutation. <b>Spawn zone</b>: where they are born,
          among the numbered spawn areas of the map (Scenario → Map); Any zone shares all of them, by size. The scenario keeps a copy of the
          marked species, saved in .sim files, and edits made here go to it. Like any change in the Scenario tab, it
          applies with Restart.
          {isContinuous && " The scenario is a continuous run, which only creates generation 1: the fixed mark is hidden, since it would only add copies to generation 1."}
        </p>
        <p className="text-xs tabular-nums">
          {generation1.length === 0
            ? "No species is marked."
            : isContinuous ? `${generation1Count} species in generation 1 of Lab Species.`
            : `${generation1Count} species in generation 1 of Lab Species, ${fixedCount} fixed.`}
          {fixedTotal > 0 && !isContinuous && ` Every generation has ${fixedTotal} fixed copies and ${draft.initialPopulation - fixedTotal} creatures of the strategy.`}
        </p>
        {isContinuous && fixedCount > 0 && (
          <p className="bg-grey-mid p-2 text-xs">
            {fixedCount === 1 ? "1 species keeps" : `${fixedCount} species keep`} a fixed percentage, hidden in a continuous
            run: generation 1 still gets {fixedTotal} fixed {fixedTotal === 1 ? "copy" : "copies"}. Switch Scenario →
            Generations → Simulation type to Generational to see or change {fixedCount === 1 ? "it" : "them"}.
          </p>
        )}
        {crowded.map((zone) => (
          <p key={zone.number} className="bg-red p-2 text-xs">
            Spawn zone {zone.number} has {zone.cells} cells and the species set to it put {zone.creatures} creatures
            there: they are placed around it, outside the zone.
          </p>
        ))}
        {fixedSum > 100 && (
          <p className="bg-red p-2 text-xs">
            The fixed percentages add up to {fixedSum}%, more than 100%: every generation is only fixed copies, shared in
            proportion to them, and nothing evolves.
          </p>
        )}
        {!usesGeneration1 && generation1Count > 0 && (
          <p className="bg-grey-mid p-2 text-xs">
            The scenario uses another population strategy, so the species marked for generation 1 are not used (the
            fixed ones are). Choose Lab Species in Scenario → Generations to use them.
          </p>
        )}
        {usesGeneration1 && generation1Count === 0 && (
          <p className="bg-red p-2 text-xs">
            The scenario uses the Lab Species strategy and no species is marked for generation 1, so generation 1
            gets random genomes{fixedTotal > 0 ? " besides the fixed copies" : ""}.
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          variant="dark"
          icon={<FaSeedling className="inline-block" />}
          title="N0 → Photosynthesis, N0 → Reproduction, stamina 0.2"
          onClick={addBasicPlant}
        >
          New basic plant
        </Button>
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
          <Button
            variant="dark"
            icon={<FaFileExport className="inline-block" />}
            disabled={checkedEntries.length === 0}
            title="Download the selected species as a .species.json file, to import them in another scenario"
            onClick={exportChecked}
          >
            Export selected
          </Button>
        </div>
        <ol className="flex flex-col gap-2" aria-label="Lab species">
          {species.map((entry) => {
            const genes = forDraft(entry);
            const genus = genusOfGenes(genes, draftContext);
            const isSelected = entry.id === selected?.id;
            const target = pending?.id === entry.id ? pending.target : null;
            const pendingMark = target === "scenario" ? pending?.mark : undefined;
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
                    title="Select for Delete selected and Export selected"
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
                  <label className="flex items-center gap-2" title="The Lab Species strategy starts generation 1 with it">
                    <input
                      type="checkbox"
                      aria-label={`${entry.name} in generation 1 of Lab Species`}
                      checked={(!!marked && isGeneration1(marked)) || pendingMark === "generation1"}
                      onChange={() => (pendingMark === "generation1" ? setPending(null) : toggleMark(entry, "generation1"))}
                    />
                    Generation 1 · Lab Species
                  </label>
                  {marked && isGeneration1(marked) && (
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
                      <label className="flex items-center gap-2" title="Unticked, its descendants never mutate: every child is an exact copy of its parent">
                        <input
                          type="checkbox"
                          aria-label={`${entry.name} mutates`}
                          checked={speciesMutates(marked)}
                          onChange={(event) => setMutates(entry, event.target.checked)}
                        />
                        Mutates
                      </label>
                    </>
                  )}
                </div>
                {!isContinuous && (
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <label className="flex items-center gap-2" title="Every generation, the first one included, has this part of the population as copies of it, with any population strategy">
                    <input
                      type="checkbox"
                      aria-label={`${entry.name} fixed in all generations`}
                      checked={(!!marked && isFixed(marked)) || pendingMark === "fixed"}
                      onChange={() => (pendingMark === "fixed" ? setPending(null) : toggleMark(entry, "fixed"))}
                    />
                    Fixed species · all generations
                  </label>
                  {marked && isFixed(marked) && (
                    <>
                      <div className="w-20">
                        <NumberInput
                          label={<span className="sr-only">Fixed percentage of {entry.name}</span>}
                          value={speciesFixed(marked)}
                          onChange={(value) => setFixed(entry, value)}
                          step={1}
                          min={0}
                          max={100}
                        />
                      </div>
                      <span className="text-xs tabular-nums">% · {fixedCounts[generationIndex]} creatures in every generation</span>
                    </>
                  )}
                </div>
                )}
                {marked && (isGeneration1(marked) || (isFixed(marked) && !isContinuous)) && (
                  <ZoneRow entry={entry} marked={marked} zones={zones} onChange={(zone) => setZone(entry, zone)} />
                )}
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
                        onClick={() => (target === "scenario" ? mark(entry, missing, pendingMark ?? "generation1") : requestPlace(entry, missing))}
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
            maxDetectRadius={simulationData.constants.DETECT_RADIUS}
            maxGenomeSize={draft.maxGenomeSize}
            revertTitle="Back to the genes it had when it came into the lab"
            pasteSource="the scenario (Scenario tab)"
            translatePasted={(genes) => translateGenome(genes, draftDecoding, labDecoding(selected.maxNeurons)).genes}
            edited={!sameGenes(selected.genes, selected.originalGenes) || !sameLocks(selected.locks, selected.originalLocks)}
            canUndo={(undo[selected.id] ?? []).length > 0}
            onChange={(genes, tag) => changeGenes(selected, genes, tag)}
            onUndo={() => undoChange(selected)}
            onRevert={() => revert(selected)}
            locks={selected.locks}
            onToggleLock={(kind, name) => update(selected.id, (current) => toggleLock(current, kind, name))}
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
      <p className="text-xs">Or import species from a .sim or .species.json file below.</p>
    </div>
  );
}
