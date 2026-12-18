"use client";

import { useMemo } from "react";
import { speciesName } from "./speciesName";
import Creature, { DeathCause, maxHealth } from "@/simulation/creature/Creature";
import useWorldValue from "@/hooks/useWorldValue";
import { getNetworkLabels } from "@/simulation/creature/brain/Helpers/networkLabels";
import { GENUS_LABELS } from "./genusLabels";
import { statLabel } from "./statText";
import { formatWeight } from "./NetworkDiagram";
import { creatureMassBalance, creatureRealMass } from "@/simulation/generations/creatureQueries";
import { CostFields, Field, formatMass, GeneFields, Group, MassBalanceFields, Meter, YesNo } from "./InfoFields";
import { Translate, useT } from "@/components/i18n/useLang";
import { Words } from "@/components/i18n/lang";

interface Props {
  creature: Creature;
}


// each one starts the sentence that says when the creature died
const DEATH_CAUSES: Record<DeathCause, Words> = {
  old: { en: "Died of old age", es: "Murió de vejez", ca: "Va morir de vellesa" },
  basalConsumption: { en: "Ran out of mass (basal consumption)", es: "Se quedó sin masa (consumo basal)", ca: "Es va quedar sense massa (consum basal)" },
  replaced: { en: "Replaced by a creature placed on its cell", es: "Sustituida por una criatura colocada en su celda", ca: "Substituïda per una criatura col·locada a la seva cel·la" },
  attacked: { en: "Was eaten", es: "Fue comida", ca: "Va ser menjada" },
  health: { en: "Its health reached 0", es: "Su salud llegó a 0", ca: "La seva salut va arribar a 0" },
  unknown: { en: "Died", es: "Murió", ca: "Va morir" },
};

function deathText(creature: Creature, t: Translate): string {
  if (creature.deathCause === null) {
    // generational runs replace the creatures without killing them
    return t({ en: "Not in the world anymore: it was replaced by a new generation or run.", es: "Ya no está en el mundo: la sustituyó una nueva generación o ejecución.", ca: "Ja no és al món: la va substituir una nova generació o execució." });
  }
  const killer = creature.deathCause === "attacked" && creature.killedBySpecies
    ? " " + t({ en: "by a creature of species {species}", es: "por una criatura de la especie {species}", ca: "per una criatura de l'espècie {species}" }, { species: creature.killedBySpecies })
    : "";
  return t(DEATH_CAUSES[creature.deathCause]) + killer + " " + t({ en: "at generation {generation}, step {step}. The values are from its last step.", es: "en la generación {generation}, paso {step}. Los valores son de su último paso.", ca: "a la generació {generation}, pas {step}. Els valors són del seu últim pas." }, { generation: creature.deathGen ?? "", step: creature.deathStep ?? "" });
}

// Everything about one creature, read again on every step so the values stay live
export default function SelectedCreatureInfo({ creature }: Props) {
  // these subscriptions only make the component re-render as the simulation advances
  useWorldValue((world) => world.currentStep, 0);
  useWorldValue((world) => world.currentGen, 0);
  const isInWorld = useWorldValue(
    (world) => creature.isAlive && world.generations.currentCreatures.includes(creature),
    false
  );

  const actionLabels = useMemo(() => getNetworkLabels(creature).actions, [creature]);
  const t = useT();

  const { genus, eatsPrey, generations } = creature;
  const massData = creature._mass;
  const metabolismEnabled = massData._metabolismEnabled;
  const network = creature.brain.brain;
  const [x, y] = creature.position;
  const cell = generations.grid.isTileInsideWorld(x, y) ? generations.grid.cell(x, y) : undefined;

  // the action with the highest output this step; movement actions need a positive output
  let strongestAction = -1;
  network.outputs.forEach((output, index) => {
    if (strongestAction < 0 || output > network.outputs[strongestAction]) strongestAction = index;
  });

  return (
    <div className="flex flex-col gap-3">
      {!isInWorld && (
        <p className="bg-red p-2 text-sm">{deathText(creature, t)}</p>
      )}

      <div className="grid grid-cols-[repeat(auto-fit,minmax(20rem,1fr))] gap-4">
        <Group title="Identity">
          <Field label="Id">#{creature.id}</Field>
          <Field label="Species">
            <span className="text-shadow-sm px-1" style={{ backgroundColor: creature.getColor() }}>
              {speciesName(creature.speciesId)}
            </span>{" "}
            <span className="font-mono text-xs">{creature.speciesId}</span>
          </Field>
          <Field label="Genus">{t(GENUS_LABELS[genus])}{genus === "unknown" && " " + t({ en: "(neither plant nor animal)", es: "(ni planta ni animal)", ca: "(ni planta ni animal)" })}</Field>
          <Field label="Parent">
            {creature.parentId !== null
              ? t({ en: "#{id}, born in generation {generation}", es: "n.º {id}, nacido en la generación {generation}", ca: "núm. {id}, nascut a la generació {generation}" }, { id: creature.parentId, generation: creature.parentBirthGen ?? "" })
              : t({ en: "none (first generation, or loaded from a file)", es: "ninguno (primera generación, o cargada de un archivo)", ca: "cap (primera generació, o carregada d'un fitxer)" })}
          </Field>
        </Group>

        <Group title="Life">
          <Field label="Status">{isInWorld ? t({ en: "Alive", es: "Viva", ca: "Viva" }) : t({ en: "Dead", es: "Muerta", ca: "Morta" })}</Field>
          {/* nothing lowers health at present (docs/known-issues.md): shown only when it is not full */}
          {creature.health < maxHealth && (
            <Field label="Health">
              <Meter value={creature.health} max={maxHealth} text={`${Math.max(0, creature.health)} / ${maxHealth}`} />
            </Field>
          )}
          <Field label="Age">
            <Meter value={creature._age} max={creature.maxAge} text={`${creature._age} / ${creature.maxAge} ${t({ en: "steps", es: "pasos", ca: "passos" })}`} />
          </Field>
          <Field label="Born">
            {t({ en: "generation {generation}, step {step}", es: "generación {generation}, paso {step}", ca: "generació {generation}, pas {step}" }, { generation: creature.birthGen, step: creature.stepBirth })}
          </Field>
        </Group>

        <Group title="Body">
          <Field label="Mass">
            <Meter
              value={creature.mass}
              max={massData._maxMass}
              text={`${formatMass(creature.mass)} / ${formatMass(massData._maxMass)}`}
            />
          </Field>
          <Field label="Mass at birth">{formatMass(creature.massAtBirth)}</Field>
          {metabolismEnabled ? (
            <CostFields creature={creature} />
          ) : (
            <Field label="Metabolism">{t({ en: "off: mass does not change", es: "desactivado: la masa no cambia", ca: "desactivat: la massa no canvia" })}</Field>
          )}
          <Field label="Enough mass to move">
            <YesNo value={creature.hasEnoughMassToMove()} />
          </Field>
          <Field label="Enough mass to reproduce">
            <YesNo value={creature.reproduction.hasEnoughtMassToReproduce} />
          </Field>
        </Group>

        <Group title="Movement">
          <Field label="Position">({x}, {y})</Field>
          <Field label="Last movement">
            ({creature.lastMovement[0]}, {creature.lastMovement[1]})
          </Field>
          <Field label="Direction">{creature.stepDirection ?? t({ en: "stopped", es: "parada", ca: "aturada" })}</Field>
          {/* the fitness of Greatest Distance selection, not the cells travelled */}
          <Field label="Distance index">{creature.distanceCovered}</Field>
          <Field label="Steps stopped">{creature.stepsStopped}</Field>
          {/* only with Goal Distance selection, on a map whose goal its birth cell can reach */}
          {creature.goalDistanceAtBirth !== null && creature.goalDistanceMin !== null && (
            <Field label="Progress to the goal">
              {t({ en: "{progress} steps (from {start}, closest {closest}", es: "{progress} pasos (desde {start}, lo más cerca {closest}", ca: "{progress} passos (des de {start}, el més a prop {closest}" }, { progress: creature.goalProgress, start: creature.goalDistanceAtBirth, closest: creature.goalDistanceMin })}
              {creature.goalDistanceMin === 0 ? ", " + t({ en: "reached", es: "alcanzada", ca: "assolida" }) : ""})
            </Field>
          )}
          {cell && (
            <Field label="Water in its cell">
              <Meter
                value={cell.water}
                max={cell.waterCapacity}
                text={`${cell.water.toFixed(2)} / ${cell.waterCapacity.toFixed(2)}`}
              />
            </Field>
          )}
        </Group>

        <Group title="Activity">
          <Field label="Children">{creature.childrenCount}</Field>
          {eatsPrey && (
            <>
              <Field label="Attacks">{creature.attackCount}</Field>
              <Field label="Bites (kills) of plants">{`${creature.plantBiteCount} (${creature.plantKillCount})`}</Field>
              <Field label="Bites (kills) of animals">{`${creature.animalBiteCount} (${creature.animalKillCount})`}</Field>
            </>
          )}
        </Group>

        {metabolismEnabled && (
          <Group title="Mass balance">
            <MassBalanceFields
              balance={creatureMassBalance(creature)}
              eatsPrey={eatsPrey}
              endLabel={statLabel(t, isInWorld ? "= Mass now" : "= Mass at death")}
              realMass={creatureRealMass(creature)}
            />
          </Group>
        )}

        <Group title="Brain">
          <GeneFields creature={creature} />
          <Field label="Neurons">{network.neurons.length}</Field>
          <Field label="Connections">{network.connections.length}</Field>
          <Field label="Stamina">
            {creature.brain.stamina.toFixed(2)}{" "}
            {t({ en: "(thought in {n} of {age} steps)", es: "(ha pensado en {n} de {age} pasos)", ca: "(ha pensat en {n} de {age} passos)" }, { n: creature.thinkCount, age: creature._age })}
          </Field>
          <Field label="Detect radius">
            {t({ en: "{radius} of {max} cells", es: "{radius} de {max} celdas", ca: "{radius} de {max} cel·les" }, { radius: creature.brain.detectRadius, max: creature.generations.worldController.simData.constants.DETECT_RADIUS })}
          </Field>
          <Field label="Oscillator period">{creature.brain.oscillatorPeriod.toFixed(0)} {t({ en: "steps", es: "pasos", ca: "passos" })}</Field>
          <Field label="Strongest action">
            {strongestAction >= 0
              ? `${actionLabels[strongestAction] ?? `Action ${strongestAction}`} ${formatWeight(network.outputs[strongestAction])}`
              : t({ en: "none", es: "ninguna", ca: "cap" })}
          </Field>
        </Group>
      </div>
    </div>
  );
}
