"use client";

import { Fragment, useRef } from "react";
import useWorldValue from "@/hooks/useWorldValue";
import Creature, { maxHealth } from "@/simulation/creature/Creature";
import { Species } from "@/simulation/creature/Species";
import { computeSpeciesStats } from "@/simulation/generations/creatureQueries";
import { comparisonRows, SpeciesColumn, SpeciesTraits } from "./speciesComparison";
import { speciesName } from "./speciesName";
import { GENUS_LABELS } from "./genusLabels";
import { statLabel } from "./statText";
import { useT } from "@/components/i18n/useLang";

interface Props {
  /** the species to compare, in the order of the list */
  species: Species[];
  /** says which species these are: the order and the filter */
  caption: string;
  selectedId?: string;
  onSelect: (species: Species) => void;
}

// every member of a species shares the genome, so any of them has the values that come from the genes
function traitsOf(member: Creature | undefined): SpeciesTraits | null {
  if (!member) return null;
  const brain = member.brain;
  const actions = brain.actions.data;
  return {
    massAtBirth: member.massAtBirth,
    basalConsumption: member._mass.basalConsumption,
    thinkCost: member._mass._thinkCost,
    metabolismEnabled: member._mass._metabolismEnabled,
    eatsPrey: member.eatsPrey,
    genes: brain.genome.genes.length,
    staminaGenes: actions.Stamina.enabled ? brain.staminaGeneIndexes.length : null,
    birthMassGenes: actions.BirthMass.enabled ? brain.birthMassGeneIndexes.length : null,
    detectRadiusGenes: actions.DetectRadius.enabled ? brain.detectRadiusGeneIndexes.length : null,
    oscillatorPeriodGenes: actions.OscillatorPeriod.enabled ? brain.oscillatorPeriodGeneIndexes.length : null,
    neurons: brain.brain.neurons.length,
    connections: brain.brain.connections.length,
    stamina: brain.stamina,
    birthMassFactor: actions.BirthMass.enabled ? brain.birthMassFactor : null,
    detectRadius: actions.DetectRadius.enabled ? brain.detectRadius : null,
    oscillatorPeriod: actions.OscillatorPeriod.enabled ? brain.oscillatorPeriod : null,
  };
}

// The values of Species stats for several species side by side, one column each
export default function TopSpeciesComparison({ species, caption, selectedId, onSelect }: Props) {
  // a string, so the snapshot is a primitive. As in Species stats, with Immediate steps above 1
  // it is only redone when the canvas is redrawn
  const cache = useRef<{ species: Species[]; redrawCount: number; value: string }>(undefined);
  const t = useT();
  const value = useWorldValue((world) => {
    const cached = cache.current;
    const throttled = world.immediateSteps > 1 && !world.isPaused;
    if (throttled && cached?.species === species && cached.redrawCount === world.redrawCount) {
      return cached.value;
    }
    const columns: SpeciesColumn[] = species.map((s) => ({
      stats: computeSpeciesStats(world.generations, s.id),
      traits: traitsOf(s.creatures[0]),
    }));
    const json = JSON.stringify(comparisonRows(columns, maxHealth));
    cache.current = { species, redrawCount: world.redrawCount, value: json };
    return json;
  }, "");

  if (species.length === 0) {
    return <p className="text-sm">{t({ en: "No species match the filter.", es: "Ninguna especie cumple el filtro.", ca: "Cap espècie no compleix el filtre." })}</p>;
  }
  if (value === "") return null;
  const rows = JSON.parse(value) as ReturnType<typeof comparisonRows>;

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm">{caption}</p>
      <div className="overflow-x-auto">
        <table className="text-sm tabular-nums">
          <thead>
            <tr>
              <th scope="col" className="sr-only">{t({ en: "Value", es: "Valor", ca: "Valor" })}</th>
              {species.map((s) => {
                const genus = s.creatures[0]?.genus ?? "unknown";
                const isSelected = s.id === selectedId;
                return (
                  <th key={s.id} scope="col" className="px-2 pb-1 text-left align-bottom font-normal">
                    <button
                      className={isSelected ? "outline-2 outline-white" : undefined}
                      title={t({ en: "Select {name}", es: "Seleccionar {name}", ca: "Selecciona {name}" }, { name: speciesName(s.id) })}
                      aria-pressed={isSelected}
                      onClick={() => onSelect(s)}
                    >
                      <span className="text-shadow-sm px-1 font-bold" style={{ backgroundColor: s.getColor() }}>
                        {speciesName(s.id)}
                      </span>
                    </button>
                    {genus !== "unknown" && <div className="text-xs">{t(GENUS_LABELS[genus])}</div>}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <Fragment key={`${row.group}-${row.label}`}>
                {(index === 0 || rows[index - 1].group !== row.group) && (
                  <tr>
                    <th scope="colgroup" colSpan={species.length + 1} className="pt-3 pb-1 text-left font-bold">
                      {statLabel(t, row.group)}
                    </th>
                  </tr>
                )}
                <tr className="hover:bg-grey-mid/40">
                  <th scope="row" className="pr-4 text-left font-normal text-grey-light">{statLabel(t, row.label)}</th>
                  {row.values.map((cell, column) => (
                    <td key={column} className="px-2 text-right">{cell}</td>
                  ))}
                </tr>
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
