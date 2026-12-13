import {Option} from "../../../components/global/inputs/Dropdown";
import PopulationStrategy from "@/simulation/generations/population/PopulationStrategy";
import AsexualRandomPopulation from "@/simulation/generations/population/AsexualRandomPopulation";
import AsexualZonePopulation from "@/simulation/generations/population/AsexualZonePopulation";
import DefaultSpeciesPopulation from "./DefaultSpeciesPopulation";

export const populationStrategyOptions: Option[] = [
  {value: "AsexualRandomPopulation", label: "Asexual Random"},
  {value: "AsexualZonePopulation", label: "Asexual Zone"},
  // keeps its saved name, from when it was called Default Species
  {value: "DefaultSpeciesPopulation", label: "Lab Species"},
];

// Mapping from values to constructor functions
export const populationMap: { [key: string]: () => PopulationStrategy } = {
  "AsexualRandomPopulation": () => new AsexualRandomPopulation(),
  "AsexualZonePopulation": () => new AsexualZonePopulation(),
  "DefaultSpeciesPopulation": () => new DefaultSpeciesPopulation(),
};



export function selectPopulationStrategy(value: string): PopulationStrategy {
  const strategyConstructor = populationMap[value];
  if (strategyConstructor) {
    return strategyConstructor();
  } else {
    console.warn("onSelectPopulationStrategy invalid value: ", value);
    return new AsexualRandomPopulation(); // default case
  }
}