import Creature from "../../creature/Creature";
import { isAnimal } from "../../creature/genus";
import { shuffle } from "../../helpers/random";
import { SelectionRanking, valueRanking } from "./SelectionRanking";
import { geneTraitRanking } from "./geneTraitRanking";
import { huntingEfficiencyRanking, preyCaughtRanking } from "./huntingRankings";

// with every cost set to 0 a creature spends nothing: it counts as if it had spent this share of its birth mass
const MIN_SPENT_PER_BIRTH_MASS = 0.01;

/**
 * Mass gained (photosynthesis and prey) ÷ mass spent living (basal consumption, thinking, moving and
 * attacking). Reproduction is left out: it is where the gain goes, not a cost of getting it
 */
function energyEfficiency(creature: Creature): number {
  const mass = creature._mass;
  const gained = creature.waterFromPhotosynthesis + creature.waterFromPlants + creature.waterFromAnimals;
  const spent = mass.totalBasal + mass.totalThinking + mass.totalMoving + mass.totalAttacking;
  return gained / Math.max(spent, creature.massAtBirth * MIN_SPENT_PER_BIRTH_MASS);
}

/** connections its brain computes per step, on average: those of its network × its stamina */
function brainActivity(creature: Creature): number {
  return creature.brain.brain.connections.length * creature.brain.stamina;
}

/** In the order of the list of the Scenario tab */
export const selectionRankings: SelectionRanking[] = [
  { name: "NoRanking", label: "No ranking" },
  // neutral: the share of each genome changes only by chance (genetic drift)
  { name: "RandomRanking", label: "Random", rank: (candidates) => shuffle(candidates) },
  valueRanking({ name: "GreatestDistanceRanking", label: "Greatest Distance", value: (creature) => creature.distanceCovered }),
  // the goal are the reproduction areas, measured along the free cells
  valueRanking({ name: "GoalDistanceRanking", label: "Goal Distance", value: (creature) => creature.goalProgress, tracksGoalDistance: true }),
  // animals only: any other creature counts as 0
  valueRanking({ name: "GreatestMassRanking", label: "Greatest Mass (animals only)", onlyPositive: true,
    value: (creature) => isAnimal(creature._genus) ? creature.mass : 0 }),
  valueRanking({ name: "PhotosynthesisRanking", label: "Photosynthesis", onlyPositive: true, value: (creature) => creature.waterFromPhotosynthesis }),
  valueRanking({ name: "PlantMassEatenRanking", label: "Plant Mass Eaten", onlyPositive: true, value: (creature) => creature.waterFromPlants }),
  valueRanking({ name: "AnimalMassEatenRanking", label: "Animal Mass Eaten", onlyPositive: true, value: (creature) => creature.waterFromAnimals }),
  preyCaughtRanking,
  huntingEfficiencyRanking,
  valueRanking({ name: "EnergyEfficiencyRanking", label: "Energy Efficiency", onlyPositive: true, value: energyEfficiency, fitnessFactor: 100 }),
  valueRanking({ name: "MostChildrenRanking", label: "Most Children", onlyPositive: true, value: (creature) => creature.childrenCount }),
  geneTraitRanking,
  valueRanking({ name: "SimplestBrainRanking", label: "Simplest Brain", lowest: true, value: brainActivity }),
];
