"use client";

import { useState } from "react";
import { FaCheck, FaClipboard, FaCode, FaLock, FaLockOpen, FaTimes, FaTrash } from "react-icons/fa";
import Button from "@/components/global/Button";
import NetworkInfluenceTable from "@/components/simulation/tabs/population/NetworkInfluenceTable";
import { computeInfluences } from "@/simulation/creature/brain/Helpers/networkInfluence";
import { initialNeuronOutput } from "@/simulation/creature/brain/buildNetwork";
import NetworkDiagram, { NETWORK_COLORS, NetworkLegend, formatWeight } from "@/components/simulation/tabs/population/NetworkDiagram";
import { GENUS_LABELS } from "@/components/simulation/tabs/population/genusLabels";
import { Gene } from "@/simulation/creature/brain/Genome";
import { ConnectionType } from "@/simulation/creature/brain/Connection";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import CreatureBrain, { OSCILLATOR_BASE_PERIOD } from "@/simulation/creature/brain/CreatureBrain";
import {
  EditorContext, Endpoint, GeneRow, MAX_WEIGHT, MIN_WEIGHT, addGene, addNeuron, addTraitGene, checkConnection, describeGenome,
  freeNeuronId, geneToHex, parseGenomeText, removeAction, removeGeneAt, removeNeuron, removeSensor, replaceGene,
  setGeneWeight, thinkCost, usedNeuronIds,
} from "@/simulation/creature/brain/genomeEditing";
import { SavedSimulationData } from "@/simulation/serialization/data/SavedSimulationData";
import { isAnimal } from "@/simulation/creature/genus";

const { SENSOR, ACTION, NEURON } = NeuronType;

interface Props {
  title: string;
  /** what identifies the genome in the keys of copied */
  copyKey: string;
  /** creatures that carry it, shown when above 0 */
  creatures?: number;
  speciesId?: string;
  genes: Gene[];
  context: EditorContext;
  /** the settings stamina, birth mass and the think cost are read with */
  controller: SavedSimulationData["worldControllerData"];
  /** DETECT_RADIUS, the largest radius a DetectRadius gene gives */
  maxDetectRadius: number;
  maxGenomeSize?: number;
  /** what Revert goes back to */
  revertTitle?: string;
  /** whose sensors and actions a pasted genome is read with */
  pasteSource?: string;
  /** rewrites a pasted genome for the decoding of the editor, when it is read with another one */
  translatePasted?: (genes: Gene[]) => Gene[];
  edited: boolean;
  canUndo: boolean;
  onChange: (genes: Gene[], tag?: string) => void;
  onUndo: () => void;
  onRevert: () => void;
  copied: string | null;
  onCopyHex: () => void;
  onCopyJson: () => void;
  /** the locked sensors and actions, by name; with onToggleLock, each sensor and action chip has a lock */
  locks?: { sensors: string[]; actions: string[] };
  onToggleLock?: (kind: "sensor" | "action", name: string) => void;
}

// endpoints in the selects: "s<id>" a sensor, "n<id>" a neuron, "a<id>" an action
const sourceKey = (c: ConnectionType) => `${c.sourceType === SENSOR ? "s" : "n"}${c.sourceId}`;
const sinkKey = (c: ConnectionType) => `${c.sinkType === ACTION ? "a" : "n"}${c.sinkId}`;
const parseSource = (key: string): Endpoint => ({ type: key[0] === "s" ? SENSOR : NEURON, id: Number(key.slice(1)) });
const parseSink = (key: string): Endpoint => ({ type: key[0] === "a" ? ACTION : NEURON, id: Number(key.slice(1)) });

const ROLE_LABELS: Record<GeneRow["role"], { text: string; title: string }> = {
  connection: { text: "used", title: "A connection of the brain" },
  pruned: { text: "pruned", title: "The engine deletes it when it builds the brain: its neuron has no way to an action" },
  stamina: { text: "stamina", title: "Drives the Stamina action: its weight gives the share of steps in which the brain runs" },
  birthMass: { text: "birth mass", title: "Drives the BirthMass action: its weight multiplies the birth mass of plants or animals, and makes an animal large from ANIMAL_LARGE_BIRTH_FACTOR" },
  detectRadius: { text: "detect radius", title: "Drives the DetectRadius action: its weight gives the radius of the searches, from 1 cell to DETECT_RADIUS" },
  oscillatorPeriod: { text: "oscillator period", title: "Drives the OscillatorPeriod action: its weight multiplies the period of the Oscillator sensor (about 63 steps), within OSCILLATOR_PERIOD_GENE_RANGE" },
};

// the genes of trait actions are not connections: they have no source and are only edited by their weight
const isTraitRole = (role: GeneRow["role"]) => role === "stamina" || role === "birthMass" || role === "detectRadius"
  || role === "oscillatorPeriod";
const TRAIT_ROLE_ACTIONS: Partial<Record<GeneRow["role"], string>> = {
  stamina: "Stamina", birthMass: "BirthMass", detectRadius: "DetectRadius", oscillatorPeriod: "OscillatorPeriod",
};

export default function GenomeEditor({
  title, copyKey, creatures = 0, speciesId, genes, context, controller, maxDetectRadius, maxGenomeSize,
  revertTitle = "Back to the first genes", pasteSource = "the scenario", translatePasted = (pasted) => pasted,
  edited, canUndo, onChange, onUndo, onRevert, copied, onCopyHex, onCopyJson, locks, onToggleLock,
}: Props) {
  const [message, setMessage] = useState<string | null>(null);
  const view = describeGenome(genes, context);
  const { counts, sensorLabels, actionLabels, traitIds } = context;

  const neuronIds = [...Array(counts.maxNeurons).keys()];
  const sensorOptions = sensorLabels.map((label, id) => ({ key: `s${id}`, label }));
  const neuronOptions = neuronIds.map((id) => ({ key: `n${id}`, label: `N${id}` }));
  // Stamina, BirthMass, DetectRadius and OscillatorPeriod are not connections: their genes are only edited by their weight
  const actionOptions = actionLabels.map((label, id) => ({ key: `a${id}`, label }))
    .filter((_, id) => id !== traitIds.Stamina && id !== traitIds.BirthMass && id !== traitIds.DetectRadius
      && id !== traitIds.OscillatorPeriod);
  const canUseSensors = sensorOptions.length > 0;
  const canUseActions = actionOptions.length > 0;

  const change = (next: Gene[] | null, tag?: string) => {
    if (next === null) {
      setMessage("A genome needs at least one gene: that would delete all of them.");
      return;
    }
    setMessage(null);
    onChange(next, tag);
  };

  const changeConnection = (row: GeneRow, changes: Partial<ConnectionType>) => {
    const connection = { ...row.connection, ...changes };
    const problem = checkConnection(connection, context);
    if (problem) return setMessage(problem);
    change(replaceGene(genes, row.index, connection));
  };

  // the parts of the brain, from every gene (also the pruned ones), to delete them at once
  const usedSensors = new Set<number>();
  const usedActions = new Set<number>();
  for (const { connection, role } of view.rows) {
    if (isTraitRole(role)) continue;
    if (connection.sourceType === SENSOR) usedSensors.add(connection.sourceId);
    if (connection.sinkType === ACTION) usedActions.add(connection.sinkId);
  }
  const usedNeurons = usedNeuronIds(genes, context);

  const staminaRows = view.rows.filter((row) => row.role === "stamina");
  const stamina = traitIds.Stamina >= 0
    ? CreatureBrain.staminaFromWeight(view.built.traits.Stamina.weight, controller)
    : undefined;
  const birthMassRows = view.rows.filter((row) => row.role === "birthMass");
  const birthMassFactor = traitIds.BirthMass >= 0
    ? CreatureBrain.birthMassFactorFromWeight(view.built.traits.BirthMass.weight, controller)
    : undefined;
  const detectRadiusRows = view.rows.filter((row) => row.role === "detectRadius");
  const detectRadius = traitIds.DetectRadius >= 0
    ? CreatureBrain.detectRadiusFromWeight(view.built.traits.DetectRadius.weight, maxDetectRadius)
    : undefined;
  const oscillatorPeriodRows = view.rows.filter((row) => row.role === "oscillatorPeriod");
  const oscillatorPeriod = traitIds.OscillatorPeriod >= 0
    ? OSCILLATOR_BASE_PERIOD * CreatureBrain.oscillatorPeriodFactorFromWeight(view.built.traits.OscillatorPeriod.weight, controller)
    : undefined;
  const genusBirthMass = isAnimal(view.genus) ? controller.MASS_AT_BIRTH_ATTACK_PLANT : controller.MASS_AT_BIRTH_PLANT;
  const pruned = view.rows.filter((row) => row.role === "pruned").length;
  const cost = thinkCost(view.built, context, controller);

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-lg font-bold">
            {title}
            {edited && <span className="ml-2 rounded bg-blue px-1 text-sm">edited</span>}
          </h2>
          <Button
            variant="grey"
            icon={copied === `hex:${copyKey}` ? <FaCheck className="inline-block" /> : <FaClipboard className="inline-block" />}
            onClick={onCopyHex}
            title="Copy the genes in hexadecimal, as the app copies them"
          >
            Copy genome
          </Button>
          <Button
            variant="grey"
            icon={copied === `json:${copyKey}` ? <FaCheck className="inline-block" /> : <FaCode className="inline-block" />}
            onClick={onCopyJson}
            title="Copy as JSON: an entry of the species of generation 1, for a scenario file"
          >
            Copy JSON
          </Button>
          <Button variant="grey" onClick={onUndo} disabled={!canUndo}>Undo</Button>
          <Button variant="danger" onClick={onRevert} disabled={!edited} title={revertTitle}>Revert</Button>
        </div>
        <p className="text-sm tabular-nums">
          {creatures > 0 && `${creatures} creatures · `}
          {GENUS_LABELS[view.genus]} · {genes.length} genes
          {maxGenomeSize !== undefined && genes.length > maxGenomeSize && (
            <span className="ml-1 bg-red px-1">more than Max genome size ({maxGenomeSize})</span>
          )}
          {" "}· {view.built.network.connections.length} connections, {view.built.network.neurons.length} neurons
          {pruned > 0 && ` · ${pruned} pruned gene${pruned === 1 ? "" : "s"}`}
          {stamina !== undefined && ` · stamina ${stamina.toFixed(2)}`}
          {birthMassFactor !== undefined && ` · birth mass ${(genusBirthMass * birthMassFactor).toPrecision(3)} (×${birthMassFactor.toFixed(2)})`}
          {detectRadius !== undefined && ` · detect radius ${detectRadius} of ${CreatureBrain.maxDetectRadius(maxDetectRadius)}`}
          {oscillatorPeriod !== undefined && ` · oscillator period ${oscillatorPeriod.toFixed(0)} steps`}
          {cost > 0 && ` · think cost ${cost.toPrecision(3)} per step`}
          {speciesId && <span className="ml-2 font-mono text-xs" title="Species id in the file">{speciesId}</span>}
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="font-bold">Brain</h3>
        {/* at most the 640 units of its drawing, so its labels are the size of the text around it */}
        <div className="w-full max-w-[640px]">
          <NetworkDiagram
            network={view.built.network}
            sensorLabels={sensorLabels}
            actionLabels={actionLabels}
            neuronLabels={view.neuronLabels}
          />
        </div>
        <NetworkLegend />
        <p className="text-xs">
          As the simulation builds it: pruned genes are left out and trait genes (Stamina, BirthMass, DetectRadius, OscillatorPeriod) are not drawn. Neurons keep their
          number in the genes, so the diagram and the table below use the same names.
        </p>
      </section>

      {view.built.network.connections.length > 0 && (
        <section className="flex max-w-[640px] flex-col gap-2">
          <h3 className="font-bold">What drives each action</h3>
          <p className="text-xs">
            The same table as in the Population tab. The gene table below shows <b>weights</b>; this one shows
            <b> effects</b>: the weight times what reaches the connection. A sensor counts per unit of its value, and
            a constant neuron (no inputs) always gives {initialNeuronOutput}, so its effect is half its weight.
          </p>
          <NetworkInfluenceTable
            influences={computeInfluences(view.built.network, initialNeuronOutput)}
            sensorLabels={sensorLabels}
            actionLabels={actionLabels}
            neuronLabels={view.neuronLabels}
          />
        </section>
      )}

      {message && <p role="alert" className="bg-red p-2 text-sm">{message}</p>}

      <section className="flex flex-col gap-2">
        <h3 className="font-bold">Parts</h3>
        <p className="text-xs">
          Removing a part deletes every gene that connects it.
          {onToggleLock && " A locked sensor or action is never taken from the genome by a mutation: the species and its descendants keep at least one gene of it."}
        </p>
        <div className="flex flex-wrap gap-1 text-sm">
          {Array.from(usedSensors).sort((a, b) => a - b).map((id) => {
            const name = context.sensors.enabledSensors[id];
            return (
              <PartChip key={`s${id}`} kind="sensor" label={sensorLabels[id]} onRemove={() => change(removeSensor(genes, context, id))}
                locked={locks?.sensors.includes(name)} onToggleLock={onToggleLock && (() => onToggleLock("sensor", name))} />
            );
          })}
          {usedNeurons.map((id) => (
            <PartChip key={`n${id}`} kind="neuron" label={`N${id}`} onRemove={() => change(removeNeuron(genes, context, id))} />
          ))}
          {Array.from(usedActions).sort((a, b) => a - b).map((id) => {
            const name = context.actions.enabledActions[id];
            return (
              <PartChip key={`a${id}`} kind="action" label={actionLabels[id]} onRemove={() => change(removeAction(genes, context, id))}
                locked={locks?.actions.includes(name)} onToggleLock={onToggleLock && (() => onToggleLock("action", name))} />
            );
          })}
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="font-bold">Genes</h3>
        {/* relative: the sr-only header is absolute and would widen the page from outside the scroll box */}
        <div className="relative overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left">
                <th className="p-1">#</th>
                <th className="p-1">From</th>
                <th className="p-1">To</th>
                <th className="p-1">Weight</th>
                <th className="p-1">Role</th>
                <th className="p-1">Gene</th>
                <th className="p-1"><span className="sr-only">Delete</span></th>
              </tr>
            </thead>
            <tbody>
              {view.rows.map((row) => (
                <tr key={row.index} className={row.role === "pruned" ? "opacity-60" : undefined}>
                  <td className="p-1 tabular-nums">{row.index + 1}</td>
                  <td className="p-1">
                    {isTraitRole(row.role) ? "—" : (
                      <EndpointSelect
                        label={`From, gene ${row.index + 1}`}
                        value={sourceKey(row.connection)}
                        groups={[["Sensors", sensorOptions], ["Neurons", neuronOptions]]}
                        onChange={(key) => {
                          const source = parseSource(key);
                          changeConnection(row, { sourceType: source.type, sourceId: source.id });
                        }}
                      />
                    )}
                  </td>
                  <td className="p-1">
                    {TRAIT_ROLE_ACTIONS[row.role] ?? (
                      <EndpointSelect
                        label={`To, gene ${row.index + 1}`}
                        value={sinkKey(row.connection)}
                        groups={[["Neurons", neuronOptions], ["Actions", actionOptions]]}
                        onChange={(key) => {
                          const sink = parseSink(key);
                          changeConnection(row, { sinkType: sink.type, sinkId: sink.id });
                        }}
                      />
                    )}
                  </td>
                  <td className="p-1">
                    <WeightInput
                      label={`Weight, gene ${row.index + 1}`}
                      value={row.connection.weight}
                      onChange={(weight) => change(setGeneWeight(genes, row.index, weight), `weight:${row.index}`)}
                    />
                  </td>
                  <td className="p-1">
                    <span
                      className={row.role === "connection" ? "" : "italic"}
                      title={ROLE_LABELS[row.role].title}
                    >
                      {ROLE_LABELS[row.role].text}
                      {row.role === "stamina" && staminaRows[0] !== row && " (ignored)"}
                      {row.role === "birthMass" && birthMassRows[0] !== row && " (ignored)"}
                      {row.role === "detectRadius" && detectRadiusRows[0] !== row && " (ignored)"}
                      {row.role === "oscillatorPeriod" && oscillatorPeriodRows[0] !== row && " (ignored)"}
                    </span>
                  </td>
                  <td className="p-1 font-mono text-xs">{geneToHex(row.gene)}</td>
                  <td className="p-1">
                    <Button
                      variant="dark"
                      icon={<FaTrash className="inline-block" />}
                      aria-label={`Delete gene ${row.index + 1}`}
                      title="Delete this gene"
                      onClick={() => change(removeGeneAt(genes, context, row.index))}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {((traitIds.Stamina >= 0 && staminaRows.length === 0) || (traitIds.BirthMass >= 0 && birthMassRows.length === 0)
            || (traitIds.DetectRadius >= 0 && detectRadiusRows.length === 0)
            || (traitIds.OscillatorPeriod >= 0 && oscillatorPeriodRows.length === 0)) && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {traitIds.Stamina >= 0 && staminaRows.length === 0 && (
              <Button
                variant="primary"
                title="Add the Stamina gene with weight 0 (stamina 0.5); then edit its weight in the table"
                onClick={() => change(addTraitGene(genes, context, "Stamina"))}
              >
                Add Stamina gene
              </Button>
            )}
            {traitIds.BirthMass >= 0 && birthMassRows.length === 0 && (
              <Button
                variant="primary"
                title="Add the BirthMass gene with weight 0 (the birth mass of plants or animals); then edit its weight in the table"
                onClick={() => change(addTraitGene(genes, context, "BirthMass"))}
              >
                Add BirthMass gene
              </Button>
            )}
            {traitIds.DetectRadius >= 0 && detectRadiusRows.length === 0 && (
              <Button
                variant="primary"
                title="Add the DetectRadius gene with the radius DETECT_RADIUS, the one it has without the gene; then edit its weight in the table"
                onClick={() => change(addTraitGene(genes, context, "DetectRadius",
                  CreatureBrain.detectRadiusWeight(maxDetectRadius, maxDetectRadius)))}
              >
                Add DetectRadius gene
              </Button>
            )}
            {traitIds.OscillatorPeriod >= 0 && oscillatorPeriodRows.length === 0 && (
              <Button
                variant="primary"
                title="Add the OscillatorPeriod gene with weight 0 (the usual period, about 63 steps); then edit its weight in the table"
                onClick={() => change(addTraitGene(genes, context, "OscillatorPeriod"))}
              >
                Add OscillatorPeriod gene
              </Button>
            )}
            <span className="text-xs">Without it, the simulation adds one when the creatures are born.</span>
          </div>
        )}
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <AddConnection
          sourceGroups={[["Sensors", sensorOptions], ["Neurons", neuronOptions]]}
          sinkGroups={[["Neurons", neuronOptions], ["Actions", actionOptions]]}
          defaultSource={canUseSensors ? "s0" : "n0"}
          defaultSink={canUseActions ? actionOptions[0].key : "n0"}
          onAdd={(source, sink, weight) => {
            const connection = { sourceType: source.type, sourceId: source.id, sinkType: sink.type, sinkId: sink.id, weight };
            const problem = checkConnection(connection, context);
            if (problem) return setMessage(problem);
            change(addGene(genes, connection));
          }}
        />
        <AddNeuron
          freeNeuron={freeNeuronId(genes, context)}
          sourceGroups={[["Sensors", sensorOptions], ["Neurons", neuronOptions]]}
          sinkGroups={[["Actions", actionOptions], ["Neurons", neuronOptions]]}
          defaultSource={canUseSensors ? "s0" : "n0"}
          defaultSink={canUseActions ? actionOptions[0].key : "n0"}
          onAdd={(source, sink, weightIn, weightOut) => {
            const result = addNeuron(genes, context, source, sink, weightIn, weightOut);
            if (!result) return setMessage("Every neuron number below Max neurons is used.");
            change(result.genes);
          }}
        />
      </div>

      <PasteGenome source={pasteSource} onReplace={(text) => {
        try {
          change(translatePasted(parseGenomeText(text)));
        } catch (err) {
          setMessage(`Could not read the genome: ${err instanceof Error ? err.message : String(err)}`);
        }
      }} />
    </div>
  );
}

const PART_COLORS = { sensor: NETWORK_COLORS.sensor, neuron: NETWORK_COLORS.neuron, action: NETWORK_COLORS.action };

function PartChip({ kind, label, onRemove, locked = false, onToggleLock }: {
  kind: keyof typeof PART_COLORS; label: string; onRemove: () => void; locked?: boolean; onToggleLock?: () => void;
}) {
  return (
    <span
      className={`flex items-center gap-1 rounded px-2 py-0.5 ${locked ? "border-2 font-bold" : "border"}`}
      style={{ borderColor: PART_COLORS[kind] }}
    >
      {onToggleLock && (
        <button
          type="button"
          aria-label={`Lock ${kind} ${label}`}
          aria-pressed={locked}
          title={locked
            ? `${label} is locked: mutations never take its last gene. Click to unlock it`
            : `Lock ${label}: mutations will never take its last gene`}
          onClick={onToggleLock}
          className={locked ? "" : "opacity-50 hover:opacity-100"}
        >
          {locked ? <FaLock className="inline-block" /> : <FaLockOpen className="inline-block" />}
        </button>
      )}
      {label}
      <button type="button" aria-label={`Remove ${kind} ${label}`} title={`Remove ${label}: delete its genes`} onClick={onRemove}>
        <FaTimes className="inline-block" />
      </button>
    </span>
  );
}

type OptionGroup = [string, { key: string; label: string }[]];

function EndpointSelect({ label, value, groups, onChange }: {
  label: string;
  value: string;
  groups: OptionGroup[];
  onChange: (key: string) => void;
}) {
  return (
    <select aria-label={label} className="max-w-48 bg-grey-mid p-1" value={value} onChange={(e) => onChange(e.target.value)}>
      {groups.filter(([, options]) => options.length > 0).map(([name, options]) => (
        <optgroup key={name} label={name}>
          {options.map(({ key, label: text }) => <option key={key} value={key}>{text}</option>)}
        </optgroup>
      ))}
    </select>
  );
}

// a slider and a number field; the gene keeps the weight in steps of 1/8192
function WeightInput({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  const [text, setText] = useState<string | null>(null);
  return (
    <div className="flex items-center gap-2">
      <input
        type="range"
        aria-label={label}
        min={MIN_WEIGHT}
        max={MAX_WEIGHT}
        step={0.01}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-24"
        style={{ accentColor: value >= 0 ? NETWORK_COLORS.positive : NETWORK_COLORS.negative }}
      />
      <input
        type="number"
        aria-label={label}
        className="w-20 bg-grey-mid p-1 tabular-nums"
        min={MIN_WEIGHT}
        max={4}
        step={0.01}
        value={text ?? value.toFixed(3)}
        onFocus={() => setText(value.toFixed(3))}
        onChange={(e) => {
          setText(e.target.value);
          const parsed = Number(e.target.value);
          if (e.target.value.trim() !== "" && Number.isFinite(parsed)) onChange(parsed);
        }}
        onBlur={() => setText(null)}
        title={formatWeight(value)}
      />
    </div>
  );
}

function WeightField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label className="flex flex-col text-sm">
      {label}
      <input
        type="number"
        className="w-24 bg-grey-mid p-1"
        min={MIN_WEIGHT}
        max={4}
        step={0.1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

function AddConnection({ sourceGroups, sinkGroups, defaultSource, defaultSink, onAdd }: {
  sourceGroups: OptionGroup[];
  sinkGroups: OptionGroup[];
  defaultSource: string;
  defaultSink: string;
  onAdd: (source: Endpoint, sink: Endpoint, weight: number) => void;
}) {
  const [source, setSource] = useState(defaultSource);
  const [sink, setSink] = useState(defaultSink);
  const [weight, setWeight] = useState(1);
  return (
    <section className="flex flex-col gap-2 border border-grey-mid p-3">
      <h3 className="font-bold">Add a connection</h3>
      <p className="text-xs">Adds one gene. A new sensor or action is added by connecting it.</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col text-sm">From<EndpointSelect label="From" value={source} groups={sourceGroups} onChange={setSource} /></label>
        <label className="flex flex-col text-sm">To<EndpointSelect label="To" value={sink} groups={sinkGroups} onChange={setSink} /></label>
        <WeightField label="Weight" value={weight} onChange={setWeight} />
        <Button variant="primary" onClick={() => onAdd(parseSource(source), parseSink(sink), weight)}>Add</Button>
      </div>
    </section>
  );
}

function AddNeuron({ freeNeuron, sourceGroups, sinkGroups, defaultSource, defaultSink, onAdd }: {
  freeNeuron: number;
  sourceGroups: OptionGroup[];
  sinkGroups: OptionGroup[];
  defaultSource: string;
  defaultSink: string;
  onAdd: (source: Endpoint, sink: Endpoint, weightIn: number, weightOut: number) => void;
}) {
  const [source, setSource] = useState(defaultSource);
  const [sink, setSink] = useState(defaultSink);
  const [weightIn, setWeightIn] = useState(1);
  const [weightOut, setWeightOut] = useState(1);
  return (
    <section className="flex flex-col gap-2 border border-grey-mid p-3">
      <h3 className="font-bold">Add a neuron</h3>
      <p className="text-xs">
        {freeNeuron < 0
          ? "Every neuron number below Max neurons is used."
          : `Adds neuron N${freeNeuron} with two genes: from → N${freeNeuron} and N${freeNeuron} → to.`}
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col text-sm">From<EndpointSelect label="Neuron input" value={source} groups={sourceGroups} onChange={setSource} /></label>
        <WeightField label="Weight in" value={weightIn} onChange={setWeightIn} />
        <label className="flex flex-col text-sm">To<EndpointSelect label="Neuron output" value={sink} groups={sinkGroups} onChange={setSink} /></label>
        <WeightField label="Weight out" value={weightOut} onChange={setWeightOut} />
        <Button variant="primary" disabled={freeNeuron < 0} onClick={() => onAdd(parseSource(source), parseSink(sink), weightIn, weightOut)}>
          Add
        </Button>
      </div>
    </section>
  );
}

function PasteGenome({ source, onReplace }: { source: string; onReplace: (text: string) => void }) {
  const [text, setText] = useState("");
  return (
    <section className="flex flex-col gap-2 border border-grey-mid p-3">
      <h3 className="font-bold">Replace the genes</h3>
      <p className="text-xs">
        Paste a genome copied from the app or from this page: genes in hexadecimal, a JSON list of numbers, or a
        JSON entry with <code>genome</code>. It is read with the sensors and actions of {source}.
      </p>
      <textarea
        aria-label="Genome to paste"
        className="min-h-16 bg-grey-mid p-1 font-mono text-xs"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div>
        <Button variant="grey" disabled={text.trim() === ""} onClick={() => onReplace(text)}>Replace genes</Button>
      </div>
    </section>
  );
}
