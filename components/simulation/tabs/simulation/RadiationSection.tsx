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

  return (
    <CollapsibleSection title="Radiation">
      <p className="text-sm">
        The radiation of a cell multiplies the mutation and insertion/deletion probabilities of the
        children born from a parent in that cell.{" "}
        {hasAreas
          ? "Normally it is the radiation of the radiation areas of the map covering the cell (0 outside them)."
          : "This map has no radiation areas, so normally it is 1 everywhere."}{" "}
        {`A pulse raises it in a circle, and the extra radiation halves every ${halfLife} steps.`}
      </p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4">
        <dt>Highest radiation</dt>
        <dd>{maxLevel.toFixed(2)}</dd>
        <dt>Pulse radiation left</dt>
        <dd>{totalExcess.toFixed(1)}</dd>
      </dl>
      <div className={FIELDS_GRID}>
        <NumberInput
          label="Pulse radius (cells)"
          value={radius}
          onChange={(value) => setRadius(Math.max(0, value))}
          integer
          min={0}
        />
        <NumberInput
          label="Pulse intensity (at the centre)"
          value={intensity}
          onChange={(value) => setIntensity(Math.max(0, value))}
          step={1}
          min={0}
        />
      </div>
      <CheckboxInput
        id="radiationTool"
        label="Click on the world to send a pulse (instead of selecting)"
        checked={radiationTool}
        onChange={(checked) => {
          setRadiationTool(checked);
          // both take the clicks on the world
          if (checked) setPlaceMode(null);
        }}
      />
      <CheckboxInput
        id="showRadiation"
        label="Show radiation in cells"
        checked={showRadiation}
        onChange={setShowRadiation}
      />
    </CollapsibleSection>
  );
}
