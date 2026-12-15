import type { SensorName } from "../creature/brain/CreatureSensors";
import type { ActionName } from "../creature/brain/CreatureActions";
import type { KnownTrophicLevel } from "../creature/genus";

/**
 * When the run starts again from generation 1. Every criterion includes the extinction.
 * - extinct: no creature is alive.
 * - noAnimals: no animal is alive (only plants, or unknown creatures, are left).
 * - noLargeAnimals: no large animal is alive (only plants and small animals are left).
 * The last two apply only once the run has had animals (large ones), so that a run
 * without them is not restarted at its first step.
 */
export type RestartCriterion = "extinct" | "noAnimals" | "noLargeAnimals";

/** share of what a creature takes that becomes its own mass: from its cell by photosynthesis, or from its prey */
export type AssimilationEfficiency = { photosynthesis?: number, prey?: number };




export default interface WorldControllerData {
    // initial values
    size: number; 
    stepsPerGen: number;

    // model values
    PHOTOSYNTHESIS_WATER_UPTAKE_PER_STEP : number, 
    MASS_AT_BIRTH_PLANT : number, 
    MASS_AT_BIRTH_ATTACK_PLANT : number, 
    MASS_MAX_MULTIPLE_MASS_AT_BIRT : number, 
    /** each creature's own maximum age and birth mass are the settings times factors drawn at birth,
     *  each between 1 - this and 1 + this (0 to 0.9). Missing: 0.2 */
    BIRTH_VARIATION? : number,
    
    /** share of its mass (0 to 1) a creature spends in every step, whether its brain runs or not. Missing: 0 */
    MASS_BASAL_CONSUMPTION_PER_MASS? : number,
    /** exponent of the mass in the basal consumption: MASS_BASAL_CONSUMPTION_PER_MASS × mass ^ this (0 to 2).
     *  1: proportional to mass; 0.75: Kleiber's law. Missing: 1 */
    MASS_BASAL_EXPONENT? : number,
    /** a creature dies out of mass (starves) when its mass falls below this × its birth mass (0 to 1).
     *  0: only when it has no mass left. Missing: 0.1 */
    MASS_MIN_MULTIPLE_MASS_AT_BIRTH? : number,
    /** mass spent in every step the brain runs, by name, for each sensor it reads and each action it is
     *  connected to. Missing: 0 */
    SENSOR_COSTS? : Partial<Record<SensorName, number>>,
    ACTION_COSTS? : Partial<Record<ActionName, number>>,
    /** mass spent in every step the brain runs for each connection of its final network. Missing: 0 */
    THINK_COST_PER_CONNECTION? : number,
    /** mass spent for each cell the searches of the brain read (prey sensors and MoveToPrey; Threat and
     *  FleeOrChase), in the steps it runs. Missing: 0 */
    SEARCH_COST_PER_CELL? : number,
    /** with the DetectRadius action enabled: a mutation of the DetectRadius gene moves the radius up to
     *  this many cells (before rounding). Missing: 0.5 */
    DETECT_RADIUS_MUTATION_STEP? : number,

    /** with the Stamina action enabled: stamina of a genome without a Stamina gene (0 to 1). Missing: 1 */
    STAMINA_DEFAULT? : number,
    /** with the Stamina action enabled: the lowest stamina a gene can give (0 to 1). Missing: 0.05 */
    STAMINA_MIN? : number,
    /** with the Stamina action enabled: a mutation of the Stamina gene moves the stamina up to this much. Missing: 0.05 */
    STAMINA_MUTATION_STEP? : number,

    /** with the BirthMass action enabled: the BirthMass gene multiplies the massAtBirth of plants or animals by
     *  a factor from 1 / this to this (weight 0: 1). Missing: 4 */
    MASS_AT_BIRTH_GENE_RANGE? : number,
    /** with the BirthMass action enabled: a mutation of the BirthMass gene multiplies or divides the
     *  massAtBirth by up to 1 + this. Missing: 0.1 */
    MASS_AT_BIRTH_MUTATION_STEP? : number,

    /** with the OscillatorPeriod action enabled: the OscillatorPeriod gene multiplies the period of the
     *  Oscillator sensor (about 63 steps) by a factor from 1 / this to this (weight 0: 1). Missing: 4 */
    OSCILLATOR_PERIOD_GENE_RANGE? : number,
    /** with the OscillatorPeriod action enabled: a mutation of the OscillatorPeriod gene multiplies or
     *  divides the period by up to 1 + this. Missing: 0.1 */
    OSCILLATOR_PERIOD_MUTATION_STEP? : number,

    REPRODUCTION_COST_PER_MASS_TRY : number, 
    REPRODUCTION_COST_PER_MASS_DO : number, 
    REPRODUCTION_MULTIPLE_MASS_AT_BIRTH : number,
    /** the child of the Reproduction action is born in a free cell as far as possible from the parent,
     *  up to this percentage of the world size (rounded, at least 1 cell: only the 8 cells around). Missing: 4 */
    REPRODUCTION_OFFSPRING_MAX_DISTANCE_PERCENT? : number,

    ACTION_ATTACK_OFFSET : number,

    /** mass lost by every move attempt, blocked or not, as a multiple of birth mass */
    MOVE_COST_PER_MASS : number,
    MOVE_MULTIPLE_MASS_AT_BIRTH : number, 

    /** mass lost by every attack, successful or not, as a multiple of birth mass */
    ATTACK_COST_PER_MASS : number,
    ATTACK_MIN_PREY_MASS_FACTOR : number
    /** by trophic level, the share of the water taken by photosynthesis and of the prey eaten that
     *  becomes mass; the rest goes to the cloud. Missing: 1 */
    ASSIMILATION_EFFICIENCY? : Partial<Record<KnownTrophicLevel, AssimilationEfficiency>>
    /** an animal whose BirthMass gene gives at least this factor is large, otherwise small. Missing: 2 */
    ANIMAL_LARGE_BIRTH_FACTOR? : number

    // user values
    pauseBetweenSteps: number;
    immediateSteps: number;
    pauseBetweenGenerations: number;
    
    // state values
    simCode: string;
    currentGen: number;
    currentStep: number;
    lastGenerationDuration: number;
    totalTime: number;

    /** seed of the random generator: set it to repeat a run. Missing: a new random seed for every run */
    seed?: number;
    /** when the run starts again from generation 1. Missing: "extinct" */
    restartWhen?: RestartCriterion;
    /** seed the saved run used, and the generator state when it was saved (missing in older files) */
    runSeed?: number;
    rngState?: number;
    

}