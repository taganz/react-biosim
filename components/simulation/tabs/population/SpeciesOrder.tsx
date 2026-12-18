"use client";

import { useId } from "react";
import { useT } from "@/components/i18n/useLang";

export type SpeciesOrderKey = "creatures" | "genomeSize" | "distance";

interface Props {
  order: SpeciesOrderKey;
  onChange: (order: SpeciesOrderKey) => void;
}

// Chooses which species come first in the list of boxes
export default function SpeciesOrder({ order, onChange }: Props) {
  const id = useId();
  const t = useT();

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label htmlFor={id} className="text-sm">
        {t({ en: "Order species by", es: "Ordenar especies por", ca: "Ordena les espècies per" })}
      </label>
      <select
        id={id}
        value={order}
        onChange={(e) => onChange(e.target.value as SpeciesOrderKey)}
        className="min-w-0 bg-grey-mid p-1 text-sm"
      >
        <option value="creatures">{t({ en: "Number of creatures", es: "Número de criaturas", ca: "Nombre de criatures" })}</option>
        <option value="genomeSize">{t({ en: "Genome size", es: "Tamaño del genoma", ca: "Mida del genoma" })}</option>
        <option value="distance">{t({ en: "Distance travelled", es: "Distancia recorrida", ca: "Distància recorreguda" })}</option>
      </select>
    </div>
  );
}
