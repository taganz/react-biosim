"use client";

import { useAtom, useSetAtom } from "jotai";
import { placeModeAtom } from "../../store";
import NumberInput from "@/components/global/inputs/NumberInput";
import CheckboxInput from "@/components/global/inputs/CheckboxInput";
import useWorldValue from "@/hooks/useWorldValue";
import {
  showRadiationAtom,
  radiationToolAtom,
  radiationPulseRadiusAtom,
  radiationPulseIntensityAtom,
} from "../../store/guiControlsAtoms";
import { FIELDS_GRID } from "../Section";
import CollapsibleSection from "../CollapsibleSection";
import { useT } from "@/components/i18n/useLang";

// Radiation pulses sent with a click on the world, and the radiation layer of the world canvas.
// The pulses go into the running simulation at once; the tool settings are not saved
export default function RadiationSection() {
  const [showRadiation, setShowRadiation] = useAtom(showRadiationAtom);
  const [radiationTool, setRadiationTool] = useAtom(radiationToolAtom);
  const setPlaceMode = useSetAtom(placeModeAtom);
  const [radius, setRadius] = useAtom(radiationPulseRadiusAtom);
  const [intensity, setIntensity] = useAtom(radiationPulseIntensityAtom);
  // read again on every step: they change as the pulses decay
  const maxLevel = useWorldValue((world) => world.grid.radiation.maxLevel, 0);
  const totalExcess = useWorldValue((world) => world.grid.radiation.totalExcess, 0);
  const hasAreas = useWorldValue((world) => world.objects.some((obj) => obj.areaType === 3), false);
  const halfLife = useWorldValue((world) => world.generations.radiationHalfLife, 0);
  const t = useT();

  return (
    <CollapsibleSection title={t({ en: "Radiation", es: "Radiación", ca: "Radiació" })}>
      <p className="text-sm">
        {t({ en: "The radiation of a cell multiplies the mutation and insertion/deletion probabilities of the children born from a parent in that cell.", es: "La radiación de una celda multiplica las probabilidades de mutación y de inserción/eliminación de los hijos nacidos de un progenitor en esa celda.", ca: "La radiació d'una cel·la multiplica les probabilitats de mutació i d'inserció/eliminació dels fills nascuts d'un progenitor en aquesta cel·la." })}{" "}
        {hasAreas
          ? t({ en: "Normally it is the radiation of the radiation areas of the map covering the cell (0 outside them).", es: "Normalmente es la radiación de las áreas de radiación del mapa que cubren la celda (0 fuera de ellas).", ca: "Normalment és la radiació de les àrees de radiació del mapa que cobreixen la cel·la (0 fora d'elles)." })
          : t({ en: "This map has no radiation areas, so normally it is 1 everywhere.", es: "Este mapa no tiene áreas de radiación, así que normalmente es 1 en todas partes.", ca: "Aquest mapa no té àrees de radiació, així que normalment és 1 a tot arreu." })}{" "}
        {t({ en: "A pulse raises it in a circle, and the extra radiation halves every {halfLife} steps.", es: "Un pulso la sube en un círculo, y la radiación extra se reduce a la mitad cada {halfLife} pasos.", ca: "Un pols l'apuja en un cercle, i la radiació extra es redueix a la meitat cada {halfLife} passos." }, { halfLife })}
      </p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4">
        <dt>{t({ en: "Highest radiation", es: "Radiación más alta", ca: "Radiació més alta" })}</dt>
        <dd>{maxLevel.toFixed(2)}</dd>
        <dt>{t({ en: "Pulse radiation left", es: "Radiación de pulsos restante", ca: "Radiació de polsos restant" })}</dt>
        <dd>{totalExcess.toFixed(1)}</dd>
      </dl>
      <div className={FIELDS_GRID}>
        <NumberInput
          label={t({ en: "Pulse radius (cells)", es: "Radio del pulso (celdas)", ca: "Radi del pols (cel·les)" })}
          value={radius}
          onChange={(value) => setRadius(Math.max(0, value))}
          integer
          min={0}
        />
        <NumberInput
          label={t({ en: "Pulse intensity (at the centre)", es: "Intensidad del pulso (en el centro)", ca: "Intensitat del pols (al centre)" })}
          value={intensity}
          onChange={(value) => setIntensity(Math.max(0, value))}
          step={1}
          min={0}
        />
      </div>
      <CheckboxInput
        id="radiationTool"
        label={t({ en: "Click on the world to send a pulse (instead of selecting)", es: "Haz clic en el mundo para enviar un pulso (en lugar de seleccionar)", ca: "Fes clic al món per enviar un pols (en lloc de seleccionar)" })}
        checked={radiationTool}
        onChange={(checked) => {
          setRadiationTool(checked);
          // both take the clicks on the world
          if (checked) setPlaceMode(null);
        }}
      />
      <CheckboxInput
        id="showRadiation"
        label={t({ en: "Show radiation in cells", es: "Mostrar la radiación en las celdas", ca: "Mostra la radiació a les cel·les" })}
        checked={showRadiation}
        onChange={setShowRadiation}
      />
    </CollapsibleSection>
  );
}
