import WorldController from "@/simulation/world/WorldController";
import { SimulationData } from "@/simulation/SimulationData";
import { TEST_SIMULATION_DATA } from "./support/testSimulationData";
import DefaultSpeciesPopulation from "@/simulation/generations/population/DefaultSpeciesPopulation";
import Genome from "@/simulation/creature/brain/Genome";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { setSeed } from "@/simulation/helpers/random";
import { editorContext, genusOfGenes } from "@/simulation/creature/brain/genomeEditing";
import { PhenoTypeColorMode } from "@/simulation/creature/PhenoTypeColorMode";
import { speciesColor } from "@/components/simulation/tabs/scenario/speciesColor";

const gene = (sourceId: number, sinkId: number, weight: number) =>
  Genome.connectionToGene({ sourceType: NeuronType.SENSOR, sourceId, sinkType: NeuronType.ACTION, sinkId, weight });

const SPECIES = [
  { name: "a", genome: [gene(0, 0, 1), gene(1, 1, -1)] },
  { name: "b", genome: [gene(2, 0, 0.5)] },
];

const MODES: PhenoTypeColorMode[] = ["genome", "trophicLevel", "greenPlants", "mobility", "genus"];

describe("species colours of the Scenario tab", () => {
  beforeEach(() => setSeed(1234));

  test.each(MODES)("are those of the creatures of generation 1 in the %s mode", (mode) => {
    const simulationData: SimulationData = {
      ...TEST_SIMULATION_DATA,
      constants: { ...TEST_SIMULATION_DATA.constants, POPULATION_DEFAULT_SPECIES: SPECIES },
      worldGenerationsData: {
        ...TEST_SIMULATION_DATA.worldGenerationsData,
        populationStrategy: new DefaultSpeciesPopulation(),
        initialPopulation: 4,
        phenotypeColorMode: mode,
      },
      worldObjects: [],
    };
    const worldController = new WorldController(simulationData);
    worldController.currentGen = 1;
    const generations = worldController.generations;
    generations.populationStrategy.populate(generations);

    const context = editorContext(simulationData.worldGenerationsData, simulationData.worldControllerData);
    for (const { genome } of SPECIES) {
      const creature = generations.currentCreatures.find((c) => c.brain.genome.genes.join() === genome.join());
      expect(creature).toBeDefined();
      expect(speciesColor(genome, genusOfGenes(genome, context), mode)).toBe(creature!.getColor());
    }
  });
});
