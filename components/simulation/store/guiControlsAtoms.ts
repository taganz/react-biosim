import { atom } from "jotai";
import { RADIATION_PULSE_INTENSITY_DEFAULT, RADIATION_PULSE_RADIUS_DEFAULT } from "@/simulation/radiation/radiationDefaults";
import { BITTEN_MARK_COLOR_DEFAULT } from "@/simulation/world/BittenPlantMarks";

export const pauseBetweenStepsAtom = atom(0);
export const pauseBetweenGenerationsAtom = atom(0);
export const immediateStepsAtom = atom(1);
// paint the water of the empty cells on the world canvas (Simulation → Show water)
export const showWaterAtom = atom(false);
// paint the radiation of the cells on the world canvas (Simulation → Radiation)
export const showRadiationAtom = atom(false);
// a ring on the world for every birth with a mutated genome, in continuous runs (Simulation → Show mutations)
export const showMutationsAtom = atom(true);
// an outline, fading out, around every plant bitten in the last steps (Simulation → Show bitten plants)
export const showBittenPlantsAtom = atom(true);
// the colour of that outline; grey by default, so it does not stand out over the world
export const bittenPlantsColorAtom = atom(BITTEN_MARK_COLOR_DEFAULT);
// a click on the world sends a radiation pulse instead of selecting (Simulation → Radiation)
export const radiationToolAtom = atom(false);
export const radiationPulseRadiusAtom = atom(RADIATION_PULSE_RADIUS_DEFAULT);
export const radiationPulseIntensityAtom = atom(RADIATION_PULSE_INTENSITY_DEFAULT);








// the chart of the Simulation tab; more kinds of chart will come after "evolution"
export type SimulationChart = "evolution";
export const simulationChartAtom = atom<SimulationChart>("evolution");
// the evolution chart of the Simulation tab; null chooses it from the run (see EvolutionChart)
export type EvolutionChartKind = "fitness" | "filter" | "population" | "phase" | "water";
export const evolutionChartAtom = atom<EvolutionChartKind | null>(null);
// what the Population tab shows below the selection. An atom, so it is kept when switching tabs
export type PopulationView = "species" | "creature" | "cell" | "network" | "genome" | "top";
export const populationViewAtom = atom<PopulationView>("species");
