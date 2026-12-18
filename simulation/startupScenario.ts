import WorldControllerData from "@/simulation/world/WorldControllerData";
import WorldGenerationsData from "@/simulation/generations/WorldGenerationsData";
import { MutationMode } from "@/simulation/creature/brain/MutationMode";
import AsexualRandomPopulation from "@/simulation/generations/population/AsexualRandomPopulation";
import InsideReproductionAreaSelection from "@/simulation/generations/selection/InsideReproductionAreaSelection";
import RectangleReproductionArea from "@/simulation/world/areas/reproduction/RectangleReproductionArea";
import RectangleObject from "@/simulation/world/objects/RectangleObject";
import WorldObject from "./world/objects/WorldObject";
import { WaterData } from "./water/WaterData";
import { SimulationData } from "./SimulationData";
import { CONSTANTS_DEFAULT } from "./constantsDefault";

/*
 * The default settings: the app opens with them, the headless runner starts from them,
 * and the tests build their own configuration from them (__tests__/support/testSimulationData.ts).
 */

const startupScenarioWorldGenerationsData : WorldGenerationsData = {
    simulationType: "generational",
    maxAge: 1000,
    populationStrategy: new AsexualRandomPopulation,
    selectionMethod: new InsideReproductionAreaSelection,
    initialPopulation: 1000,
    initialGenomeSize: 4,
    maxGenomeSize: 4,
    maxNumberNeurons: 1,
    mutationMode: MutationMode.wholeGene,
    mutationProbability: 0.05,
    deletionRatio: 0.5,
    geneInsertionDeletionProbability: 0.015,
    radiationHalfLife: 100,
    weightDriftProbability: 0,
    weightDriftStep: 0.25,
    speciesWeightThreshold: 0,
    enabledSensors: [
            "HorizontalPosition",
            "VerticalPosition",
            "Age",
            "Oscillator",
            "Random",
            "HorizontalSpeed",
            "VerticalSpeed",
            "HorizontalBorderDistance",
            "VerticalBorderDistance",
            "BorderDistance"
          ],
    enabledActions: [
            "MoveNorth",
            "MoveSouth",
            "MoveEast",
            "MoveWest",
            "RandomMove",
            "MoveForward"
          ],
    metabolismEnabled: false,
    phenotypeColorMode: "genome",
    plantGenes : [-2071543808,-2071486464], // random-2->photosynthesis, random-1->reproduction

    // state values 
    lastCreatureIdCreated: 0,
    lastCreatureCount: 0,
    lastSurvivorsCount: 0,
    lastFitnessMaxValue: 0,
    lastSurvivalRate: 0,
};

const startupScenarioWorldControllerData : WorldControllerData = {
        // initial values
        size: 100, 
        stepsPerGen: 300,


          // model values
          PHOTOSYNTHESIS_WATER_UPTAKE_PER_STEP : 0.1, //0.1 - 0.4
          MASS_AT_BIRTH_PLANT : 1,
          MASS_AT_BIRTH_ATTACK_PLANT : 3,
          MASS_MAX_MULTIPLE_MASS_AT_BIRT : 5,
          BIRTH_VARIATION : 0.2,   // each creature's maximum age and birth mass, ± up to 20 %

          MASS_BASAL_CONSUMPTION_PER_MASS : 0.01,   // share of its mass a creature spends every step, thinking or not
          MASS_BASAL_EXPONENT : 1,   // basal = the share above × mass ^ this; 0.75: Kleiber's law
          MASS_MIN_MULTIPLE_MASS_AT_BIRTH : 0.1,   // below 10 % of its birth mass a creature starves
          SENSOR_COSTS : {},   // in every step the brain runs, for each sensor it reads
          ACTION_COSTS : {},   // and for each action it is connected to
          THINK_COST_PER_CONNECTION : 0.002,   // and for each connection of its network
          SEARCH_COST_PER_CELL : 0.0001,   // each cell its searches read: up to 440 with DETECT_RADIUS 10, about one gene
          DETECT_RADIUS_MUTATION_STEP : 0.5,   // with the DetectRadius action: cells, before rounding

          STAMINA_DEFAULT : 1,   // a genome without a Stamina gene thinks every step
          STAMINA_MIN : 0.05,
          STAMINA_MUTATION_STEP : 0.05,

          MASS_AT_BIRTH_GENE_RANGE : 4,   // the BirthMass gene gives from 1/4 to 4 times the massAtBirth of plants or animals
          MASS_AT_BIRTH_MUTATION_STEP : 0.1,

          OSCILLATOR_PERIOD_GENE_RANGE : 4,   // the OscillatorPeriod gene gives a period from about 16 to 251 steps
          OSCILLATOR_PERIOD_MUTATION_STEP : 0.1,

          REPRODUCTION_COST_PER_MASS_TRY : 0.1,    
          REPRODUCTION_COST_PER_MASS_DO : 0.25, // 0.3
          REPRODUCTION_MULTIPLE_MASS_AT_BIRTH : 3,
          REPRODUCTION_OFFSPRING_MAX_DISTANCE_PERCENT : 4,   // the child is born as far as possible, up to 4 % of the world size (4 cells in 100)

          ACTION_ATTACK_OFFSET : 0.6,  // Attack fires if its output is greater

          MOVE_COST_PER_MASS : 0.8,   // every attempt, blocked or not
          MOVE_MULTIPLE_MASS_AT_BIRTH : 0, // 2,    // 2

          ATTACK_COST_PER_MASS : 0.007,   // every attack, × birth mass (0.021 for an animal born with 3)
          ATTACK_MIN_PREY_MASS_FACTOR : 2,      // 0
          // share of what is taken that becomes mass, by trophic level; the rest goes to the cloud
          ASSIMILATION_EFFICIENCY : {
            plant: { photosynthesis: 1 },   // plants never eat
            animal_small: { photosynthesis: 1, prey: 1 },
            animal_large: { photosynthesis: 1, prey: 1 },
          },
          ANIMAL_LARGE_BIRTH_FACTOR : 2,   // animals whose BirthMass gene gives at least ×2 are large

        // user values
        pauseBetweenSteps: 10,
        immediateSteps: 1,
        pauseBetweenGenerations: 0,
        // start again from generation 1 when no creature is alive
        restartWhen: "extinct",
        
        // state values
        simCode: "SC1",
        currentGen: 1,
        currentStep: 1,
        lastGenerationDuration: 0,
        totalTime: 0



    };

const startUpScenarioWaterData : WaterData = {
  waterFirstRainPerCell: 50,              // 10
  waterCellCapacity: 400,     // 20
  waterRainMaxPerCell:  50,            // 2
  waterTotalPerCell: 130,       // 
  waterEvaporationPerCellPerGeneration: 10, // 0
  rainType: "rainTypeUniform",
  rainSinePeriod: 1
};

const startupScenarioWorldObjectsData: WorldObject[] = [
          new RectangleReproductionArea(0.47, 0.01, 0.53, 1, true),
          new RectangleObject(0, 0.9, 0.01, 0.01),
      ];
    
export const startUpScenarioSimulationData : SimulationData = {
  constants: { ...CONSTANTS_DEFAULT },
  worldGenerationsData: startupScenarioWorldGenerationsData,
  worldControllerData: startupScenarioWorldControllerData,
  waterData : startUpScenarioWaterData,
  worldObjects: startupScenarioWorldObjectsData,
}
      