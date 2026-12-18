"use client";

import { ReactNode } from "react";
import Creature from "@/simulation/creature/Creature";
import { MassBalance } from "@/simulation/generations/creatureQueries";
import { NETWORK_COLORS } from "./NetworkDiagram";
import { statLabel } from "./statText";
import { useT } from "@/components/i18n/useLang";

// Pieces shared by the creature and species panels

// the titles and labels are in English: they are translated by statText, or shown as they are
export function Group({ title, children }: { title: string; children: ReactNode }) {
  const t = useT();
  return (
    <div>
      <h5 className="mb-1 font-bold">{statLabel(t, title)}</h5>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 text-sm tabular-nums">{children}</dl>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  const t = useT();
  return (
    <>
      <dt className="text-grey-light">{statLabel(t, label)}</dt>
      <dd>{children}</dd>
    </>
  );
}

// a value with a bar that shows how full it is
export function Meter({ value, max, text }: { value: number; max: number; text: string }) {
  const fraction = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <span className="flex items-center gap-2">
      <span aria-hidden="true" className="inline-block h-2 w-20 shrink-0 rounded-sm bg-grey-mid">
        <span className="block h-2 rounded-sm bg-grey-light" style={{ width: `${fraction * 100}%` }} />
      </span>
      <span className="whitespace-nowrap">{text}</span>
    </span>
  );
}

export function YesNo({ value }: { value: boolean }) {
  const t = useT();
  return (
    <span style={{ color: value ? NETWORK_COLORS.positive : NETWORK_COLORS.negative }}>
      {value ? "● " + t({ en: "yes", es: "sí", ca: "sí" }) : "○ no"}
    </span>
  );
}

export const formatMass = (value: number) => value.toFixed(2);
const formatSigned = (value: number) => `${value >= 0 ? "+" : ""}${value.toFixed(2)}`;

// What the body and brain of a creature cost
export function CostFields({ creature }: { creature: Creature }) {
  const massData = creature._mass;
  const t = useT();
  return (
    <>
      <Field label={t({ en: "Basal consumption", es: "Consumo basal", ca: "Consum basal" })}>
        {t({ en: "{mass} per step", es: "{mass} por paso", ca: "{mass} per pas" }, { mass: formatMass(massData.basalConsumption) })}
        {massData.mass > 0 && " " + t({ en: "({share} of its mass now)", es: "({share} de su masa actual)", ca: "({share} de la seva massa actual)" }, { share: formatPercent(massData.basalConsumption / massData.mass) })}
      </Field>
      <Field label={t({ en: "Thinking cost", es: "Coste de pensar", ca: "Cost de pensar" })}>
        {creature.brain.stamina < 1
          ? t({ en: "{mass} in each step it thinks", es: "{mass} en cada paso en que piensa", ca: "{mass} a cada pas en què pensa" }, { mass: formatMass(massData._thinkCost) })
          : t({ en: "{mass} per step", es: "{mass} por paso", ca: "{mass} per pas" }, { mass: formatMass(massData._thinkCost) })}
      </Field>
    </>
  );
}

const formatPercent = (share: number) => `${Number((share * 100).toPrecision(3))}%`;

// The genes, and those of the trait actions; the same for every member of its species
export function GeneFields({ creature }: { creature: Creature }) {
  const brain = creature.brain;
  const actions = brain.actions.data;
  const t = useT();
  return (
    <>
      <Field label={t({ en: "Genes", es: "Genes", ca: "Gens" })}>{brain.genome.genes.length}</Field>
      {actions.Stamina.enabled && <Field label={t({ en: "Genes stamina", es: "Genes de resistencia", ca: "Gens de resistència" })}>{brain.staminaGeneIndexes.length}</Field>}
      {actions.BirthMass.enabled && <Field label={t({ en: "Genes birth mass", es: "Genes de masa al nacer", ca: "Gens de massa en néixer" })}>{brain.birthMassGeneIndexes.length}</Field>}
      {actions.DetectRadius.enabled && <Field label={t({ en: "Genes detect radius", es: "Genes de radio de detección", ca: "Gens de radi de detecció" })}>{brain.detectRadiusGeneIndexes.length}</Field>}
      {actions.OscillatorPeriod.enabled && <Field label={t({ en: "Genes oscillator period", es: "Genes del periodo del oscilador", ca: "Gens del període de l'oscil·lador" })}>{brain.oscillatorPeriodGeneIndexes.length}</Field>}
    </>
  );
}

interface MassBalanceProps {
  balance: MassBalance;
  /** animals: shows what they ate, from plants and from other animals, and what attacking cost */
  eatsPrey: boolean;
  endLabel: string;
  /** when given and different from the balance, it is shown in red */
  realMass?: number;
}

// The mass balance as a sum, from the mass at start to the mass now
export function MassBalanceFields({ balance, eatsPrey, endLabel, realMass }: MassBalanceProps) {
  const actions = balance.thinking + balance.moving + balance.attacking;
  const reproduction = balance.reproductionCost + balance.givenToChildren;
  const t = useT();
  return (
    <>
      <Field label={t({ en: "Mass at start", es: "Masa al inicio", ca: "Massa a l'inici" })}>{formatMass(balance.start)}</Field>
      <Field label={t({ en: "+ Photosynthesis", es: "+ Fotosíntesis", ca: "+ Fotosíntesi" })}>{formatMass(balance.photosynthesis)}</Field>
      {eatsPrey && (
        <>
          <Field label={t({ en: "+ Eaten from plants", es: "+ Comido de plantas", ca: "+ Menjat de plantes" })}>{formatMass(balance.fromPlants)}</Field>
          <Field label={t({ en: "+ Eaten from animals", es: "+ Comido de animales", ca: "+ Menjat d'animals" })}>
            {formatMass(balance.fromAnimals)}{" "}
            {t({ en: "(all food net of attack cost {net})", es: "(toda la comida menos el coste de atacar {net})", ca: "(tot el menjar menys el cost d'atacar {net})" }, { net: formatSigned(balance.fromPlants + balance.fromAnimals - balance.attacking) })}
          </Field>
        </>
      )}
      <Field label={t({ en: "− Basal", es: "− Basal", ca: "− Basal" })}>{formatMass(balance.basal)}</Field>
      <Field label={t({ en: "− Actions", es: "− Acciones", ca: "− Accions" })}>
        {formatMass(actions)}{" "}
        {eatsPrey
          ? t({ en: "(thinking {thinking}, moving {moving}, attacking {attacking})", es: "(pensar {thinking}, moverse {moving}, atacar {attacking})", ca: "(pensar {thinking}, moure's {moving}, atacar {attacking})" }, { thinking: formatMass(balance.thinking), moving: formatMass(balance.moving), attacking: formatMass(balance.attacking) })
          : t({ en: "(thinking {thinking}, moving {moving})", es: "(pensar {thinking}, moverse {moving})", ca: "(pensar {thinking}, moure's {moving})" }, { thinking: formatMass(balance.thinking), moving: formatMass(balance.moving) })}
      </Field>
      <Field label={t({ en: "− Reproduction", es: "− Reproducción", ca: "− Reproducció" })}>
        {formatMass(reproduction)}{" "}
        {t({ en: "(cost {cost}, given to children {given})", es: "(coste {cost}, dado a los hijos {given})", ca: "(cost {cost}, donat als fills {given})" }, { cost: formatMass(balance.reproductionCost), given: formatMass(balance.givenToChildren) })}
      </Field>
      {balance.takenByPredator > 0 && (
        <Field label={t({ en: "− Bitten by predators", es: "− Mordido por depredadores", ca: "− Mossegat per depredadors" })}>{formatMass(balance.takenByPredator)}</Field>
      )}
      <Field label={endLabel}>
        {formatMass(balance.end)}
        {realMass !== undefined && Math.abs(balance.end - realMass) > 0.005 && (
          <span className="text-red"> {t({ en: "(its mass is {mass})", es: "(su masa es {mass})", ca: "(la seva massa és {mass})" }, { mass: formatMass(realMass) })}</span>
        )}
      </Field>
      <Field label={t({ en: "Not assimilated", es: "No asimilado", ca: "No assimilat" })}>{formatMass(balance.notAssimilated)} {t({ en: "(taken, but sent to the cloud)", es: "(tomado, pero enviado a la nube)", ca: "(pres, però enviat al núvol)" })}</Field>
    </>
  );
}
