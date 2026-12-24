import {Option} from "../../../components/global/inputs/Dropdown";
import SelectionMethod from "@/simulation/generations/selection/SelectionMethod";
import InsideReproductionAreaSelection from "@/simulation/generations/selection/InsideReproductionAreaSelection";
import ReproductionSelection from "@/simulation/generations/selection/ReproductionSelection";
import GreatestDistanceSelection from "@/simulation/generations/selection/GreatestDistanceSelection"
import GreatestMassSelection from "@/simulation/generations/selection/GreatestMassSelection";
import GoalDistanceSelection from "@/simulation/generations/selection/GoalDistanceSelection";
import PlantMassEatenSelection from "@/simulation/generations/selection/PlantMassEatenSelection";
import AnimalMassEatenSelection from "@/simulation/generations/selection/AnimalMassEatenSelection";
import AliveSelection from "@/simulation/generations/selection/AliveSelection";
import GeneTraitSelection from "@/simulation/generations/selection/GeneTraitSelection";
import PreyCaughtSelection from "@/simulation/generations/selection/PreyCaughtSelection";
import MostChildrenSelection from "@/simulation/generations/selection/MostChildrenSelection";
import EnergyEfficiencySelection from "@/simulation/generations/selection/EnergyEfficiencySelection";
import HuntingEfficiencySelection from "@/simulation/generations/selection/HuntingEfficiencySelection";
import PhotosynthesisSelection from "@/simulation/generations/selection/PhotosynthesisSelection";
import SimplestBrainSelection from "@/simulation/generations/selection/SimplestBrainSelection";
import RandomSelection from "@/simulation/generations/selection/RandomSelection";

export interface SelectionMethodOption extends Option {
  description: string;
  // it ignores mass, so with metabolism creatures starve before the selection (see docs)
  withoutMetabolismOnly?: boolean;
}

export const selectionMethodOptions: SelectionMethodOption[] = [
  {value: "InsideReproductionAreaSelection", label: "Inside Reproduction Area", withoutMetabolismOnly: true,
    description: "Creatures alive inside a reproduction area at the last step of the generation survive. Not available with metabolism."},
  {value: "GreatestDistanceSelection", label: "Greatest Distance (in dev)",
    description: "The 5% of creatures with the highest distance index, which rewards long straight runs, survive."},
  {value: "GoalDistanceSelection", label: "Goal Distance",
    description: "The 5% of creatures that got closest to a reproduction area, counting the steps along free cells around the obstacles (a maze), survive."},
  {value: "GreatestMassSelection", label: "Greatest Mass (hervivores only)",
    description: "Only animals can survive: the heaviest ones, as many as 5% of all creatures."},
  {value: "PlantMassEatenSelection", label: "Plant Mass Eaten",
    description: "The living creatures that gained the most mass eating plants survive, as many as 5% of all creatures. Creatures that ate no plant never survive."},
  {value: "AnimalMassEatenSelection", label: "Animal Mass Eaten",
    description: "The living creatures that gained the most mass eating other animals survive, as many as 5% of all creatures. Creatures that ate no animal never survive."},
  {value: "AliveSelection", label: "Alive at the End",
    description: "Every creature alive at the last step of the generation survives, wherever it is. Use it with metabolism: the creatures that do not get enough water or food die before the end."},
  {value: "GeneTraitSelection", label: "Gene Trait",
    description: "The living creatures with the highest (or lowest) value of a trait gene (Stamina, Mass at birth, Detect radius or Oscillator period) survive, as many as 5% of all creatures. The trait's action must be enabled, or every creature has the same value and the survivors are picked at random."},
  {value: "PreyCaughtSelection", label: "Prey Caught",
    description: "The living creatures that killed the most animals survive, as many as 5% of the creatures that evolve; if too few killed any, the rest are picked at random. The fitness is the prey caught by all of them. Meant for hunters among fixed prey."},
  {value: "MostChildrenSelection", label: "Most Children",
    description: "The living creatures that had the most children with the Reproduction action survive, as many as 5% of all creatures. Creatures without children never survive. Use it with metabolism, or no creature can reproduce."},
  {value: "EnergyEfficiencySelection", label: "Energy Efficiency",
    description: "The living creatures that gained the most mass for each unit they spent living, thinking, moving and attacking survive, as many as 5% of all creatures. Creatures that gained no mass never survive. Use it with metabolism, or no creature gains mass."},
  {value: "HuntingEfficiencySelection", label: "Hunting Efficiency",
    description: "The living creatures that killed the most animals per attack survive, as many as 5% of all creatures. Those that killed fewer than 3 come after the rest, ranked by kills and by how close they end to a prey. Use it with metabolism: without it every attack kills."},
  {value: "PhotosynthesisSelection", label: "Photosynthesis",
    description: "The living creatures that gained the most mass from photosynthesis survive, as many as 5% of all creatures. Creatures that gained none never survive. Use it with metabolism, or no creature gains mass."},
  {value: "SimplestBrainSelection", label: "Simplest Brain",
    description: "Of the living creatures inside a reproduction area at the last step (anywhere, on a map without one), those whose brain computes the fewest connections per step survive, as many as 5% of all creatures. Start them outside the area, or brains that do nothing win."},
  {value: "RandomSelection", label: "Random",
    description: "Half of the living creatures, drawn at random, survive, whatever their genes: nothing is selected, so the genes change only by chance (genetic drift)."},
  {value: "ReproductionSelection", label: "Reproduction",
    description: "Creatures born during the generation with the Reproduction action survive. The water is not reset between generations."},
];

// the method used instead when metabolism is turned on with one that does not allow it
export const METABOLISM_FALLBACK_SELECTION = "ReproductionSelection";

export function isSelectionAllowed(name: string, metabolismEnabled: boolean): boolean {
  return !metabolismEnabled || !selectionMethodOptions.find((option) => option.value === name)?.withoutMetabolismOnly;
}

// Mapping from values to constructor functions
export const selectionMap: { [key: string]: () => SelectionMethod } = {
  "InsideReproductionAreaSelection": () => new InsideReproductionAreaSelection(),
  "GreatestDistanceSelection": () => new GreatestDistanceSelection(),
  "GoalDistanceSelection": () => new GoalDistanceSelection(),
  "GreatestMassSelection": () => new GreatestMassSelection(),
  "PlantMassEatenSelection": () => new PlantMassEatenSelection(),
  "AnimalMassEatenSelection": () => new AnimalMassEatenSelection(),
  "PreyCaughtSelection": () => new PreyCaughtSelection(),
  "MostChildrenSelection": () => new MostChildrenSelection(),
  "EnergyEfficiencySelection": () => new EnergyEfficiencySelection(),
  "HuntingEfficiencySelection": () => new HuntingEfficiencySelection(),
  "PhotosynthesisSelection": () => new PhotosynthesisSelection(),
  "SimplestBrainSelection": () => new SimplestBrainSelection(),
  "ReproductionSelection": () => new ReproductionSelection(),
  "AliveSelection": () => new AliveSelection(),
  "GeneTraitSelection": () => new GeneTraitSelection(),
  "RandomSelection": () => new RandomSelection(),
};



export function selectSelectionMethod(value: string): SelectionMethod {
  const strategyConstructor = selectionMap[value];
  if (strategyConstructor) {
    return strategyConstructor();
  } else {
    console.warn("selectionMethodObjectList invalid value: ", value);
    return new InsideReproductionAreaSelection(); // default case
  }
}
