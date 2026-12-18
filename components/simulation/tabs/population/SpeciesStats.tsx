"use client";

import { useRef } from "react";
import useWorldValue from "@/hooks/useWorldValue";
import { maxHealth } from "@/simulation/creature/Creature";
import { Species } from "@/simulation/creature/Species";
import { computeSpeciesStats, SpeciesStats as Stats } from "@/simulation/generations/creatureQueries";
import { DEATH_CAUSE_LABELS } from "./speciesComparison";
import { CostFields, Field, formatMass, GeneFields, Group, MassBalanceFields } from "./InfoFields";
import { useT } from "@/components/i18n/useLang";

interface Props {
  species: Species;
}

// Averages of a species, so it can be compared with species of other sizes
export default function SpeciesStats({ species }: Props) {
  // a string, so the snapshot is a primitive. As with the counts of the selected species, with
  // Immediate steps above 1 it is only redone when the canvas is redrawn
  const cache = useRef<{ species: Species; redrawCount: number; value: string }>(undefined);
  const t = useT();
  const value = useWorldValue((world) => {
    const cached = cache.current;
    const throttled = world.immediateSteps > 1 && !world.isPaused;
    if (
      throttled &&
      cached?.species === species &&
      cached.redrawCount === world.redrawCount
    ) {
      return cached.value;
    }
    const stats = computeSpeciesStats(world.generations, species.id);
    const json = JSON.stringify(stats);
    cache.current = { species, redrawCount: world.redrawCount, value: json };
    return json;
  }, "");
  if (value === "") return null;

  const { alive, started, bornSince, died, living, perCreature, averageAgeAtDeath, deathCauses } = JSON.parse(value) as Stats;
  // every member shares the genome, so any of them has the values that come from the genes
  const member = species.creatures[0];
  const metabolismEnabled = member?._mass._metabolismEnabled ?? false;
  const eatsPrey = member?.eatsPrey ?? false;
  const network = member?.brain.brain;

  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(20rem,1fr))] gap-4">
      <Group title="Population">
        <Field label="Alive">{t({ en: "{alive} of {total} this generation", es: "{alive} de {total} en esta generación", ca: "{alive} de {total} en aquesta generació" }, { alive, total: started + bornSince })}</Field>
        <Field label="Started generation">{started}</Field>
        <Field label="Born since">{bornSince}</Field>
        <Field label="Died">{died}</Field>
      </Group>

      {living && (
        <Group title="Life (average of the living)">
          {/* nothing lowers health at present (docs/known-issues.md): shown only when it is not full */}
          {living.health < maxHealth && <Field label="Health">{living.health.toFixed(1)} / {maxHealth}</Field>}
          <Field label="Age">{living.age.toFixed(1)} {t({ en: "steps", es: "pasos", ca: "passos" })}</Field>
        </Group>
      )}

      {member && (
        <Group title="Body">
          {living && <Field label="Mass (average of the living)">{formatMass(living.mass)}</Field>}
          <Field label="Mass at birth">{formatMass(member.massAtBirth)}</Field>
          {metabolismEnabled ? (
            <CostFields creature={member} />
          ) : (
            <Field label="Metabolism">{t({ en: "off: mass does not change", es: "desactivado: la masa no cambia", ca: "desactivat: la massa no canvia" })}</Field>
          )}
          {living && (
            <>
              <Field label="Enough mass to move">{living.canMove.toFixed(0)}% {t({ en: "of the living", es: "de las vivas", ca: "de les vives" })}</Field>
              <Field label="Enough mass to reproduce">{living.canReproduce.toFixed(0)}% {t({ en: "of the living", es: "de las vivas", ca: "de les vives" })}</Field>
            </>
          )}
        </Group>
      )}

      {living && (
        <Group title="Movement (average of the living)">
          <Field label="Distance index">{living.distance.toFixed(1)}</Field>
          <Field label="Steps stopped">{living.stepsStopped.toFixed(1)}</Field>
        </Group>
      )}

      {perCreature && (
        <div>
          <Group title="Activity (average per creature, dead or alive)">
            <Field label="Children">{perCreature.children.toFixed(2)}</Field>
            {eatsPrey && (
              <>
                <Field label="Attacks">{perCreature.attacks.toFixed(2)}</Field>
                <Field label="Bites (kills) of plants">{`${perCreature.plantBites.toFixed(2)} (${perCreature.plantKills.toFixed(2)})`}</Field>
                <Field label="Bites (kills) of animals">{`${perCreature.animalBites.toFixed(2)} (${perCreature.animalKills.toFixed(2)})`}</Field>
              </>
            )}
          </Group>
        </div>
      )}

      {perCreature && metabolismEnabled && (
        <div>
          <Group title="Mass balance (average per creature, dead or alive)">
            <MassBalanceFields balance={perCreature.balance} eatsPrey={eatsPrey} endLabel="= Mass now or at death" />
          </Group>
        </div>
      )}

      {averageAgeAtDeath !== null && (
        <div>
          <Group title="Deaths">
            <Field label="Average age">{averageAgeAtDeath.toFixed(1)}</Field>
            {deathCauses.map(({ cause, percentage }) => (
              <Field key={cause} label={DEATH_CAUSE_LABELS[cause]}>{percentage.toFixed(0)}%</Field>
            ))}
          </Group>
        </div>
      )}

      {member && network && (
        <Group title="Brain">
          <GeneFields creature={member} />
          <Field label="Neurons">{network.neurons.length}</Field>
          <Field label="Connections">{network.connections.length}</Field>
          <Field label="Stamina">{member.brain.stamina.toFixed(2)}</Field>
        </Group>
      )}
    </div>
  );
}
