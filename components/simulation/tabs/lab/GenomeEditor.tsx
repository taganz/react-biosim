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
import { useT } from "@/components/i18n/useLang";
import { Words } from "@/components/i18n/lang";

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

const ROLE_LABELS: Record<GeneRow["role"], { text: Words; title: Words }> = {
  connection: { text: { en: "used", es: "usado", ca: "usat" }, title: { en: "A connection of the brain", es: "Una conexión del cerebro", ca: "Una connexió del cervell" } },
  pruned: {
    text: { en: "pruned", es: "podado", ca: "podat" },
    title: { en: "The engine deletes it when it builds the brain: its neuron has no way to an action", es: "El motor lo borra al construir el cerebro: su neurona no tiene camino hasta una acción", ca: "El motor l'esborra en construir el cervell: la seva neurona no té camí fins a una acció" },
  },
  stamina: {
    text: { en: "stamina", es: "resistencia", ca: "resistència" },
    title: { en: "Drives the Stamina action: its weight gives the share of steps in which the brain runs", es: "Controla la acción Stamina: su peso da la parte de pasos en que funciona el cerebro", ca: "Controla l'acció Stamina: el seu pes dona la part de passos en què funciona el cervell" },
  },
  birthMass: {
    text: { en: "birth mass", es: "masa al nacer", ca: "massa en néixer" },
    title: { en: "Drives the BirthMass action: its weight multiplies the birth mass of plants or animals, and makes an animal large from ANIMAL_LARGE_BIRTH_FACTOR", es: "Controla la acción BirthMass: su peso multiplica la masa al nacer de plantas o animales, y hace grande a un animal a partir de ANIMAL_LARGE_BIRTH_FACTOR", ca: "Controla l'acció BirthMass: el seu pes multiplica la massa en néixer de plantes o animals, i fa gran un animal a partir d'ANIMAL_LARGE_BIRTH_FACTOR" },
  },
  detectRadius: {
    text: { en: "detect radius", es: "radio de detección", ca: "radi de detecció" },
    title: { en: "Drives the DetectRadius action: its weight gives the radius of the searches, from 1 cell to DETECT_RADIUS", es: "Controla la acción DetectRadius: su peso da el radio de las búsquedas, de 1 celda a DETECT_RADIUS", ca: "Controla l'acció DetectRadius: el seu pes dona el radi de les cerques, d'1 cel·la a DETECT_RADIUS" },
  },
  oscillatorPeriod: {
    text: { en: "oscillator period", es: "periodo del oscilador", ca: "període de l'oscil·lador" },
    title: { en: "Drives the OscillatorPeriod action: its weight multiplies the period of the Oscillator sensor (about 63 steps), within OSCILLATOR_PERIOD_GENE_RANGE", es: "Controla la acción OscillatorPeriod: su peso multiplica el periodo del sensor Oscillator (unos 63 pasos), dentro de OSCILLATOR_PERIOD_GENE_RANGE", ca: "Controla l'acció OscillatorPeriod: el seu pes multiplica el període del sensor Oscillator (uns 63 passos), dins d'OSCILLATOR_PERIOD_GENE_RANGE" },
  },
};

// the genes of trait actions are not connections: they have no source and are only edited by their weight
const isTraitRole = (role: GeneRow["role"]) => role === "stamina" || role === "birthMass" || role === "detectRadius"
  || role === "oscillatorPeriod";
const TRAIT_ROLE_ACTIONS: Partial<Record<GeneRow["role"], string>> = {
  stamina: "Stamina", birthMass: "BirthMass", detectRadius: "DetectRadius", oscillatorPeriod: "OscillatorPeriod",
};

export default function GenomeEditor({
  title, copyKey, creatures = 0, speciesId, genes, context, controller, maxDetectRadius, maxGenomeSize,
  revertTitle, pasteSource, translatePasted = (pasted) => pasted,
  edited, canUndo, onChange, onUndo, onRevert, copied, onCopyHex, onCopyJson, locks, onToggleLock,
}: Props) {
  const t = useT();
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
  const sourceGroups: OptionGroup[] = [[t({ en: "Sensors", es: "Sensores", ca: "Sensors" }), sensorOptions], [t({ en: "Neurons", es: "Neuronas", ca: "Neurones" }), neuronOptions]];
  const sinkGroups: OptionGroup[] = [[t({ en: "Neurons", es: "Neuronas", ca: "Neurones" }), neuronOptions], [t({ en: "Actions", es: "Acciones", ca: "Accions" }), actionOptions]];

  const change = (next: Gene[] | null, tag?: string) => {
    if (next === null) {
      setMessage(t({ en: "A genome needs at least one gene: that would delete all of them.", es: "Un genoma necesita al menos un gen: eso los borraría todos.", ca: "Un genoma necessita almenys un gen: això els esborraria tots." }));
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
            {edited && <span className="ml-2 rounded bg-blue px-1 text-sm">{t({ en: "edited", es: "editado", ca: "editat" })}</span>}
          </h2>
          <Button
            variant="grey"
            icon={copied === `hex:${copyKey}` ? <FaCheck className="inline-block" /> : <FaClipboard className="inline-block" />}
            onClick={onCopyHex}
            title={t({ en: "Copy the genes in hexadecimal, as the app copies them", es: "Copiar los genes en hexadecimal, como los copia la aplicación", ca: "Copia els gens en hexadecimal, com els copia l'aplicació" })}
          >
            {t({ en: "Copy genome", es: "Copiar genoma", ca: "Copia el genoma" })}
          </Button>
          <Button
            variant="grey"
            icon={copied === `json:${copyKey}` ? <FaCheck className="inline-block" /> : <FaCode className="inline-block" />}
            onClick={onCopyJson}
            title={t({ en: "Copy as JSON: an entry of the species of generation 1, for a scenario file", es: "Copiar como JSON: una entrada de las especies de la generación 1, para un archivo de escenario", ca: "Copia com a JSON: una entrada de les espècies de la generació 1, per a un fitxer d'escenari" })}
          >
            {t({ en: "Copy JSON", es: "Copiar JSON", ca: "Copia el JSON" })}
          </Button>
          <Button variant="grey" onClick={onUndo} disabled={!canUndo}>{t({ en: "Undo", es: "Deshacer", ca: "Desfés" })}</Button>
          <Button
            variant="danger"
            onClick={onRevert}
            disabled={!edited}
            title={revertTitle ?? t({ en: "Back to the first genes", es: "Volver a los primeros genes", ca: "Torna als primers gens" })}
          >
            {t({ en: "Revert", es: "Revertir", ca: "Reverteix" })}
          </Button>
        </div>
        <p className="text-sm tabular-nums">
          {creatures > 0 && t({ en: "{count} creatures · ", es: "{count} criaturas · ", ca: "{count} criatures · " }, { count: creatures })}
          {t(GENUS_LABELS[view.genus])} · {t({ en: "{count} genes", es: "{count} genes", ca: "{count} gens" }, { count: genes.length })}
          {maxGenomeSize !== undefined && genes.length > maxGenomeSize && (
            <span className="ml-1 bg-red px-1">
              {t({ en: "more than Max genome size ({max})", es: "más que Tamaño máximo del genoma ({max})", ca: "més que Mida màxima del genoma ({max})" }, { max: maxGenomeSize })}
            </span>
          )}
          {" · "}
          {t({ en: "{connections} connections, {neurons} neurons", es: "{connections} conexiones, {neurons} neuronas", ca: "{connections} connexions, {neurons} neurones" }, { connections: view.built.network.connections.length, neurons: view.built.network.neurons.length })}
          {pruned > 0 && t({ en: " · {count} pruned genes", es: " · {count} genes podados", ca: " · {count} gens podats" }, { count: pruned })}
          {stamina !== undefined && t({ en: " · stamina {value}", es: " · resistencia {value}", ca: " · resistència {value}" }, { value: stamina.toFixed(2) })}
          {birthMassFactor !== undefined && t({ en: " · birth mass {mass} (×{factor})", es: " · masa al nacer {mass} (×{factor})", ca: " · massa en néixer {mass} (×{factor})" }, { mass: (genusBirthMass * birthMassFactor).toPrecision(3), factor: birthMassFactor.toFixed(2) })}
          {detectRadius !== undefined && t({ en: " · detect radius {radius} of {max}", es: " · radio de detección {radius} de {max}", ca: " · radi de detecció {radius} de {max}" }, { radius: detectRadius, max: CreatureBrain.maxDetectRadius(maxDetectRadius) })}
          {oscillatorPeriod !== undefined && t({ en: " · oscillator period {steps} steps", es: " · periodo del oscilador {steps} pasos", ca: " · període de l'oscil·lador {steps} passos" }, { steps: oscillatorPeriod.toFixed(0) })}
          {cost > 0 && t({ en: " · think cost {cost} per step", es: " · coste de pensar {cost} por paso", ca: " · cost de pensar {cost} per pas" }, { cost: cost.toPrecision(3) })}
          {speciesId && (
            <span className="ml-2 font-mono text-xs" title={t({ en: "Species id in the file", es: "Id de la especie en el archivo", ca: "Id de l'espècie al fitxer" })}>{speciesId}</span>
          )}
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="font-bold">{t({ en: "Brain", es: "Cerebro", ca: "Cervell" })}</h3>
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
          {t({ en: "As the simulation builds it: pruned genes are left out and trait genes (Stamina, BirthMass, DetectRadius, OscillatorPeriod) are not drawn. Neurons keep their number in the genes, so the diagram and the table below use the same names.", es: "Tal como lo construye la simulación: los genes podados se omiten y los genes de rasgo (Stamina, BirthMass, DetectRadius, OscillatorPeriod) no se dibujan. Las neuronas conservan su número en los genes, así que el diagrama y la tabla de abajo usan los mismos nombres.", ca: "Tal com el construeix la simulació: els gens podats s'ometen i els gens de tret (Stamina, BirthMass, DetectRadius, OscillatorPeriod) no es dibuixen. Les neurones conserven el seu número als gens, així que el diagrama i la taula de sota fan servir els mateixos noms." })}
        </p>
      </section>

      {view.built.network.connections.length > 0 && (
        <section className="flex max-w-[640px] flex-col gap-2">
          <h3 className="font-bold">{t({ en: "What drives each action", es: "Qué impulsa cada acción", ca: "Què impulsa cada acció" })}</h3>
          <p className="text-xs">
            {t({ en: "The same table as in the Population tab. The gene table below shows weights; this one shows effects: the weight times what reaches the connection. A sensor counts per unit of its value, and a constant neuron (no inputs) always gives {output}, so its effect is half its weight.", es: "La misma tabla que en la pestaña Población. La tabla de genes de abajo muestra pesos; esta muestra efectos: el peso por lo que llega a la conexión. Un sensor cuenta por unidad de su valor, y una neurona constante (sin entradas) siempre da {output}, así que su efecto es la mitad de su peso.", ca: "La mateixa taula que a la pestanya Població. La taula de gens de sota mostra pesos; aquesta mostra efectes: el pes pel que arriba a la connexió. Un sensor compta per unitat del seu valor, i una neurona constant (sense entrades) sempre dona {output}, així que el seu efecte és la meitat del seu pes." }, { output: initialNeuronOutput })}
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
        <h3 className="font-bold">{t({ en: "Parts", es: "Partes", ca: "Parts" })}</h3>
        <p className="text-xs">
          {t({ en: "Removing a part deletes every gene that connects it.", es: "Quitar una parte borra todos los genes que la conectan.", ca: "Treure una part esborra tots els gens que la connecten." })}
          {onToggleLock && t({ en: " A locked sensor or action is never taken from the genome by a mutation: the species and its descendants keep at least one gene of it.", es: " Una mutación nunca quita del genoma un sensor o acción bloqueado: la especie y sus descendientes conservan al menos un gen suyo.", ca: " Una mutació mai no treu del genoma un sensor o acció bloquejat: l'espècie i els seus descendents en conserven almenys un gen." })}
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
        <h3 className="font-bold">{t({ en: "Genes", es: "Genes", ca: "Gens" })}</h3>
        {/* relative: the sr-only header is absolute and would widen the page from outside the scroll box */}
        <div className="relative overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left">
                <th className="p-1">#</th>
                <th className="p-1">{t({ en: "From", es: "Desde", ca: "Des de" })}</th>
                <th className="p-1">{t({ en: "To", es: "Hacia", ca: "Cap a" })}</th>
                <th className="p-1">{t({ en: "Weight", es: "Peso", ca: "Pes" })}</th>
                <th className="p-1">{t({ en: "Role", es: "Papel", ca: "Paper" })}</th>
                <th className="p-1">{t({ en: "Gene", es: "Gen", ca: "Gen" })}</th>
                <th className="p-1"><span className="sr-only">{t({ en: "Delete", es: "Borrar", ca: "Esborra" })}</span></th>
              </tr>
            </thead>
            <tbody>
              {view.rows.map((row) => (
                <tr key={row.index} className={row.role === "pruned" ? "opacity-60" : undefined}>
                  <td className="p-1 tabular-nums">{row.index + 1}</td>
                  <td className="p-1">
                    {isTraitRole(row.role) ? "—" : (
                      <EndpointSelect
                        label={t({ en: "From, gene {n}", es: "Desde, gen {n}", ca: "Des de, gen {n}" }, { n: row.index + 1 })}
                        value={sourceKey(row.connection)}
                        groups={sourceGroups}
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
                        label={t({ en: "To, gene {n}", es: "Hacia, gen {n}", ca: "Cap a, gen {n}" }, { n: row.index + 1 })}
                        value={sinkKey(row.connection)}
                        groups={sinkGroups}
                        onChange={(key) => {
                          const sink = parseSink(key);
                          changeConnection(row, { sinkType: sink.type, sinkId: sink.id });
                        }}
                      />
                    )}
                  </td>
                  <td className="p-1">
                    <WeightInput
                      label={t({ en: "Weight, gene {n}", es: "Peso, gen {n}", ca: "Pes, gen {n}" }, { n: row.index + 1 })}
                      value={row.connection.weight}
                      onChange={(weight) => change(setGeneWeight(genes, row.index, weight), `weight:${row.index}`)}
                    />
                  </td>
                  <td className="p-1">
                    <span
                      className={row.role === "connection" ? "" : "italic"}
                      title={t(ROLE_LABELS[row.role].title)}
                    >
                      {t(ROLE_LABELS[row.role].text)}
                      {((row.role === "stamina" && staminaRows[0] !== row)
                        || (row.role === "birthMass" && birthMassRows[0] !== row)
                        || (row.role === "detectRadius" && detectRadiusRows[0] !== row)
                        || (row.role === "oscillatorPeriod" && oscillatorPeriodRows[0] !== row))
                        && t({ en: " (ignored)", es: " (ignorado)", ca: " (ignorat)" })}
                    </span>
                  </td>
                  <td className="p-1 font-mono text-xs">{geneToHex(row.gene)}</td>
                  <td className="p-1">
                    <Button
                      variant="dark"
                      icon={<FaTrash className="inline-block" />}
                      aria-label={t({ en: "Delete gene {n}", es: "Borrar gen {n}", ca: "Esborra el gen {n}" }, { n: row.index + 1 })}
                      title={t({ en: "Delete this gene", es: "Borrar este gen", ca: "Esborra aquest gen" })}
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
                title={t({ en: "Add the Stamina gene with weight 0 (stamina 0.5); then edit its weight in the table", es: "Añadir el gen Stamina con peso 0 (resistencia 0,5); luego edita su peso en la tabla", ca: "Afegeix el gen Stamina amb pes 0 (resistència 0,5); després edita'n el pes a la taula" })}
                onClick={() => change(addTraitGene(genes, context, "Stamina"))}
              >
                {t({ en: "Add Stamina gene", es: "Añadir gen Stamina", ca: "Afegeix el gen Stamina" })}
              </Button>
            )}
            {traitIds.BirthMass >= 0 && birthMassRows.length === 0 && (
              <Button
                variant="primary"
                title={t({ en: "Add the BirthMass gene with weight 0 (the birth mass of plants or animals); then edit its weight in the table", es: "Añadir el gen BirthMass con peso 0 (la masa al nacer de plantas o animales); luego edita su peso en la tabla", ca: "Afegeix el gen BirthMass amb pes 0 (la massa en néixer de plantes o animals); després edita'n el pes a la taula" })}
                onClick={() => change(addTraitGene(genes, context, "BirthMass"))}
              >
                {t({ en: "Add BirthMass gene", es: "Añadir gen BirthMass", ca: "Afegeix el gen BirthMass" })}
              </Button>
            )}
            {traitIds.DetectRadius >= 0 && detectRadiusRows.length === 0 && (
              <Button
                variant="primary"
                title={t({ en: "Add the DetectRadius gene with the radius DETECT_RADIUS, the one it has without the gene; then edit its weight in the table", es: "Añadir el gen DetectRadius con el radio DETECT_RADIUS, el que tiene sin el gen; luego edita su peso en la tabla", ca: "Afegeix el gen DetectRadius amb el radi DETECT_RADIUS, el que té sense el gen; després edita'n el pes a la taula" })}
                onClick={() => change(addTraitGene(genes, context, "DetectRadius",
                  CreatureBrain.detectRadiusWeight(maxDetectRadius, maxDetectRadius)))}
              >
                {t({ en: "Add DetectRadius gene", es: "Añadir gen DetectRadius", ca: "Afegeix el gen DetectRadius" })}
              </Button>
            )}
            {traitIds.OscillatorPeriod >= 0 && oscillatorPeriodRows.length === 0 && (
              <Button
                variant="primary"
                title={t({ en: "Add the OscillatorPeriod gene with weight 0 (the usual period, about 63 steps); then edit its weight in the table", es: "Añadir el gen OscillatorPeriod con peso 0 (el periodo habitual, unos 63 pasos); luego edita su peso en la tabla", ca: "Afegeix el gen OscillatorPeriod amb pes 0 (el període habitual, uns 63 passos); després edita'n el pes a la taula" })}
                onClick={() => change(addTraitGene(genes, context, "OscillatorPeriod"))}
              >
                {t({ en: "Add OscillatorPeriod gene", es: "Añadir gen OscillatorPeriod", ca: "Afegeix el gen OscillatorPeriod" })}
              </Button>
            )}
            <span className="text-xs">{t({ en: "Without it, the simulation adds one when the creatures are born.", es: "Sin él, la simulación añade uno cuando nacen las criaturas.", ca: "Sense ell, la simulació n'afegeix un quan neixen les criatures." })}</span>
          </div>
        )}
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <AddConnection
          sourceGroups={sourceGroups}
          sinkGroups={sinkGroups}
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
          sourceGroups={sourceGroups}
          sinkGroups={[[t({ en: "Actions", es: "Acciones", ca: "Accions" }), actionOptions], [t({ en: "Neurons", es: "Neuronas", ca: "Neurones" }), neuronOptions]]}
          defaultSource={canUseSensors ? "s0" : "n0"}
          defaultSink={canUseActions ? actionOptions[0].key : "n0"}
          onAdd={(source, sink, weightIn, weightOut) => {
            const result = addNeuron(genes, context, source, sink, weightIn, weightOut);
            if (!result) return setMessage(t({ en: "Every neuron number below Max neurons is used.", es: "Todos los números de neurona por debajo de Máx. neuronas están usados.", ca: "Tots els números de neurona per sota de Màx. neurones estan fets servir." }));
            change(result.genes);
          }}
        />
      </div>

      <PasteGenome source={pasteSource ?? t({ en: "the scenario", es: "el escenario", ca: "l'escenari" })} onReplace={(text) => {
        try {
          change(translatePasted(parseGenomeText(text)));
        } catch (err) {
          setMessage(t({ en: "Could not read the genome: {error}", es: "No se pudo leer el genoma: {error}", ca: "No s'ha pogut llegir el genoma: {error}" }, { error: err instanceof Error ? err.message : String(err) }));
        }
      }} />
    </div>
  );
}

const PART_COLORS = { sensor: NETWORK_COLORS.sensor, neuron: NETWORK_COLORS.neuron, action: NETWORK_COLORS.action };
const PART_NAMES: Record<keyof typeof PART_COLORS, Words> = {
  sensor: { en: "sensor", es: "sensor", ca: "sensor" }, neuron: { en: "neuron", es: "neurona", ca: "neurona" }, action: { en: "action", es: "acción", ca: "acció" },
};

function PartChip({ kind, label, onRemove, locked = false, onToggleLock }: {
  kind: keyof typeof PART_COLORS; label: string; onRemove: () => void; locked?: boolean; onToggleLock?: () => void;
}) {
  const t = useT();
  const kindName = t(PART_NAMES[kind]);
  return (
    <span
      className={`flex items-center gap-1 rounded px-2 py-0.5 ${locked ? "border-2 font-bold" : "border"}`}
      style={{ borderColor: PART_COLORS[kind] }}
    >
      {onToggleLock && (
        <button
          type="button"
          aria-label={t({ en: "Lock {kind} {label}", es: "Bloquear {kind} {label}", ca: "Bloqueja {kind} {label}" }, { kind: kindName, label })}
          aria-pressed={locked}
          title={locked
            ? t({ en: "{label} is locked: mutations never take its last gene. Click to unlock it", es: "{label} está bloqueado: las mutaciones nunca quitan su último gen. Haz clic para desbloquearlo", ca: "{label} està bloquejat: les mutacions mai no en treuen l'últim gen. Fes clic per desbloquejar-lo" }, { label })
            : t({ en: "Lock {label}: mutations will never take its last gene", es: "Bloquear {label}: las mutaciones nunca quitarán su último gen", ca: "Bloqueja {label}: les mutacions mai no en trauran l'últim gen" }, { label })}
          onClick={onToggleLock}
          className={locked ? "" : "opacity-50 hover:opacity-100"}
        >
          {locked ? <FaLock className="inline-block" /> : <FaLockOpen className="inline-block" />}
        </button>
      )}
      {label}
      <button
        type="button"
        aria-label={t({ en: "Remove {kind} {label}", es: "Quitar {kind} {label}", ca: "Treu {kind} {label}" }, { kind: kindName, label })}
        title={t({ en: "Remove {label}: delete its genes", es: "Quitar {label}: borrar sus genes", ca: "Treu {label}: esborra'n els gens" }, { label })}
        onClick={onRemove}
      >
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
  const t = useT();
  return (
    <section className="flex flex-col gap-2 border border-grey-mid p-3">
      <h3 className="font-bold">{t({ en: "Add a connection", es: "Añadir una conexión", ca: "Afegeix una connexió" })}</h3>
      <p className="text-xs">{t({ en: "Adds one gene. A new sensor or action is added by connecting it.", es: "Añade un gen. Un sensor o acción nuevo se añade conectándolo.", ca: "Afegeix un gen. Un sensor o acció nou s'afegeix connectant-lo." })}</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col text-sm">
          {t({ en: "From", es: "Desde", ca: "Des de" })}
          <EndpointSelect label={t({ en: "From", es: "Desde", ca: "Des de" })} value={source} groups={sourceGroups} onChange={setSource} />
        </label>
        <label className="flex flex-col text-sm">
          {t({ en: "To", es: "Hacia", ca: "Cap a" })}
          <EndpointSelect label={t({ en: "To", es: "Hacia", ca: "Cap a" })} value={sink} groups={sinkGroups} onChange={setSink} />
        </label>
        <WeightField label={t({ en: "Weight", es: "Peso", ca: "Pes" })} value={weight} onChange={setWeight} />
        <Button variant="primary" onClick={() => onAdd(parseSource(source), parseSink(sink), weight)}>{t({ en: "Add", es: "Añadir", ca: "Afegeix" })}</Button>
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
  const t = useT();
  return (
    <section className="flex flex-col gap-2 border border-grey-mid p-3">
      <h3 className="font-bold">{t({ en: "Add a neuron", es: "Añadir una neurona", ca: "Afegeix una neurona" })}</h3>
      <p className="text-xs">
        {freeNeuron < 0
          ? t({ en: "Every neuron number below Max neurons is used.", es: "Todos los números de neurona por debajo de Máx. neuronas están usados.", ca: "Tots els números de neurona per sota de Màx. neurones estan fets servir." })
          : t({ en: "Adds neuron N{n} with two genes: from → N{n} and N{n} → to.", es: "Añade la neurona N{n} con dos genes: desde → N{n} y N{n} → hacia.", ca: "Afegeix la neurona N{n} amb dos gens: des de → N{n} i N{n} → cap a." }, { n: freeNeuron })}
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col text-sm">
          {t({ en: "From", es: "Desde", ca: "Des de" })}
          <EndpointSelect label={t({ en: "Neuron input", es: "Entrada de la neurona", ca: "Entrada de la neurona" })} value={source} groups={sourceGroups} onChange={setSource} />
        </label>
        <WeightField label={t({ en: "Weight in", es: "Peso de entrada", ca: "Pes d'entrada" })} value={weightIn} onChange={setWeightIn} />
        <label className="flex flex-col text-sm">
          {t({ en: "To", es: "Hacia", ca: "Cap a" })}
          <EndpointSelect label={t({ en: "Neuron output", es: "Salida de la neurona", ca: "Sortida de la neurona" })} value={sink} groups={sinkGroups} onChange={setSink} />
        </label>
        <WeightField label={t({ en: "Weight out", es: "Peso de salida", ca: "Pes de sortida" })} value={weightOut} onChange={setWeightOut} />
        <Button variant="primary" disabled={freeNeuron < 0} onClick={() => onAdd(parseSource(source), parseSink(sink), weightIn, weightOut)}>
          {t({ en: "Add", es: "Añadir", ca: "Afegeix" })}
        </Button>
      </div>
    </section>
  );
}

function PasteGenome({ source, onReplace }: { source: string; onReplace: (text: string) => void }) {
  const [text, setText] = useState("");
  const t = useT();
  return (
    <section className="flex flex-col gap-2 border border-grey-mid p-3">
      <h3 className="font-bold">{t({ en: "Replace the genes", es: "Reemplazar los genes", ca: "Substitueix els gens" })}</h3>
      <p className="text-xs">
        {t({ en: "Paste a genome copied from the app or from this page: genes in hexadecimal, a JSON list of numbers, or a JSON entry with genome. It is read with the sensors and actions of {source}.", es: "Pega un genoma copiado de la aplicación o de esta página: genes en hexadecimal, una lista JSON de números o una entrada JSON con genome. Se lee con los sensores y acciones de {source}.", ca: "Enganxa un genoma copiat de l'aplicació o d'aquesta pàgina: gens en hexadecimal, una llista JSON de números o una entrada JSON amb genome. Es llegeix amb els sensors i accions de {source}." }, { source })}
      </p>
      <textarea
        aria-label={t({ en: "Genome to paste", es: "Genoma para pegar", ca: "Genoma per enganxar" })}
        className="min-h-16 bg-grey-mid p-1 font-mono text-xs"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div>
        <Button variant="grey" disabled={text.trim() === ""} onClick={() => onReplace(text)}>{t({ en: "Replace genes", es: "Reemplazar genes", ca: "Substitueix els gens" })}</Button>
      </div>
    </section>
  );
}
