import { random } from "@/simulation/helpers/random";
import { KnownTrophicLevel } from "@/simulation/creature/genus";


// an entry of POPULATION_DEFAULT_GENUS: genus is a trophic level (plant, animal_small, animal_large)
export type GenusProbability = {
    genus: KnownTrophicLevel;
    probability: number;
  };

export function selectGenusBasedOnProbability(genera: GenusProbability[]) : KnownTrophicLevel {
    const value = random();
  
    let cumulativeProbability = 0;
    for (const genus of genera) {
      cumulativeProbability += genus.probability;
      // Check if the random number is less than the cumulative probability
      if (value < cumulativeProbability) {
        return genus.genus;
      }
    }
    // Fallback in case of any rounding error in probabilities
    return genera[genera.length - 1].genus;
  }