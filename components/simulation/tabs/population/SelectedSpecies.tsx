import { useAtomValue, useAtom, useSetAtom } from "jotai";
import classNames from "classnames";
import CreatureBrain from "@/simulation/creature/brain/CreatureBrain";
import { worldControllerAtom, selectedCreatureAtom, selectedCellAtom } from "../../store";
import { useMemo, useRef, useState } from "react";
import { Species } from "../../../../simulation/creature/Species";
import CopyToClipboardTextarea from "@/components/global/inputs/CopyToClipboardTextarea";
import SelectedCreatureInfo from "./SelectedCreatureInfo";
import SelectedCellInfo from "./SelectedCellInfo";
import SpeciesStats from "./SpeciesStats";
import SpeciesLineage from "./SpeciesLineage";
import NetworkDiagram, { NetworkLegend } from "./NetworkDiagram";
import NetworkInfluenceTable from "./NetworkInfluenceTable";
import LiveNetworkDiagram from "./LiveNetworkDiagram";
import TopSpeciesComparison from "./TopSpeciesComparison";
import { populationViewAtom, PopulationView } from "../../store/guiControlsAtoms";
import CreatureToolbar from "./CreatureToolbar";
import { ToggleGroup } from "@/components/global/ToggleGroup";
import Toggle from "@/components/global/Toggle";
import { getNetworkLabels } from "@/simulation/creature/brain/Helpers/networkLabels";
import { computeInfluences } from "@/simulation/creature/brain/Helpers/networkInfluence";
import { initialNeuronOutput } from "@/simulation/creature/brain/CreatureBrain";
import { GENUS_LABELS } from "./genusLabels";
import useWorldValue from "@/hooks/useWorldValue";
import { countLivingOfSpecies } from "@/simulation/generations/creatureQueries";
import LogMarkButton from "../simulation/LogMarkButton";
import SendToLabButton from "../lab/SendToLabButton";
import PlaceButton from "../lab/PlaceButton";
import { startPlaceModeAtom } from "../../store";
import { speciesName } from "./speciesName";
import { Translate, useT } from "@/components/i18n/useLang";
import { Words } from "@/components/i18n/lang";

interface Props {
  selectedSpecies?: Species;
  /** the first species of the list, with the filter and order chosen, for the Top species view */
  topSpecies: Species[];
  topCaption: string;
  onSelectSpecies: (species: Species) => void;
}

export default function SelectedSpeciesPanel({ selectedSpecies, topSpecies, topCaption, onSelectSpecies }: Props) {
  const worldController = useAtomValue(worldControllerAtom);
  const [selectedCreature, setSelectedCreature] = useAtom(selectedCreatureAtom);
  const [selectedCell, setSelectedCell] = useAtom(selectedCellAtom);
  const [networkView, setNetworkView] = useState<"live" | "structure">("live");
  const startPlaceMode = useSetAtom(startPlaceModeAtom);
  const [chosenView, setView] = useAtom(populationViewAtom);
  const t = useT();

  // counted live: the species list is only grouped at the start of the generation, so it misses
  // species born later (continuous runs) and members that died since. "members,alive" is a primitive.
  // Counting goes through every creature, so with Immediate steps above 1 it is only redone
  // when the canvas is redrawn, as the rest of the world is not shown more often either
  const countsCache = useRef<{ species?: Species; redrawCount: number; value: string }>(undefined);
  const counts = useWorldValue((world) => {
    if (!selectedSpecies) return "0,0";
    const cache = countsCache.current;
    const throttled = world.immediateSteps > 1 && !world.isPaused;
    if (throttled && cache?.species === selectedSpecies && cache.redrawCount === world.redrawCount) {
      return cache.value;
    }
    const { members, alive } = countLivingOfSpecies(world.generations, selectedSpecies.id);
    const value = `${members},${alive}`;
    countsCache.current = { species: selectedSpecies, redrawCount: world.redrawCount, value };
    return value;
  }, "0,0");
  const [aliveCreatures, totalCreatures] = counts.split(",").map(Number);
  const populationPercentage = (
    totalCreatures > 0 ? (aliveCreatures / totalCreatures) * 100 : 0
  ).toFixed(2);

  // every creature of a species shares the genome, so any of them has the species network
  const brainView = useMemo(() => {
    const creature = selectedSpecies?.creatures[0];
    if (!creature) return undefined;
    const network = creature.brain.brain;
    return {
      network,
      labels: getNetworkLabels(creature),
      influences: computeInfluences(network, initialNeuronOutput),
    };
  }, [selectedSpecies]);

  // live values are only available for a creature clicked on the canvas that belongs to this species
  const liveCreature =
    selectedCreature &&
    selectedSpecies &&
    selectedCreature.speciesId === selectedSpecies.id
      ? selectedCreature
      : undefined;
  const showLive = liveCreature !== undefined && networkView === "live";

  const genus = selectedSpecies?.creatures[0]?.genus ?? "unknown";
  const speciesBrain = selectedSpecies?.creatures[0]?.brain;

  // the view chosen is kept while it has nothing to show (it is remembered), and another one is
  // shown meanwhile: the cell when an empty cell was clicked, otherwise the species
  const available: Record<PopulationView, boolean> = {
    species: !!selectedSpecies,
    creature: !!selectedCreature,
    cell: !!selectedCell,
    network: !!selectedSpecies && !!brainView,
    genome: !!selectedSpecies,
    top: true,
  };
  const view: PopulationView | null = available[chosenView]
    ? chosenView
    : selectedCell
      ? "cell"
      : selectedSpecies
        ? "species"
        : null;

  if (!worldController) return null;

  if (view === null) {
    return (
      <div className="flex flex-col gap-3">
        <ViewSelector view={view} available={available} onChange={setView} />
        <div className="flex max-w-md flex-col gap-6 text-lg">
          <p className="mb-2">
            {t({ en: "The colorful boxes to the right are the top species on the current generation, in the order chosen above.", es: "Los cuadros de colores de la derecha son las especies principales de la generación actual, en el orden elegido arriba.", ca: "Els quadres de colors de la dreta són les espècies principals de la generació actual, en l'ordre triat a dalt." })}
          </p>
          <p>
            {t({ en: "Click one of the boxes to see more information about that species (genes, neural network, etc.). Click a creature on the world to see its own state, or an empty cell to see its water and map objects. Choose \"Top species\" to compare the first species of the list.", es: "Haz clic en uno de los cuadros para ver más información de esa especie (genes, red neuronal, etc.). Haz clic en una criatura del mundo para ver su propio estado, o en una celda vacía para ver su agua y los objetos del mapa. Elige «Especies principales» para comparar las primeras especies de la lista.", ca: "Fes clic en un dels quadres per veure més informació d'aquesta espècie (gens, xarxa neuronal, etc.). Fes clic en una criatura del món per veure el seu propi estat, o en una cel·la buida per veure'n l'aigua i els objectes del mapa. Tria «Espècies principals» per comparar les primeres espècies de la llista." })}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* what is selected, at a glance */}
      <div className="flex flex-wrap items-center gap-2">
        {selectedSpecies && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border border-grey-mid p-2">
            <span
              className="text-shadow-sm px-1 text-lg font-bold"
              style={{ backgroundColor: selectedSpecies.getColor() }}
              title={t({ en: "Colour {color}, from its genome", es: "Color {color}, de su genoma", ca: "Color {color}, del seu genoma" }, { color: selectedSpecies.genome.getHexColor() })}
            >
              {speciesName(selectedSpecies.id)}
            </span>
            {genus !== "unknown" && <span>{t(GENUS_LABELS[genus])}</span>}
            {aliveCreatures > 0 ? (
              <span className="tabular-nums">
                {aliveCreatures} {t({ en: "alive", es: "vivas", ca: "vives" })} · {populationPercentage}%
              </span>
            ) : (
              <span className="bg-red px-1">{t({ en: "Extinct", es: "Extinguida", ca: "Extingida" })}</span>
            )}
            <span className="font-mono text-xs" title={t({ en: "Species id: its genome and the species it came from", es: "Id de la especie: su genoma y la especie de la que procede", ca: "Id de l'espècie: el seu genoma i l'espècie de la qual prové" })}>
              {selectedSpecies.id}
            </span>
            <LogMarkButton kind="species" id={selectedSpecies.id} />
            {worldController && (
              <SendToLabButton
                key={selectedSpecies.id}
                genes={selectedSpecies.genome.genes}
                decoding={worldController.generations.geneDecoding}
                name={speciesName(selectedSpecies.id)}
                source={t({ en: "Population, generation {n}", es: "Población, generación {n}", ca: "Població, generació {n}" }, { n: worldController.currentGen })}
              />
            )}
            {worldController && (
              <PlaceButton
                label={speciesName(selectedSpecies.id)}
                onClick={() => {
                  const { sensors, actions, maxNeurons } = worldController.generations.geneDecoding;
                  startPlaceMode({
                    label: speciesName(selectedSpecies.id),
                    genes: selectedSpecies.genome.genes.slice(),
                    decoding: { sensors: [...sensors], actions: [...actions], maxNeurons },
                  });
                }}
              />
            )}
          </div>
        )}
        {selectedCreature && (
          <div className="flex items-center gap-2 border border-grey-mid p-2">
            <span>{t({ en: "Creature #{id}", es: "Criatura n.º {id}", ca: "Criatura núm. {id}" }, { id: selectedCreature.id })}</span>
            <button
              className="px-1 hover:bg-grey-mid"
              aria-label={t({ en: "Clear the selected creature", es: "Quitar la criatura seleccionada", ca: "Treu la criatura seleccionada" })}
              title={t({ en: "Clear the selected creature", es: "Quitar la criatura seleccionada", ca: "Treu la criatura seleccionada" })}
              onClick={() => setSelectedCreature(null)}
            >
              ×
            </button>
          </div>
        )}
        {selectedCell && (
          <div className="flex items-center gap-2 border border-grey-mid p-2">
            <span>{t({ en: "Cell", es: "Celda", ca: "Cel·la" })} ({selectedCell[0]}, {selectedCell[1]})</span>
            <button
              className="px-1 hover:bg-grey-mid"
              aria-label={t({ en: "Clear the selected cell", es: "Quitar la celda seleccionada", ca: "Treu la cel·la seleccionada" })}
              title={t({ en: "Clear the selected cell", es: "Quitar la celda seleccionada", ca: "Treu la cel·la seleccionada" })}
              onClick={() => setSelectedCell(null)}
            >
              ×
            </button>
          </div>
        )}
      </div>

      <ViewSelector view={view} available={available} onChange={setView} />

      {view === "top" && (
        <TopSpeciesComparison
          species={topSpecies}
          caption={topCaption}
          selectedId={selectedSpecies?.id}
          onSelect={onSelectSpecies}
        />
      )}

      {view === "species" && selectedSpecies && (
        <>
          <SpeciesLineage species={selectedSpecies} />
          <SpeciesStats species={selectedSpecies} />
        </>
      )}

      {view === "cell" && selectedCell && <SelectedCellInfo position={selectedCell} />}

      {view === "creature" && selectedCreature && (
        <>
          {/* remounted for each creature */}
          <CreatureToolbar key={`${selectedCreature.birthGen}-${selectedCreature.id}`} creature={selectedCreature} />
          <SelectedCreatureInfo creature={selectedCreature} />
        </>
      )}

      {view === "network" && selectedSpecies && brainView && (
        <>
          {liveCreature ? (
            <ToggleGroup
              role="group"
              aria-label={t({ en: "Network view", es: "Vista de la red", ca: "Vista de la xarxa" })}
              value={networkView}
              onChange={setNetworkView}
            >
              <Toggle value="live">{t({ en: "Live values", es: "Valores en directo", ca: "Valors en directe" })}</Toggle>
              <Toggle value="structure">{t({ en: "Structure", es: "Estructura", ca: "Estructura" })}</Toggle>
            </ToggleGroup>
          ) : (
            <p className="text-xs">
              {t({ en: "Click a creature of this species on the world to see its live network values.", es: "Haz clic en una criatura de esta especie en el mundo para ver los valores de su red en directo.", ca: "Fes clic en una criatura d'aquesta espècie al món per veure els valors de la seva xarxa en directe." })}
            </p>
          )}
          {speciesBrain && <StaminaNote brain={speciesBrain} />}
          {speciesBrain && <BirthMassNote brain={speciesBrain} />}
          {speciesBrain && <DetectRadiusNote brain={speciesBrain} />}
          {speciesBrain && <OscillatorPeriodNote brain={speciesBrain} />}
          {showLive ? (
            <LiveNetworkDiagram
              creature={liveCreature}
              sensorLabels={brainView.labels.sensors}
              actionLabels={brainView.labels.actions}
            />
          ) : (
            <>
              <NetworkDiagram
                network={brainView.network}
                sensorLabels={brainView.labels.sensors}
                actionLabels={brainView.labels.actions}
              />
              <NetworkLegend />
            </>
          )}

          <h4 className="mt-2 text-xl font-bold">{t({ en: "What drives each action", es: "Qué impulsa cada acción", ca: "Què impulsa cada acció" })}</h4>
          <NetworkInfluenceTable
            influences={brainView.influences}
            sensorLabels={brainView.labels.sensors}
            actionLabels={brainView.labels.actions}
          />
        </>
      )}

      {view === "genome" && selectedSpecies && (
        <>
          <div>
            <strong>{t({ en: "Genome size:", es: "Tamaño del genoma:", ca: "Mida del genoma:" })}</strong> {selectedSpecies.genome.genes.length}
          </div>
          {speciesBrain && <StaminaNote brain={speciesBrain} />}
          {speciesBrain && <BirthMassNote brain={speciesBrain} />}
          {speciesBrain && <DetectRadiusNote brain={speciesBrain} />}
          {speciesBrain && <OscillatorPeriodNote brain={speciesBrain} />}

          <div>
            <strong>{t({ en: "Hexadecimal genome:", es: "Genoma hexadecimal:", ca: "Genoma hexadecimal:" })}</strong>
            <br />
            <CopyToClipboardTextarea value={selectedSpecies.genome.toHexadecimalString()} />
          </div>

          <div>
            <strong>{t({ en: "Binary genome:", es: "Genoma binario:", ca: "Genoma binari:" })}</strong>
            <br />
            <CopyToClipboardTextarea value={selectedSpecies.genome.toBitString()} />
          </div>
        </>
      )}
    </div>
  );
}

const SELECT_SPECIES: Words = { en: "Select a species first", es: "Selecciona antes una especie", ca: "Selecciona abans una espècie" };
const VIEWS: { value: PopulationView; label: Words; unavailable: Words }[] = [
  { value: "species", label: { en: "Species stats", es: "Estadísticas de la especie", ca: "Estadístiques de l'espècie" }, unavailable: SELECT_SPECIES },
  { value: "creature", label: { en: "Creature", es: "Criatura", ca: "Criatura" },
    unavailable: { en: "Click a creature on the world first", es: "Haz clic antes en una criatura del mundo", ca: "Fes clic abans en una criatura del món" } },
  { value: "network", label: { en: "Neural network", es: "Red neuronal", ca: "Xarxa neuronal" }, unavailable: SELECT_SPECIES },
  { value: "genome", label: { en: "Genome", es: "Genoma", ca: "Genoma" }, unavailable: SELECT_SPECIES },
  { value: "cell", label: { en: "Cell", es: "Celda", ca: "Cel·la" },
    unavailable: { en: "Click an empty cell on the world first", es: "Haz clic antes en una celda vacía del mundo", ca: "Fes clic abans en una cel·la buida del món" } },
  { value: "top", label: { en: "Top species", es: "Especies principales", ca: "Espècies principals" }, unavailable: { en: "", es: "", ca: "" } },
];

// Chooses what the panel shows. An option with nothing to show is disabled
function ViewSelector({ view, available, onChange }: {
  view: PopulationView | null;
  available: Record<PopulationView, boolean>;
  onChange: (view: PopulationView) => void;
}) {
  const t = useT();
  return (
    <div role="group" aria-label={t({ en: "What to show", es: "Qué mostrar", ca: "Què mostrar" })} className="flex flex-wrap gap-1">
      {VIEWS.map(({ value, label, unavailable }) => {
        const isActive = view === value;
        const enabled = available[value];
        return (
          <button
            key={value}
            type="button"
            aria-pressed={isActive}
            disabled={!enabled}
            title={enabled ? undefined : t(unavailable)}
            onClick={() => onChange(value)}
            className={classNames(
              "rounded-md border-2 px-2 py-2 text-sm !leading-none",
              isActive && "border-white bg-white text-grey-dark",
              !isActive && "border-grey-dark bg-grey-dark text-white",
              !isActive && enabled && "hover:border-white/50",
              !enabled && "cursor-not-allowed opacity-40"
            )}
          >
            {t(label)}
          </button>
        );
      })}
    </div>
  );
}

// "gene 3 of 12; genes 5, 7 also drive Stamina and are ignored": where a trait gene is in the genome
function traitGene(t: Translate, action: string, first: number, ignored: number[], total: number): string {
  const position = t({ en: "gene {n} of {total}", es: "gen {n} de {total}", ca: "gen {n} de {total}" }, { n: first + 1, total });
  if (ignored.length === 0) return position;
  const list = ignored.map((index) => index + 1).join(", ");
  return position + "; " + (ignored.length === 1
    ? t({ en: "gene {list} also drives {action} and is ignored", es: "el gen {list} también controla {action} y se ignora", ca: "el gen {list} també controla {action} i s'ignora" }, { list, action })
    : t({ en: "genes {list} also drive {action} and are ignored", es: "los genes {list} también controlan {action} y se ignoran", ca: "els gens {list} també controlen {action} i s'ignoren" }, { list, action }));
}

// The stamina is a gene but not a connection, so the network diagram does not draw it.
// Nothing is shown when the Stamina action is disabled
function StaminaNote({ brain }: { brain: CreatureBrain }) {
  const t = useT();
  if (!brain.actions.data.Stamina.enabled) return null;
  const [first, ...ignored] = brain.staminaGeneIndexes;
  return (
    <p className="text-xs">
      <strong>{t({ en: "Stamina:", es: "Resistencia (Stamina):", ca: "Resistència (Stamina):" })}</strong> {brain.stamina.toFixed(2)} (
      {first === undefined
        ? t({ en: "no Stamina gene: STAMINA_DEFAULT", es: "sin gen Stamina: STAMINA_DEFAULT", ca: "sense gen Stamina: STAMINA_DEFAULT" })
        : traitGene(t, "Stamina", first, ignored, brain.genome.genes.length)}
      ). {t({ en: "The brain runs in this share of the steps. Stamina genes are not part of the network.", es: "El cerebro funciona en esta parte de los pasos. Los genes Stamina no forman parte de la red.", ca: "El cervell funciona en aquesta part dels passos. Els gens Stamina no formen part de la xarxa." })}
    </p>
  );
}

// The DetectRadius gene is not a connection either. Nothing is shown when the DetectRadius action is disabled
function DetectRadiusNote({ brain }: { brain: CreatureBrain }) {
  const t = useT();
  if (!brain.actions.data.DetectRadius.enabled) return null;
  const [first, ...ignored] = brain.detectRadiusGeneIndexes;
  return (
    <p className="text-xs">
      <strong>{t({ en: "Detect radius:", es: "Radio de detección:", ca: "Radi de detecció:" })}</strong>{" "}
      {t({ en: "{radius} of {max} cells", es: "{radius} de {max} celdas", ca: "{radius} de {max} cel·les" }, { radius: brain.detectRadius, max: brain.creature.generations.worldController.simData.constants.DETECT_RADIUS })} (
      {first === undefined
        ? t({ en: "no DetectRadius gene: DETECT_RADIUS", es: "sin gen DetectRadius: DETECT_RADIUS", ca: "sense gen DetectRadius: DETECT_RADIUS" })
        : traitGene(t, "DetectRadius", first, ignored, brain.genome.genes.length)}
      ). {t({ en: "DetectRadius genes are not part of the network.", es: "Los genes DetectRadius no forman parte de la red.", ca: "Els gens DetectRadius no formen part de la xarxa." })}
    </p>
  );
}

// The OscillatorPeriod gene is not a connection either. Nothing is shown when the OscillatorPeriod action is disabled
function OscillatorPeriodNote({ brain }: { brain: CreatureBrain }) {
  const t = useT();
  if (!brain.actions.data.OscillatorPeriod.enabled) return null;
  const [first, ...ignored] = brain.oscillatorPeriodGeneIndexes;
  return (
    <p className="text-xs">
      <strong>{t({ en: "Oscillator period:", es: "Periodo del oscilador:", ca: "Període de l'oscil·lador:" })}</strong>{" "}
      {t({ en: "{period} steps (×{factor} the usual 63", es: "{period} pasos (×{factor} los 63 habituales", ca: "{period} passos (×{factor} els 63 habituals" }, { period: brain.oscillatorPeriod.toFixed(0), factor: brain.oscillatorPeriodFactor.toFixed(2) })}
      {"; "}
      {first === undefined
        ? t({ en: "no OscillatorPeriod gene", es: "sin gen OscillatorPeriod", ca: "sense gen OscillatorPeriod" })
        : traitGene(t, "OscillatorPeriod", first, ignored, brain.genome.genes.length)}
      ). {t({ en: "OscillatorPeriod genes are not part of the network.", es: "Los genes OscillatorPeriod no forman parte de la red.", ca: "Els gens OscillatorPeriod no formen part de la xarxa." })}
    </p>
  );
}

// The BirthMass gene is not a connection either. Nothing is shown when the BirthMass action is disabled
function BirthMassNote({ brain }: { brain: CreatureBrain }) {
  const t = useT();
  if (!brain.actions.data.BirthMass.enabled) return null;
  const [first, ...ignored] = brain.birthMassGeneIndexes;
  return (
    <p className="text-xs">
      <strong>{t({ en: "Birth mass:", es: "Masa al nacer:", ca: "Massa en néixer:" })}</strong>{" "}
      {t({ en: "{mass} (×{factor} the birth mass of its genus, ± the birth variation", es: "{mass} (×{factor} la masa al nacer de su género, ± la variación al nacer", ca: "{mass} (×{factor} la massa en néixer del seu gènere, ± la variació en néixer" }, { mass: brain.creature.massAtBirth.toFixed(2), factor: brain.birthMassFactor.toFixed(2) })}
      {"; "}
      {first === undefined
        ? t({ en: "no BirthMass gene", es: "sin gen BirthMass", ca: "sense gen BirthMass" })
        : traitGene(t, "BirthMass", first, ignored, brain.genome.genes.length)}
      ). {t({ en: "BirthMass genes are not part of the network.", es: "Los genes BirthMass no forman parte de la red.", ca: "Els gens BirthMass no formen part de la xarxa." })}
    </p>
  );
}
