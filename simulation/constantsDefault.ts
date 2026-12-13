import type { GenusProbability } from "./generations/population/selectGenusBasedOnProbability";

/*
 * The constants of a simulation (advanced options not shown in the UI), as the startup scenario uses them.
 * This module imports nothing from the engine, so world objects can read the colors without a circular import.
 */
export const CONSTANTS_DEFAULT = {

  PRETTIFY_OUTPUT_TO_COPY : true,
  PRETTIFY_OUTPUT_TO_FILE : true,

  // -- log (Simulation → Log, see SimulationLog.ts); they apply at once
  LOG_SPECIES : true,   // write the file of species
  LOG_CREATURES : false,   // write the file of creatures
  LOG_INCLUDE_DEAD : true,   // creatures: also the ones that died
  LOG_EVERY_N_STEPS : 0,   // a recording also writes every this many steps; 0 only at the end of each generation
  LOG_CREATURE_GENOME : false,   // creatures: add the genome of each one
  LOG_SPECIES_CREATURE_LIST : false,   // species: add the keys of their living creatures
  LOG_LOCALE_STRING : 'es-ES',   // locale of the numbers (decimal separator)
  LOG_MAX_ROWS : 1000000,   // a recording stops at this many rows
  GREATEST_DISTANCE_SELECTION_TOP_SURVIVORS : 0.05,
  SELECTION_TOP_SURVIVORS : 0.05,
  GOAL_DISTANCE_SELECTION_TOP_SURVIVORS : 0.05,

  // -- population strategy
  POPULATION_DEFAULT_SPECIES : [] as { name: string, genome: number[], share?: number, generation1?: boolean, fixed?: number, zone?: number, labId?: string }[],   // species of the scenario: with generation1 (default true) DefaultSpeciesPopulation starts generation 1 with it, share (default 1) weighing how many creatures each gets; with fixed (0-100) every generation of any strategy has that % as copies of it; zone (a spawn zone number of the map, any when missing) is where its creatures of generation 1 and fixed copies are born; labId links it to its species of the Lab tab
  POPULATION_DEFAULT_GENUS : [] as GenusProbability[],   // used in RandomFixedGenePopulation, see DEFAULT_GENUS_PROBABILITIES

  SIM_CODE_LENGTH : 3,

  // -- objects
  colors : {
    reproduction: "rgba(0,0,255,0.1)",
    obstacle: "rgb(60, 60, 60)",
    rain: "rgba(0, 200, 255, 0.15)",
    spawn: "rgba(255, 255, 0, 0.1)",
    radiation: "rgba(170, 0, 255, 0.12)",
  },

  DETECT_RADIUS : 10,   // radius, in cells, at which creatures are detected (prey sensors, Threat, MoveToPrey, FleeOrChase).
                        // With the DetectRadius action, the largest radius its gene can give
};

// genus list given to POPULATION_DEFAULT_GENUS when Random Fixed Genera is chosen with an empty one,
// and to older files that lack it in the headless runner
export const DEFAULT_GENUS_PROBABILITIES : GenusProbability[] = [
  {genus: "plant", probability: 0.7},
  {genus: "animal_small", probability: 0.3},
];
