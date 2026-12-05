"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import classNames from "classnames";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { FaArrowRight, FaCheck, FaClone, FaExclamationTriangle, FaTrash } from "react-icons/fa";
import Button from "@/components/global/Button";
import NumberInput from "@/components/global/inputs/NumberInput";
import TextInput from "@/components/global/inputs/TextInput";
import GenomeEditor from "@/components/brain-editor/GenomeEditor";
import useCopy from "@/components/brain-editor/useCopy";
import {
  labSelectedIdAtom, labSpeciesAtom, labUndoAtom, newLabId, placeModeAtom, simulationDataAtom, startPlaceModeAtom, worldControllerAtom,
} from "../../store";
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

const MAX_NEURONS_LIMIT = 128;

function missingText(missing: MissingDecoding, maxNeuronsNow: number): string[] {
  return [
    missing.sensors.length > 0 && `Sensors: ${missing.sensors.join(", ")}`,
    missing.actions.length > 0 && `Actions: ${missing.actions.join(", ")}`,
    missing.maxNeurons !== null && `Max neurons ${missing.maxNeurons} (now ${maxNeuronsNow})`,
  ].filter((line): line is string => !!line);
}

// The Lab tab: species to edit, kept in the browser. They come from the species of generation 1, from
// the top species of a loaded file and from the Population tab, and go to the species of generation 1.
export default function LabPanel() {
  const [species, setSpecies] = useAtom(labSpeciesAtom);
  const [selectedId, setSelectedId] = useAtom(labSelectedIdAtom);
  const [simulationData, setSimulationData] = useAtom(simulationDataAtom);
  const [undo, setUndo] = useAtom(labUndoAtom);
  const lastTag = useRef<Record<string, string | undefined>>({});
  // the species waiting for the user to confirm what sending or placing it enables: in the
  // scenario (the draft) or in the running simulation (and the draft)
  const [pending, setPending] = useState<{ id: string; target: "scenario" | "world" } | null>(null);
  const worldController = useAtomValue(worldControllerAtom);
  const [placeMode, setPlaceMode] = useAtom(placeModeAtom);
  const startPlaceMode = useSetAtom(startPlaceModeAtom);
  // the species sent to generation 1 in this session, to show it
  const [sent, setSent] = useState<ReadonlySet<string>>(new Set());
  const { copied, copy } = useCopy();

  const draft = simulationData.worldGenerationsData;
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
    setSent((prev) => {
      const next = new Set(prev);
      next.delete(entry.id);
      return next;
    });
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

  const remove = (entry: LabSpecies) => {
    if (!window.confirm(`Delete "${entry.name}" from the lab? It cannot be undone.`)) return;
    setSpecies((prev) => prev.filter((item) => item.id !== entry.id));
    if (pending?.id === entry.id) setPending(null);
    if (placeMode?.labId === entry.id) setPlaceMode(null);
  };

  // a copy in the species of generation 1, with the sensors and actions of the draft
  const sendToDefaultSpecies = (entry: LabSpecies, enable: MissingDecoding | null) => {
    setSimulationData((prev) => {
      const next = enable ? draftWithMissingEnabled(prev, enable) : prev;
      const genes = fromLabSpecies(entry, decodingFromData(next.worldGenerationsData)).genes;
      return {
        ...next,
        constants: {
          ...next.constants,
          POPULATION_DEFAULT_SPECIES: [...(next.constants?.POPULATION_DEFAULT_SPECIES ?? []), { name: entry.name, genome: genes, share: 1 }],
        },
      };
    });
    setSent((prev) => new Set(prev).add(entry.id));
    setPending(null);
  };

  const requestSend = (entry: LabSpecies) => {
    const missing = missingForLab([entry], draftDecoding);
    if (lacksSomething(missing)) setPending({ id: entry.id, target: "scenario" });
    else sendToDefaultSpecies(entry, null);
  };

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
        Species to edit, kept in this browser. Send species here with the lab buttons of Scenario → Species of
        generation 1, Scenario → Top species in the loaded file and Population → the selected species. In the lab
        a species can use any sensor and action: when it is sent to the scenario or placed on the world, what is
        missing is enabled after asking, and the species already there keep their brains. The pin button places
        creatures of a species on the world, one per click on a cell; Esc stops.
      </p>

      {species.length === 0 ? (
        <p className="bg-grey-mid p-2 text-sm">The lab is empty.</p>
      ) : (
        <ol className="flex flex-col gap-2" aria-label="Lab species">
          {species.map((entry) => {
            const genes = forDraft(entry);
            const genus = genusOfGenes(genes, draftContext);
            const isSelected = entry.id === selected?.id;
            const target = pending?.id === entry.id ? pending.target : null;
            const missing = target === "scenario" ? missingForLab([entry], draftDecoding)
              : target === "world" && worldController ? missingForLab([entry], worldController.generations.geneDecoding)
              : null;
            return (
              <li key={entry.id} className={classNames("flex flex-col gap-2 border p-2", isSelected ? "border-blue" : "border-grey-mid")}>
                <div className="flex items-start gap-3">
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
                  <Button
                    variant="dark"
                    icon={sent.has(entry.id) ? <FaCheck className="inline-block" /> : <FaArrowRight className="inline-block" />}
                    aria-label={`Send ${entry.name} to the species of generation 1`}
                    title={sent.has(entry.id) ? "Sent to the species of generation 1 (click to send it again)" : "Send a copy to the species of generation 1 (Scenario tab)"}
                    className="shrink-0"
                    onClick={() => requestSend(entry)}
                  />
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
                {missing && target && (
                  <div role="alert" className="flex flex-col items-start gap-2 rounded-md border-2 border-red p-3 text-sm">
                    <p className="flex items-center gap-2 font-bold">
                      <FaExclamationTriangle className="shrink-0 text-red" aria-hidden />
                      {target === "scenario" ? "Sending it enables in the scenario" : "Placing it enables in the running simulation"}
                    </p>
                    <ul className="list-inside list-disc text-xs">
                      {missingText(missing, target === "scenario" ? draft.maxNumberNeurons : worldController?.generations.maxNumberNeurons ?? 0)
                        .map((line) => <li key={line}>{line}</li>)}
                    </ul>
                    <p className="text-xs">
                      {target === "scenario"
                        ? "The species of generation 1 and the plant genes already in the scenario are rewritten, so they keep their brains. Like any change in the Scenario tab, it applies with Restart."
                        : "It is applied now, as Update simulation does: the living creatures are rewritten, so they keep their brains. The Scenario tab gets the same change; other changes waiting there are not applied."}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="primary"
                        icon={<FaCheck className="inline-block" />}
                        onClick={() => (target === "scenario" ? sendToDefaultSpecies(entry, missing) : requestPlace(entry, missing))}
                      >
                        {target === "scenario" ? "Enable and send" : "Enable and place"}
                      </Button>
                      <Button variant="grey" onClick={() => setPending(null)}>Cancel</Button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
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
    </div>
  );
}
