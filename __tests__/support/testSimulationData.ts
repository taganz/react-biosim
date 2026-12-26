import { startUpScenarioSimulationData as startup } from "@/simulation/startupScenario";
import { SimulationData } from "@/simulation/SimulationData";
import RectangleObject from "@/simulation/world/objects/RectangleObject";
import Genome from "@/simulation/creature/brain/Genome";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { selectionMethodOf } from "@/simulation/generations/selection/SelectionMethod";
import AsexualRandomPopulation from "@/simulation/generations/population/AsexualRandomPopulation";
import DefaultSpeciesPopulation from "@/simulation/generations/population/DefaultSpeciesPopulation";
import { basicPlant, fromLabSpecies } from "@/simulation/lab/labSpecies";
import { decodingFromData } from "@/simulation/creature/brain/geneTranslation";

/*
 * Settings the tests start from: the startup scenario with the changes the tests rely on.
 * A small world, metabolism off and free, big brains, every sensor and action enabled.
 * Tests that need other values copy this object and change them.
 */
export const TEST_SIMULATION_DATA : SimulationData = {
  constants: {
    ...startup.constants,
    POPULATION_DEFAULT_SPECIES: [
      {name: "random-random attack_plant", genome: [Genome.connectionToGene({sourceType: NeuronType.SENSOR, sourceId: 4, sinkType: NeuronType.ACTION, sinkId: 4, weight: 1})]},
    ],
  },
  worldControllerData: {
    ...startup.worldControllerData,
    size: 50,
    MASS_AT_BIRTH_ATTACK_PLANT: 2,
    MASS_MAX_MULTIPLE_MASS_AT_BIRT: 10,
    BIRTH_VARIATION: 0,   // exact birth masses; tests of the variation set it
    MASS_BASAL_CONSUMPTION_PER_MASS: 0,
    THINK_COST_PER_CONNECTION: 0,
    SEARCH_COST_PER_CELL: 0,
    MOVE_COST_PER_MASS: 0,
    MOVE_MULTIPLE_MASS_AT_BIRTH: 1,
    simCode: "XXX",
    currentGen: 0,
  },
  worldGenerationsData: {
    ...startup.worldGenerationsData,
    populationStrategy: new AsexualRandomPopulation(),
    selectionMethod: selectionMethodOf("AliveFilter", "GreatestMassRanking"),
    initialPopulation: 500,
    maxGenomeSize: 20,
    maxNumberNeurons: 15,
    mutationProbability: 0.25,
    geneInsertionDeletionProbability: 0.1,
    enabledSensors: [
      "HorizontalPosition", "VerticalPosition", "Age", "Oscillator", "Random",
      "HorizontalSpeed", "VerticalSpeed", "HorizontalBorderDistance", "VerticalBorderDistance", "BorderDistance",
      "TouchNorth", "TouchEast", "TouchSouth", "TouchWest", "PopulationDensity", "Mass",
      "PreyDistance", "PreyNorth", "PreyEast", "PreySouth", "PreyWest",
      // PredatorDistance and PredatorDirection are not implemented yet
    ],
    enabledActions: [
      "MoveNorth", "MoveSouth", "MoveEast", "MoveWest", "RandomMove", "MoveForward",
      "Photosynthesis", "Reproduction", "Attack",
    ],
    plantGenes: [...startup.worldGenerationsData.plantGenes],
    phenotypeColorMode: "trophicLevel",
  },
  waterData: {
    ...startup.waterData,
    waterFirstRainPerCell: 10,
    waterCellCapacity: 20,
    waterRainMaxPerCell: 2,
    waterTotalPerCell: 20,
  },
  // the bottom of the map divided in 5 columns
  worldObjects: [
    new RectangleObject(0.1, 0.6, 0.04, 0.4),
    new RectangleObject(0.3, 0.6, 0.04, 0.4),
    new RectangleObject(0.5, 0.6, 0.04, 0.4),
    new RectangleObject(0.7, 0.6, 0.04, 0.4),
    new RectangleObject(0.9, 0.6, 0.04, 0.4),
  ],
};

/**
 * The data with generation 1 made by Lab Species of 80% basic plants and 20% small animals (a sensor
 * driving Attack), as the removed Plants and Animals strategy did, for tests that need creatures that
 * feed and reproduce
 */
export function withTestPlants(data: SimulationData): SimulationData {
  const decoding = decodingFromData(data.worldGenerationsData);
  const plant = fromLabSpecies(basicPlant({ id: "plant", name: "plant", source: "test" }), decoding).genes;
  const animal = [Genome.connectionToGene({
    sourceType: NeuronType.SENSOR, sourceId: 0, sinkType: NeuronType.ACTION, sinkId: decoding.actions.indexOf("Attack"), weight: 1,
  })];
  return {
    ...data,
    constants: { ...data.constants, POPULATION_DEFAULT_SPECIES: [
      { name: "animal", genome: animal }, { name: "plant", genome: plant, share: 4 },
    ] },
    worldGenerationsData: { ...data.worldGenerationsData, populationStrategy: new DefaultSpeciesPopulation() },
  };
}

/** a deep copy of TEST_SIMULATION_DATA; the selection method is shared, since its filter and ranking are functions */
export function cloneTestSimulationData(): SimulationData {
  const { selectionMethod, ...generations } = TEST_SIMULATION_DATA.worldGenerationsData;
  const copy = structuredClone({ ...TEST_SIMULATION_DATA, worldGenerationsData: generations });
  return { ...copy, worldGenerationsData: { ...copy.worldGenerationsData, selectionMethod } };
}
