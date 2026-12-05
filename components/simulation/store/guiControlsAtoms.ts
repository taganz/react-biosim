import { atom } from "jotai";
import { RADIATION_PULSE_INTENSITY_DEFAULT, RADIATION_PULSE_RADIUS_DEFAULT } from "@/simulation/radiation/radiationDefaults";

export const pauseBetweenStepsAtom = atom(0);
export const pauseBetweenGenerationsAtom = atom(0);
export const immediateStepsAtom = atom(1);
// paint the water of the empty cells on the world canvas (Simulation → Water)
export const showWaterAtom = atom(false);
// paint the radiation of the cells on the world canvas (Simulation → Radiation)
export const showRadiationAtom = atom(false);
// a click on the world sends a radiation pulse instead of selecting (Simulation → Radiation)
export const radiationToolAtom = atom(false);
export const radiationPulseRadiusAtom = atom(RADIATION_PULSE_RADIUS_DEFAULT);
export const radiationPulseIntensityAtom = atom(RADIATION_PULSE_INTENSITY_DEFAULT);








