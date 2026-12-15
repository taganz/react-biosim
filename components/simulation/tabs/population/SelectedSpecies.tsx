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
            The colorful boxes to the right are the top species on the current
            generation, in the order chosen above.
          </p>
          <p>
            Click one of the boxes to see more information about that species
            (genes, neural network, etc.). Click a creature on the world to see
            its own state, or an empty cell to see its water and map objects.
            Choose <b>Top species</b> to compare the first species of the list.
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
              title={`Colour ${selectedSpecies.genome.getHexColor()}, from its genome`}
            >
              {speciesName(selectedSpecies.id)}
            </span>
            {genus !== "unknown" && <span>{GENUS_LABELS[genus]}</span>}
            {aliveCreatures > 0 ? (
              <span className="tabular-nums">
                {aliveCreatures} alive · {populationPercentage}%
              </span>
            ) : (
              <span className="bg-red px-1">Extinct</span>
            )}
            <span className="font-mono text-xs" title="Species id: its genome and the species it came from">
              {selectedSpecies.id}
            </span>
            <LogMarkButton kind="species" id={selectedSpecies.id} />
            {worldController && (
              <SendToLabButton
                key={selectedSpecies.id}
                genes={selectedSpecies.genome.genes}
                decoding={worldController.generations.geneDecoding}
                name={speciesName(selectedSpecies.id)}
                source={`Population, generation ${worldController.currentGen}`}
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
            <span>Creature #{selectedCreature.id}</span>
            <button
              className="px-1 hover:bg-grey-mid"
              aria-label="Clear the selected creature"
              title="Clear the selected creature"
              onClick={() => setSelectedCreature(null)}
            >
              ×
            </button>
          </div>
        )}
        {selectedCell && (
          <div className="flex items-center gap-2 border border-grey-mid p-2">
            <span>Cell ({selectedCell[0]}, {selectedCell[1]})</span>
            <button
              className="px-1 hover:bg-grey-mid"
              aria-label="Clear the selected cell"
              title="Clear the selected cell"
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
              aria-label="Network view"
              value={networkView}
              onChange={setNetworkView}
            >
              <Toggle value="live">Live values</Toggle>
              <Toggle value="structure">Structure</Toggle>
            </ToggleGroup>
          ) : (
            <p className="text-xs">
              Click a creature of this species on the world to see its live network values.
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

          <h4 className="mt-2 text-xl font-bold">What drives each action</h4>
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
            <strong>Genome size:</strong> {selectedSpecies.genome.genes.length}
          </div>
          {speciesBrain && <StaminaNote brain={speciesBrain} />}
          {speciesBrain && <BirthMassNote brain={speciesBrain} />}
          {speciesBrain && <DetectRadiusNote brain={speciesBrain} />}
          {speciesBrain && <OscillatorPeriodNote brain={speciesBrain} />}

          <div>
            <strong>Hexadecimal genome:</strong>
            <br />
            <CopyToClipboardTextarea value={selectedSpecies.genome.toHexadecimalString()} />
          </div>

          <div>
            <strong>Binary genome:</strong>
            <br />
            <CopyToClipboardTextarea value={selectedSpecies.genome.toBitString()} />
          </div>
        </>
      )}
    </div>
  );
}

const VIEWS: { value: PopulationView; label: string; unavailable: string }[] = [
  { value: "species", label: "Species stats", unavailable: "Select a species first" },
  { value: "creature", label: "Creature", unavailable: "Click a creature on the world first" },
  { value: "network", label: "Neural network", unavailable: "Select a species first" },
  { value: "genome", label: "Genome", unavailable: "Select a species first" },
  { value: "cell", label: "Cell", unavailable: "Click an empty cell on the world first" },
  { value: "top", label: "Top species", unavailable: "" },
];

// Chooses what the panel shows. An option with nothing to show is disabled
function ViewSelector({ view, available, onChange }: {
  view: PopulationView | null;
  available: Record<PopulationView, boolean>;
  onChange: (view: PopulationView) => void;
}) {
  return (
    <div role="group" aria-label="What to show" className="flex flex-wrap gap-1">
      {VIEWS.map(({ value, label, unavailable }) => {
        const isActive = view === value;
        const enabled = available[value];
        return (
          <button
            key={value}
            type="button"
            aria-pressed={isActive}
            disabled={!enabled}
            title={enabled ? undefined : unavailable}
            onClick={() => onChange(value)}
            className={classNames(
              "rounded-md border-2 px-2 py-2 text-sm !leading-none",
              isActive && "border-white bg-white text-grey-dark",
              !isActive && "border-grey-dark bg-grey-dark text-white",
              !isActive && enabled && "hover:border-white/50",
              !enabled && "cursor-not-allowed opacity-40"
            )}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

// The stamina is a gene but not a connection, so the network diagram does not draw it.
// Nothing is shown when the Stamina action is disabled
function StaminaNote({ brain }: { brain: CreatureBrain }) {
  if (!brain.actions.data.Stamina.enabled) return null;
  const [first, ...ignored] = brain.staminaGeneIndexes;
  return (
    <p className="text-xs">
      <strong>Stamina:</strong> {brain.stamina.toFixed(2)}
      {first === undefined
        ? " (no Stamina gene: STAMINA_DEFAULT)"
        : ` (gene ${first + 1} of ${brain.genome.genes.length}${ignored.length > 0
          ? `; ${ignored.length === 1 ? "gene" : "genes"} ${ignored.map((index) => index + 1).join(", ")} also drive Stamina and are ignored`
          : ""})`}
      . The brain runs in this share of the steps. Stamina genes are not part of the network.
    </p>
  );
}

// The DetectRadius gene is not a connection either. Nothing is shown when the DetectRadius action is disabled
function DetectRadiusNote({ brain }: { brain: CreatureBrain }) {
  if (!brain.actions.data.DetectRadius.enabled) return null;
  const [first, ...ignored] = brain.detectRadiusGeneIndexes;
  return (
    <p className="text-xs">
      <strong>Detect radius:</strong> {brain.detectRadius} of {brain.creature.generations.worldController.simData.constants.DETECT_RADIUS} cells (
      {first === undefined
        ? "no DetectRadius gene: DETECT_RADIUS"
        : `gene ${first + 1} of ${brain.genome.genes.length}${ignored.length > 0
          ? `; ${ignored.length === 1 ? "gene" : "genes"} ${ignored.map((index) => index + 1).join(", ")} also drive DetectRadius and are ignored`
          : ""}`}
      ). DetectRadius genes are not part of the network.
    </p>
  );
}

// The OscillatorPeriod gene is not a connection either. Nothing is shown when the OscillatorPeriod action is disabled
function OscillatorPeriodNote({ brain }: { brain: CreatureBrain }) {
  if (!brain.actions.data.OscillatorPeriod.enabled) return null;
  const [first, ...ignored] = brain.oscillatorPeriodGeneIndexes;
  return (
    <p className="text-xs">
      <strong>Oscillator period:</strong> {brain.oscillatorPeriod.toFixed(0)} steps (×{brain.oscillatorPeriodFactor.toFixed(2)} the usual 63
      {first === undefined
        ? "; no OscillatorPeriod gene"
        : `; gene ${first + 1} of ${brain.genome.genes.length}${ignored.length > 0
          ? `; ${ignored.length === 1 ? "gene" : "genes"} ${ignored.map((index) => index + 1).join(", ")} also drive OscillatorPeriod and are ignored`
          : ""}`}
      ). OscillatorPeriod genes are not part of the network.
    </p>
  );
}

// The BirthMass gene is not a connection either. Nothing is shown when the BirthMass action is disabled
function BirthMassNote({ brain }: { brain: CreatureBrain }) {
  if (!brain.actions.data.BirthMass.enabled) return null;
  const [first, ...ignored] = brain.birthMassGeneIndexes;
  return (
    <p className="text-xs">
      <strong>Birth mass:</strong> {brain.creature.massAtBirth.toFixed(2)} (×{brain.birthMassFactor.toFixed(2)} the birth mass of its genus, ± the birth variation
      {first === undefined
        ? "; no BirthMass gene"
        : `; gene ${first + 1} of ${brain.genome.genes.length}${ignored.length > 0
          ? `; ${ignored.length === 1 ? "gene" : "genes"} ${ignored.map((index) => index + 1).join(", ")} also drive BirthMass and are ignored`
          : ""}`}
      ). BirthMass genes are not part of the network.
    </p>
  );
}
