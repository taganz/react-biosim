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
import { Translate, useLang, useT } from "@/components/i18n/useLang";

// The spawn zone of a marked species: any zone, or one of the numbered spawn areas of the draft's map
function ZoneRow({ entry, marked, zones, onChange }: {
  entry: LabSpecies; marked: Generation1Entry; zones: ZoneInfo[]; onChange: (zone: number | null) => void;
}) {
  const zone = speciesZone(marked);
  const missing = zoneMissing(marked, zones);
  const t = useT();
  return (
    <div className="flex flex-col gap-1 text-sm">
      <label className="flex flex-wrap items-center gap-2" title={t({ en: "Where its creatures of generation 1 and its fixed copies are born", es: "Dónde nacen sus criaturas de la generación 1 y sus copias fijas", ca: "On neixen les seves criatures de la generació 1 i les seves còpies fixes" })}>
        {t({ en: "Spawn zone", es: "Zona de nacimiento", ca: "Zona de naixement" })}
        <select
          aria-label={t({ en: "Spawn zone of {name}", es: "Zona de nacimiento de {name}", ca: "Zona de naixement de {name}" }, { name: entry.name })}
          className="min-w-0 bg-grey-mid p-1"
          value={zone === null ? "" : String(zone)}
          disabled={zones.length === 0 && zone === null}
          onChange={(event) => onChange(event.target.value === "" ? null : Number(event.target.value))}
        >
          <option value="">{t({ en: "Any zone", es: "Cualquier zona", ca: "Qualsevol zona" })}</option>
          {zones.map((item) => (
            <option key={item.number} value={item.number}>
              {t({ en: "Zone {number} · {cells} cells", es: "Zona {number} · {cells} celdas", ca: "Zona {number} · {cells} cel·les" }, { number: item.number, cells: item.cells })}
            </option>
          ))}
          {missing && <option value={zone!}>{t({ en: "Zone {zone} (not on the map)", es: "Zona {zone} (no está en el mapa)", ca: "Zona {zone} (no és al mapa)" }, { zone: zone! })}</option>}
        </select>
        {zones.length === 0 && zone === null && (
          <span className="text-xs">{t({ en: "The map has no spawn areas: creatures are born at random cells.", es: "El mapa no tiene áreas de nacimiento: las criaturas nacen en celdas al azar.", ca: "El mapa no té àrees de naixement: les criatures neixen en cel·les a l'atzar." })}</span>
        )}
      </label>
      {missing && (
        <p className="bg-red p-2 text-xs">
          {t({ en: "The map has no spawn zone {zone}: {name} is born in any zone. Choose another zone, or add a spawn area with number {zone} in Scenario → Map.", es: "El mapa no tiene zona de nacimiento {zone}: {name} nace en cualquier zona. Elige otra zona o añade un área de nacimiento con el número {zone} en Escenario → Mapa.", ca: "El mapa no té zona de naixement {zone}: {name} neix en qualsevol zona. Tria una altra zona o afegeix una àrea de naixement amb el número {zone} a Escenari → Mapa." }, { zone: zone!, name: entry.name })}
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

function missingText(missing: MissingDecoding, maxNeuronsNow: number, t: Translate): string[] {
  return [
    missing.sensors.length > 0 && t({ en: "Sensors: {list}", es: "Sensores: {list}", ca: "Sensors: {list}" }, { list: missing.sensors.join(", ") }),
    missing.actions.length > 0 && t({ en: "Actions: {list}", es: "Acciones: {list}", ca: "Accions: {list}" }, { list: missing.actions.join(", ") }),
    missing.maxNeurons !== null && t({ en: "Max neurons {max} (now {now})", es: "Máx. neuronas {max} (ahora {now})", ca: "Màx. neurones {max} (ara {now})" }, { max: missing.maxNeurons, now: maxNeuronsNow }),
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
  const t = useT();
  const lang = useLang();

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
      ...rest, id: newLabId(), name: t({ en: "{name} (copy)", es: "{name} (copia)", ca: "{name} (còpia)" }, { name: entry.name }), originalGenes: entry.genes.slice(),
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
    const question = marked
      ? t({ en: "Delete \"{name}\" from the lab? It also leaves the species of the scenario. It cannot be undone.", es: "¿Borrar \"{name}\" del laboratorio? También sale de las especies del escenario. No se puede deshacer.", ca: "Vols esborrar \"{name}\" del laboratori? També surt de les espècies de l'escenari. No es pot desfer." }, { name: entry.name })
      : t({ en: "Delete \"{name}\" from the lab? It cannot be undone.", es: "¿Borrar \"{name}\" del laboratorio? No se puede deshacer.", ca: "Vols esborrar \"{name}\" del laboratori? No es pot desfer." }, { name: entry.name });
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
      : markedCount === 1 ? t({ en: " One of them is marked and also leaves the species of the scenario.", es: " Una de ellas está marcada y también sale de las especies del escenario.", ca: " Una d'elles està marcada i també surt de les espècies de l'escenari." })
      : t({ en: " {count} of them are marked and also leave the species of the scenario.", es: " {count} de ellas están marcadas y también salen de las especies del escenario.", ca: " {count} d'elles estan marcades i també surten de les espècies de l'escenari." }, { count: markedCount });
    const question = t({ en: "Delete {count} selected species from the lab?{leaves} It cannot be undone.", es: "¿Borrar del laboratorio {count} especies seleccionadas?{leaves} No se puede deshacer.", ca: "Vols esborrar del laboratori {count} espècies seleccionades?{leaves} No es pot desfer." }, { count: checkedEntries.length, leaves });
    if (!window.confirm(question)) return;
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
    const plant = basicPlant({
      id: newLabId(),
      name: t({ en: "Basic plant", es: "Planta básica", ca: "Planta bàsica" }),
      source: t({ en: "a new basic plant", es: "una planta básica nueva", ca: "una planta bàsica nova" }),
    });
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
        {t({ en: "Species to edit. They are lost when the page is reloaded: to keep them, save a .sim file in Files → Save with Include the lab species ticked (the default). Send species here with the lab buttons of Scenario → Top species in the loaded file and Population → the selected species, or import them from a .sim or .species.json file at the bottom; Export selected saves species to a .species.json file. In the lab a species can use any sensor and action: when it is marked for generation 1 or placed on the world, what is missing is enabled after asking, and the species already there keep their brains. The pin button places creatures of a species on the world, one per click on a cell; Esc stops.", es: "Especies para editar. Se pierden al recargar la página: para conservarlas, guarda un archivo .sim en Archivos → Guardar con Incluir las especies del laboratorio marcado (por defecto). Envía especies aquí con los botones de laboratorio de Escenario → Especies principales del archivo cargado y de Población → la especie seleccionada, o impórtalas abajo desde un archivo .sim o .species.json; Exportar seleccionadas guarda especies en un archivo .species.json. En el laboratorio una especie puede usar cualquier sensor y acción: cuando se marca para la generación 1 o se coloca en el mundo, lo que falta se activa tras preguntar, y las especies que ya están allí conservan sus cerebros. El botón de la chincheta coloca criaturas de una especie en el mundo, una por clic en una celda; Esc para.", ca: "Espècies per editar. Es perden en recarregar la pàgina: per conservar-les, desa un fitxer .sim a Fitxers → Desa amb Inclou les espècies del laboratori marcat (per defecte). Envia espècies aquí amb els botons de laboratori d'Escenari → Espècies principals del fitxer carregat i de Població → l'espècie seleccionada, o importa-les a baix des d'un fitxer .sim o .species.json; Exporta les seleccionades desa espècies en un fitxer .species.json. Al laboratori una espècie pot fer servir qualsevol sensor i acció: quan es marca per a la generació 1 o es col·loca al món, el que falta s'activa després de preguntar, i les espècies que ja hi són conserven els seus cervells. El botó de la xinxeta col·loca criatures d'una espècie al món, una per clic en una cel·la; Esc para." })}
      </p>

      <div className="flex flex-col gap-1 rounded-md border border-grey-mid p-3 text-sm">
        <h4 className="font-bold">{t({ en: "Species of the scenario", es: "Especies del escenario", ca: "Espècies de l'escenari" })}</h4>
        <p className="text-xs">
          {lang === "es" ? (
            <>Dos marcas, cada una por separado. <b>Generación 1 · Especies del laboratorio</b>: la estrategia Especies del laboratorio empieza la generación 1 con ella, con un número de criaturas proporcional a su Parte (2 recibe el doble que 1, 0 no recibe ninguna). <b>Muta</b> (marcado por defecto): sus descendientes mutan como siempre; desmarcado, sus hijos son copias exactas de su progenitor en cada generación, y también los de ellos. <b>Especie fija · todas las generaciones</b>: con cualquier estrategia de población, cada generación, incluida la primera, tiene ese porcentaje de la población como copias suyas, conserve lo que conserve el método de selección; la estrategia crea el resto. Ambas se copian sin mutación. <b>Zona de nacimiento</b>: dónde nacen, entre las áreas de nacimiento numeradas del mapa (Escenario → Mapa); Cualquier zona las reparte todas, según su tamaño. El escenario guarda una copia de las especies marcadas, guardada en los archivos .sim, y las ediciones hechas aquí van a ella. Como cualquier cambio en la pestaña Escenario, se aplica con Reiniciar.</>
          ) : lang === "ca" ? (
            <>Dues marques, cadascuna per separat. <b>Generació 1 · Espècies del laboratori</b>: l&apos;estratègia Espècies del laboratori comença la generació 1 amb ella, amb un nombre de criatures proporcional a la seva Part (2 en rep el doble que 1, 0 no en rep cap). <b>Muta</b> (marcat per defecte): els seus descendents muten com sempre; desmarcat, els seus fills són còpies exactes del seu progenitor en cada generació, i també els d&apos;ells. <b>Espècie fixa · totes les generacions</b>: amb qualsevol estratègia de població, cada generació, inclosa la primera, té aquest percentatge de la població com a còpies seves, conservi el que conservi el mètode de selecció; l&apos;estratègia crea la resta. Totes dues es copien sense mutació. <b>Zona de naixement</b>: on neixen, entre les àrees de naixement numerades del mapa (Escenari → Mapa); Qualsevol zona les reparteix totes, segons la mida. L&apos;escenari guarda una còpia de les espècies marcades, desada als fitxers .sim, i les edicions fetes aquí hi van. Com qualsevol canvi a la pestanya Escenari, s&apos;aplica amb Reinicia.</>
          ) : (
            <>
              Two marks, each on its own. <b>Generation 1 · Lab Species</b>: the Lab Species strategy starts
              generation 1 with it, with a number of creatures in proportion to its Share (2 gets twice as many as 1, 0
              gets none). <b>Mutates</b> (ticked by default): its descendants mutate as usual; unticked, its children are
              exact copies of their parent in every generation, and so are theirs. <b>Fixed species · all generations</b>: with any population strategy, every generation, the
              first one included, has that percentage of the population as copies of it, whatever the selection method
              keeps; the strategy makes the rest. Both are copied without mutation. <b>Spawn zone</b>: where they are born,
              among the numbered spawn areas of the map (Scenario → Map); Any zone shares all of them, by size. The scenario keeps a copy of the
              marked species, saved in .sim files, and edits made here go to it. Like any change in the Scenario tab, it
              applies with Restart.
            </>
          )}
          {isContinuous && t({ en: " The scenario is a continuous run, which only creates generation 1: the fixed mark is hidden, since it would only add copies to generation 1.", es: " El escenario es una ejecución continua, que solo crea la generación 1: la marca de especie fija está oculta, porque solo añadiría copias a la generación 1.", ca: " L'escenari és una execució contínua, que només crea la generació 1: la marca d'espècie fixa està amagada, perquè només afegiria còpies a la generació 1." })}
        </p>
        <p className="text-xs tabular-nums">
          {generation1.length === 0
            ? t({ en: "No species is marked.", es: "No hay ninguna especie marcada.", ca: "No hi ha cap espècie marcada." })
            : isContinuous ? t({ en: "{count} species in generation 1 of Lab Species.", es: "{count} especies en la generación 1 de Especies del laboratorio.", ca: "{count} espècies a la generació 1 d'Espècies del laboratori." }, { count: generation1Count })
            : t({ en: "{count} species in generation 1 of Lab Species, {fixed} fixed.", es: "{count} especies en la generación 1 de Especies del laboratorio, {fixed} fijas.", ca: "{count} espècies a la generació 1 d'Espècies del laboratori, {fixed} fixes." }, { count: generation1Count, fixed: fixedCount })}
          {fixedTotal > 0 && !isContinuous && t({ en: " Every generation has {fixed} fixed copies and {rest} creatures of the strategy.", es: " Cada generación tiene {fixed} copias fijas y {rest} criaturas de la estrategia.", ca: " Cada generació té {fixed} còpies fixes i {rest} criatures de l'estratègia." }, { fixed: fixedTotal, rest: draft.initialPopulation - fixedTotal })}
        </p>
        {isContinuous && fixedCount > 0 && (
          <p className="bg-grey-mid p-2 text-xs">
            {t({ en: "{count} species keep a fixed percentage, hidden in a continuous run: generation 1 still gets {fixed} fixed copies. Switch Scenario → Generations → Simulation type to Generational to see or change it.", es: "{count} especies conservan un porcentaje fijo, oculto en una ejecución continua: la generación 1 sigue recibiendo {fixed} copias fijas. Cambia Escenario → Generaciones → Tipo de simulación a Generacional para verlo o cambiarlo.", ca: "{count} espècies conserven un percentatge fix, amagat en una execució contínua: la generació 1 continua rebent {fixed} còpies fixes. Canvia Escenari → Generacions → Tipus de simulació a Generacional per veure'l o canviar-lo." }, { count: fixedCount, fixed: fixedTotal })}
          </p>
        )}
        {crowded.map((zone) => (
          <p key={zone.number} className="bg-red p-2 text-xs">
            {t({ en: "Spawn zone {number} has {cells} cells and the species set to it put {creatures} creatures there: they are placed around it, outside the zone.", es: "La zona de nacimiento {number} tiene {cells} celdas y las especies asignadas ponen allí {creatures} criaturas: se colocan a su alrededor, fuera de la zona.", ca: "La zona de naixement {number} té {cells} cel·les i les espècies assignades hi posen {creatures} criatures: es col·loquen al voltant, fora de la zona." }, { number: zone.number, cells: zone.cells, creatures: zone.creatures })}
          </p>
        ))}
        {fixedSum > 100 && (
          <p className="bg-red p-2 text-xs">
            {t({ en: "The fixed percentages add up to {sum}%, more than 100%: every generation is only fixed copies, shared in proportion to them, and nothing evolves.", es: "Los porcentajes fijos suman {sum}%, más del 100%: cada generación son solo copias fijas, repartidas en proporción a ellos, y nada evoluciona.", ca: "Els percentatges fixos sumen {sum}%, més del 100%: cada generació són només còpies fixes, repartides en proporció a ells, i res no evoluciona." }, { sum: fixedSum })}
          </p>
        )}
        {!usesGeneration1 && generation1Count > 0 && (
          <p className="bg-grey-mid p-2 text-xs">
            {t({ en: "The scenario uses another population strategy, so the species marked for generation 1 are not used (the fixed ones are). Choose Lab Species in Scenario → Generations to use them.", es: "El escenario usa otra estrategia de población, así que las especies marcadas para la generación 1 no se usan (las fijas sí). Elige Especies del laboratorio en Escenario → Generaciones para usarlas.", ca: "L'escenari fa servir una altra estratègia de població, així que les espècies marcades per a la generació 1 no s'utilitzen (les fixes sí). Tria Espècies del laboratori a Escenari → Generacions per utilitzar-les." })}
          </p>
        )}
        {usesGeneration1 && generation1Count === 0 && (
          <p className="bg-red p-2 text-xs">
            {fixedTotal > 0
              ? t({ en: "The scenario uses the Lab Species strategy and no species is marked for generation 1, so generation 1 gets random genomes besides the fixed copies.", es: "El escenario usa la estrategia Especies del laboratorio y ninguna especie está marcada para la generación 1, así que la generación 1 recibe genomas al azar además de las copias fijas.", ca: "L'escenari fa servir l'estratègia Espècies del laboratori i cap espècie no està marcada per a la generació 1, així que la generació 1 rep genomes a l'atzar a més de les còpies fixes." })
              : t({ en: "The scenario uses the Lab Species strategy and no species is marked for generation 1, so generation 1 gets random genomes.", es: "El escenario usa la estrategia Especies del laboratorio y ninguna especie está marcada para la generación 1, así que la generación 1 recibe genomas al azar.", ca: "L'escenari fa servir l'estratègia Espècies del laboratori i cap espècie no està marcada per a la generació 1, així que la generació 1 rep genomes a l'atzar." })}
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
          {t({ en: "New basic plant", es: "Nueva planta básica", ca: "Nova planta bàsica" })}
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
              aria-label={t({ en: "Select all species", es: "Seleccionar todas las especies", ca: "Selecciona totes les espècies" })}
              checked={allChecked}
              ref={(input) => {
                if (input) input.indeterminate = checkedEntries.length > 0 && !allChecked;
              }}
              onChange={() => setChecked(allChecked ? new Set() : new Set(species.map((entry) => entry.id)))}
            />
            {t({ en: "Select all", es: "Seleccionar todas", ca: "Selecciona-les totes" })}
          </label>
          <span className="text-xs tabular-nums">{t({ en: "{count} selected", es: "{count} seleccionadas", ca: "{count} seleccionades" }, { count: checkedEntries.length })}</span>
          <Button
            variant="dark"
            icon={<FaTrash className="inline-block" />}
            disabled={checkedEntries.length === 0}
            onClick={removeChecked}
          >
            {t({ en: "Delete selected", es: "Borrar seleccionadas", ca: "Esborra les seleccionades" })}
          </Button>
          <Button
            variant="dark"
            icon={<FaFileExport className="inline-block" />}
            disabled={checkedEntries.length === 0}
            title={t({ en: "Download the selected species as a .species.json file, to import them in another scenario", es: "Descargar las especies seleccionadas como archivo .species.json, para importarlas en otro escenario", ca: "Baixa les espècies seleccionades com a fitxer .species.json, per importar-les en un altre escenari" })}
            onClick={exportChecked}
          >
            {t({ en: "Export selected", es: "Exportar seleccionadas", ca: "Exporta les seleccionades" })}
          </Button>
        </div>
        <ol className="flex flex-col gap-2" aria-label={t({ en: "Lab species", es: "Especies del laboratorio", ca: "Espècies del laboratori" })}>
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
                    aria-label={t({ en: "Select {name}", es: "Seleccionar {name}", ca: "Selecciona {name}" }, { name: entry.name })}
                    title={t({ en: "Select for Delete selected and Export selected", es: "Seleccionar para Borrar seleccionadas y Exportar seleccionadas", ca: "Selecciona per a Esborra les seleccionades i Exporta les seleccionades" })}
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
                      {genus !== "unknown" && `${t(GENUS_LABELS[genus])} · `}
                      {entry.genes.length === 1
                        ? t({ en: "1 gene · Max neurons {max}", es: "1 gen · Máx. neuronas {max}", ca: "1 gen · Màx. neurones {max}" }, { max: entry.maxNeurons })
                        : t({ en: "{count} genes · Max neurons {max}", es: "{count} genes · Máx. neuronas {max}", ca: "{count} gens · Màx. neurones {max}" }, { count: entry.genes.length, max: entry.maxNeurons })}
                      {entry.source && t({ en: " · from {source}", es: " · de {source}", ca: " · de {source}" }, { source: entry.source })}
                    </span>
                  </button>
                  <PlaceButton label={entry.name} onClick={() => requestPlace(entry)} />
                  <Button
                    variant="dark"
                    icon={<FaClone className="inline-block" />}
                    aria-label={t({ en: "Duplicate {name}", es: "Duplicar {name}", ca: "Duplica {name}" }, { name: entry.name })}
                    title={t({ en: "Duplicate", es: "Duplicar", ca: "Duplica" })}
                    className="shrink-0"
                    onClick={() => duplicate(entry)}
                  />
                  <Button
                    variant="dark"
                    icon={<FaTrash className="inline-block" />}
                    aria-label={t({ en: "Delete {name}", es: "Borrar {name}", ca: "Esborra {name}" }, { name: entry.name })}
                    title={t({ en: "Delete from the lab", es: "Borrar del laboratorio", ca: "Esborra del laboratori" })}
                    className="shrink-0"
                    onClick={() => remove(entry)}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <label className="flex items-center gap-2" title={t({ en: "The Lab Species strategy starts generation 1 with it", es: "La estrategia Especies del laboratorio empieza la generación 1 con ella", ca: "L'estratègia Espècies del laboratori comença la generació 1 amb ella" })}>
                    <input
                      type="checkbox"
                      aria-label={t({ en: "{name} in generation 1 of Lab Species", es: "{name} en la generación 1 de Especies del laboratorio", ca: "{name} a la generació 1 d'Espècies del laboratori" }, { name: entry.name })}
                      checked={(!!marked && isGeneration1(marked)) || pendingMark === "generation1"}
                      onChange={() => (pendingMark === "generation1" ? setPending(null) : toggleMark(entry, "generation1"))}
                    />
                    {t({ en: "Generation 1 · Lab Species", es: "Generación 1 · Especies del laboratorio", ca: "Generació 1 · Espècies del laboratori" })}
                  </label>
                  {marked && isGeneration1(marked) && (
                    <>
                      <div className="w-20">
                        <NumberInput
                          label={<span className="sr-only">{t({ en: "Share of {name}", es: "Parte de {name}", ca: "Part de {name}" }, { name: entry.name })}</span>}
                          value={speciesShare(marked)}
                          onChange={(value) => setShare(entry, value)}
                          step={1}
                          min={0}
                        />
                      </div>
                      <span className="text-xs tabular-nums">
                        {t({ en: "Share · {count} creatures", es: "Parte · {count} criaturas", ca: "Part · {count} criatures" }, { count: counts[generationIndex] })}
                        {shareSum > 0 && ` (${(100 * speciesShare(marked) / shareSum).toFixed(1)}%)`}
                      </span>
                      <label className="flex items-center gap-2" title={t({ en: "Unticked, its descendants never mutate: every child is an exact copy of its parent", es: "Desmarcado, sus descendientes nunca mutan: cada hijo es una copia exacta de su progenitor", ca: "Desmarcat, els seus descendents mai no muten: cada fill és una còpia exacta del seu progenitor" })}>
                        <input
                          type="checkbox"
                          aria-label={t({ en: "{name} mutates", es: "{name} muta", ca: "{name} muta" }, { name: entry.name })}
                          checked={speciesMutates(marked)}
                          onChange={(event) => setMutates(entry, event.target.checked)}
                        />
                        {t({ en: "Mutates", es: "Muta", ca: "Muta" })}
                      </label>
                    </>
                  )}
                </div>
                {!isContinuous && (
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <label className="flex items-center gap-2" title={t({ en: "Every generation, the first one included, has this part of the population as copies of it, with any population strategy", es: "Cada generación, incluida la primera, tiene esta parte de la población como copias suyas, con cualquier estrategia de población", ca: "Cada generació, inclosa la primera, té aquesta part de la població com a còpies seves, amb qualsevol estratègia de població" })}>
                    <input
                      type="checkbox"
                      aria-label={t({ en: "{name} fixed in all generations", es: "{name} fija en todas las generaciones", ca: "{name} fixa en totes les generacions" }, { name: entry.name })}
                      checked={(!!marked && isFixed(marked)) || pendingMark === "fixed"}
                      onChange={() => (pendingMark === "fixed" ? setPending(null) : toggleMark(entry, "fixed"))}
                    />
                    {t({ en: "Fixed species · all generations", es: "Especie fija · todas las generaciones", ca: "Espècie fixa · totes les generacions" })}
                  </label>
                  {marked && isFixed(marked) && (
                    <>
                      <div className="w-20">
                        <NumberInput
                          label={<span className="sr-only">{t({ en: "Fixed percentage of {name}", es: "Porcentaje fijo de {name}", ca: "Percentatge fix de {name}" }, { name: entry.name })}</span>}
                          value={speciesFixed(marked)}
                          onChange={(value) => setFixed(entry, value)}
                          step={1}
                          min={0}
                          max={100}
                        />
                      </div>
                      <span className="text-xs tabular-nums">{t({ en: "% · {count} creatures in every generation", es: "% · {count} criaturas en cada generación", ca: "% · {count} criatures a cada generació" }, { count: fixedCounts[generationIndex] })}</span>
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
                      {t({ en: "Generation 1 gets it without some genes: the scenario lacks", es: "La generación 1 la recibe sin algunos genes: al escenario le falta", ca: "La generació 1 la rep sense alguns gens: a l'escenari li falta" })}
                    </p>
                    <ul className="list-inside list-disc text-xs">
                      {missingText(markedMissing, draft.maxNumberNeurons, t).map((line) => <li key={line}>{line}</li>)}
                    </ul>
                    <Button variant="primary" icon={<FaCheck className="inline-block" />} onClick={() => enableInScenario(markedMissing)}>
                      {t({ en: "Enable in the scenario", es: "Activar en el escenario", ca: "Activa a l'escenari" })}
                    </Button>
                  </div>
                )}
                {missing && target && (
                  <div role="alert" className="flex flex-col items-start gap-2 rounded-md border-2 border-red p-3 text-sm">
                    <p className="flex items-center gap-2 font-bold">
                      <FaExclamationTriangle className="shrink-0 text-red" aria-hidden />
                      {target === "scenario"
                        ? t({ en: "Marking it enables in the scenario", es: "Marcarla activa en el escenario", ca: "Marcar-la activa a l'escenari" })
                        : t({ en: "Placing it enables in the running simulation", es: "Colocarla activa en la simulación en marcha", ca: "Col·locar-la activa a la simulació en marxa" })}
                    </p>
                    <ul className="list-inside list-disc text-xs">
                      {missingText(missing, target === "scenario" ? draft.maxNumberNeurons : worldController?.generations.maxNumberNeurons ?? 0, t)
                        .map((line) => <li key={line}>{line}</li>)}
                    </ul>
                    <p className="text-xs">
                      {target === "scenario"
                        ? t({ en: "The marked species and the plant genes already in the scenario are rewritten, so they keep their brains. Like any change in the Scenario tab, it applies with Restart.", es: "Las especies marcadas y los genes de planta que ya están en el escenario se reescriben, así que conservan sus cerebros. Como cualquier cambio en la pestaña Escenario, se aplica con Reiniciar.", ca: "Les espècies marcades i els gens de planta que ja són a l'escenari es reescriuen, així que conserven els seus cervells. Com qualsevol canvi a la pestanya Escenari, s'aplica amb Reinicia." })
                        : t({ en: "It is applied now, as Update simulation does: the living creatures are rewritten, so they keep their brains. The Scenario tab gets the same change; other changes waiting there are not applied.", es: "Se aplica ahora, como hace Actualizar simulación: las criaturas vivas se reescriben, así que conservan sus cerebros. La pestaña Escenario recibe el mismo cambio; otros cambios pendientes allí no se aplican.", ca: "S'aplica ara, com fa Actualitza la simulació: les criatures vives es reescriuen, així que conserven els seus cervells. La pestanya Escenari rep el mateix canvi; altres canvis pendents allà no s'apliquen." })}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="primary"
                        icon={<FaCheck className="inline-block" />}
                        onClick={() => (target === "scenario" ? mark(entry, missing, pendingMark ?? "generation1") : requestPlace(entry, missing))}
                      >
                        {target === "scenario"
                          ? t({ en: "Enable and mark", es: "Activar y marcar", ca: "Activa i marca" })
                          : t({ en: "Enable and place", es: "Activar y colocar", ca: "Activa i col·loca" })}
                      </Button>
                      <Button variant="grey" onClick={() => setPending(null)}>{t({ en: "Cancel", es: "Cancelar", ca: "Cancel·la" })}</Button>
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
                label={<span className="text-sm">{t({ en: "Name", es: "Nombre", ca: "Nom" })}</span>}
                value={selected.name}
                onChange={(name) => update(selected.id, (current) => ({ ...current, name }))}
              />
            </div>
            <div className="w-32">
              <NumberInput
                key={selected.id}
                label={<span className="text-sm">{t({ en: "Max neurons", es: "Máx. neuronas", ca: "Màx. neurones" })}</span>}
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
            revertTitle={t({ en: "Back to the genes it had when it came into the lab", es: "Volver a los genes que tenía al entrar en el laboratorio", ca: "Torna als gens que tenia en entrar al laboratori" })}
            pasteSource={t({ en: "the scenario (Scenario tab)", es: "el escenario (pestaña Escenario)", ca: "l'escenari (pestanya Escenari)" })}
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
            {t({ en: "Copy genome and Copy JSON give the genes for the sensors and actions the scenario enables now; genes of a sensor or action it does not enable are left out.", es: "Copiar genoma y Copiar JSON dan los genes para los sensores y acciones que el escenario activa ahora; los genes de un sensor o acción que no activa se omiten.", ca: "Copia el genoma i Copia el JSON donen els gens per als sensors i accions que l'escenari activa ara; els gens d'un sensor o acció que no activa s'ometen." })}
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
  const t = useT();

  return (
    <div className="flex flex-col gap-2 bg-grey-mid p-3 text-sm">
      <p className="font-bold">{t({ en: "The lab is empty.", es: "El laboratorio está vacío.", ca: "El laboratori és buit." })}</p>
      <p>{t({ en: "Bring a species here to edit it:", es: "Trae aquí una especie para editarla:", ca: "Porta aquí una espècie per editar-la:" })}</p>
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
                source: t({ en: "Population, generation {gen}", es: "Población, generación {gen}", ca: "Població, generació {gen}" }, { gen: worldController.currentGen }),
              })
            }
          >
            {t({ en: "Add {name}, selected in Population", es: "Añadir {name}, seleccionada en Población", ca: "Afegeix {name}, seleccionada a Població" }, { name: speciesName(selectedSpecies.id) })}
          </Button>
        ) : (
          <Button variant="dark" icon={<FaUsers className="inline-block" />} onClick={() => setCurrentIndex(POPULATION_TAB_INDEX)}>
            {t({ en: "Choose a species in Population", es: "Elegir una especie en Población", ca: "Tria una espècie a Població" })}
          </Button>
        )}
      </div>
      <p className="text-xs">{t({ en: "Or import species from a .sim or .species.json file below.", es: "O importa especies desde un archivo .sim o .species.json abajo.", ca: "O importa espècies des d'un fitxer .sim o .species.json a baix." })}</p>
    </div>
  );
}
