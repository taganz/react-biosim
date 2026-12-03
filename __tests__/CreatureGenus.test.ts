
import {Grid} from '../simulation/world/grid/Grid';
import Creature from "@/simulation/creature/Creature";
import WorldGenerations from "@/simulation/generations/WorldGenerations";
import WorldController from "@/simulation/world/WorldController";
import { SimulationData } from '@/simulation/SimulationData';
import { TEST_SIMULATION_DATA } from "./support/testSimulationData";
import Genome from '@/simulation/creature/brain/Genome';
import CreatureGenus from '@/simulation/creature/CreatureGenus';
import { Gene } from "@/simulation/creature/brain/Genome";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { ConnectionType } from "@/simulation/creature/brain/Connection";
import { genusOfBrain, trophicLevel, eats } from "@/simulation/creature/genus";

/* https://jestjs.io/docs/expect  */

describe('CreatureGenus', () => {
    
    let worldController : WorldController;
    let generations: WorldGenerations;
    let simulationData : SimulationData;
    let joeAt00: Creature;
    let grid : Grid;
    let genome : Genome;
    /*

          SOME PROBABILISTIC TEST HERE

    */
    let TEST_LOOPS = 50;
    //console.warn("doing some probabilistic tests... TEST_LOOPS=", TEST_LOOPS.toString());
    
    simulationData = TEST_SIMULATION_DATA;
    simulationData.worldGenerationsData.enabledActions = [
      "MoveNorth",        // 0
      "MoveSouth",        // 1
      "MoveEast",         // 2
      "MoveWest",         // 3
      "RandomMove",       // 4
      "MoveForward",      // 5
      "Photosynthesis",   // 6 
      "Reproduction",     // 7
      "Attack",           // 8
    ],
    simulationData.worldGenerationsData.enabledSensors = [
      "HorizontalPosition",       // 0
      "VerticalPosition",         // 1
      "Age",                      // 2
      "Oscillator",               // 3
      "Random",                   // 4
      "HorizontalSpeed",          // 5
      "VerticalSpeed",            // 6
      "HorizontalBorderDistance", // 7
      "VerticalBorderDistance",   // 8
      "BorderDistance",           // 9
      "TouchNorth",                    // 10
      "TouchEast",                    // 11
      "TouchSouth",                    // 12
      "TouchWest",                    // 13
      "Pain",                     // 14
      "PopulationDensity",        // 15
      "Mass"                     // 16
      
    ],
    simulationData.worldGenerationsData.mutationProbability = 0;
    simulationData.worldGenerationsData.deletionRatio = 0;
    simulationData.worldGenerationsData.geneInsertionDeletionProbability = 0;
    worldController = new WorldController(simulationData);
    generations = worldController.generations;
    grid = worldController.generations.grid;
    let genomePlant = new Genome([CreatureGenus.randomGeneForGenus(generations, "plant")]);
    let genomeMove = new Genome([CreatureGenus.randomGeneForGenus(generations, "animal")]);
    let joePlant = worldController.generations.newCreature([1, 0], true, genomePlant);


    //let longGeneArray : Gene[] = CreatureGenus.geneArrayForGenus(worldController.generations, "plant", 10);
    //console.log("longGeneArray:\n\n ", longGeneArray);
    //console.log("to connection:\n\n ",longGeneArray.map( (gene) => {Genome.geneToConnection(gene, generations).toString()}));
    //let joePlant = worldController.generations.newCreature([0, 0], new Genome(longGeneArray));

    beforeEach(() => {
        
      });

    afterEach(() => {
    });

    // DISPLAY geneToString
    //console.log("gene\n", geneToString(generations, gene), "\ngenus\n", genus);

    test.skip('DISPLAY Genus', () => {
      const genome : Genome = new Genome(CreatureGenus.geneArrayForGenus(generations, "animal_small", 20));
      console.log("genome: \n", genome.toString(generations));
    });
    // the action a gene drives, or null if it goes to a neuron
    const actionOf = (gene: Gene) => {
      const connection = Genome.geneToConnection(gene, generations);
      return connection.sinkType === NeuronType.ACTION ? generations.enabledActions[connection.sinkId] : null;
    };
    test('randomGeneForGenus(plant) drives an action compatible with plants', () => {
      for (let i=0; i<TEST_LOOPS;i++) {
        const action = actionOf(CreatureGenus.randomGeneForGenus(generations, "plant"));
        expect(action).not.toBeNull();
        expect(generations.actions.data[action!].compatibleGenus).toContain("plant");
      }
    });
    test('randomGeneForGenus(animal) drives an action compatible with animals', () => {
      for (let i=0; i<TEST_LOOPS;i++) {
        const action = actionOf(CreatureGenus.randomGeneForGenus(generations, "animal"));
        expect(action).not.toBeNull();
        expect(generations.actions.data[action!].compatibleGenus).toContain("animal");
      }
    });

    test('geneArrayForGenus - get correct genus from a long random plant genome (10 genes)', () => {
      let longGeneArray : Gene[] = CreatureGenus.geneArrayForGenus(worldController.generations, "plant", 10);
      const longGenome = new Genome(longGeneArray);
      //console.log("longGenome: \n\n", longGenome.toString(generations));
      let joePlant = worldController.generations.newCreature([0, 0], true, longGenome);
      //console.log("CreatureGenus.getGenus(joePlant.brain): ", CreatureGenus.getGenus(joePlant.brain));
      expect(CreatureGenus.getGenus(joePlant.brain)).toEqual("plant");
    });
    test('geneArrayForGenus - get correct genus from a long random small animal genome (10 genes)', () => {
      let longGeneArray : Gene[] = CreatureGenus.geneArrayForGenus(worldController.generations, "animal_small", 10);
      const longGenome = new Genome(longGeneArray);
      //console.log("longGenome: \nb", longGenome.toString(generations));
      let joePlant = worldController.generations.newCreature([0, 0], true, longGenome);
      //console.log("CreatureGenus.getGenus(joePlant.brain): ", CreatureGenus.getGenus(joePlant.brain));
      expect(trophicLevel(CreatureGenus.getGenus(joePlant.brain))).toEqual("animal_small");
    });

})

describe('genus of a brain', () => {
  const actions = ["MoveNorth", "Photosynthesis", "Attack", "BirthMass"] as const;
  const kinds: Record<string, "plant" | "animal" | null> = { Photosynthesis: "plant", Attack: "animal" };
  const toAction = (id: number): ConnectionType => ({ sourceType: NeuronType.SENSOR, sourceId: 0, sinkType: NeuronType.ACTION, sinkId: id, weight: 1 });
  const genusOf = (actionIds: number[], factor = 1, data = {}) =>
    genusOfBrain(actionIds.map(toAction), [...actions], (id) => kinds[actions[id]] ?? null, factor, data);

  test('Attack makes an animal, otherwise Photosynthesis a plant', () => {
    expect(genusOf([1])).toBe("plant");
    expect(genusOf([1, 2])).toBe("animal_small_still");
    expect(genusOf([0])).toBe("unknown");
  });
  test('a movement action makes an animal mobile; plants have no mobility', () => {
    expect(genusOf([2, 0])).toBe("animal_small_mobile");
    expect(genusOf([1, 0])).toBe("plant");
  });
  test('an animal is large from a birth mass factor of ANIMAL_LARGE_BIRTH_FACTOR, 2 if missing', () => {
    expect(genusOf([2], 1.99)).toBe("animal_small_still");
    expect(genusOf([2], 2)).toBe("animal_large_still");
    expect(genusOf([2, 0], 3, { ANIMAL_LARGE_BIRTH_FACTOR: 3 })).toBe("animal_large_mobile");
    expect(genusOf([2, 0], 2.5, { ANIMAL_LARGE_BIRTH_FACTOR: 3 })).toBe("animal_small_mobile");
    // a plant never has a size
    expect(genusOf([1], 4)).toBe("plant");
  });
  test('trophic levels and diet', () => {
    expect(trophicLevel("animal_large_mobile")).toBe("animal_large");
    expect(trophicLevel("animal_small_still")).toBe("animal_small");
    expect(eats("animal_small", "plant")).toBe(true);
    expect(eats("animal_small", "unknown")).toBe(true);
    expect(eats("animal_large", "animal_small")).toBe(true);
    expect(eats("animal_large", "plant")).toBe(false);
    expect(eats("animal_large", "animal_large")).toBe(false);
    expect(eats("animal_small", "animal_small")).toBe(false);
    expect(eats("plant", "plant")).toBe(false);
  });
});

describe('geneArrayForGenus for large animals', () => {
  const makeWorld = (extraActions: string[], controller = {}) => new WorldController({
    ...TEST_SIMULATION_DATA,
    worldObjects: [],
    worldControllerData: { ...TEST_SIMULATION_DATA.worldControllerData, ...controller },
    worldGenerationsData: { ...TEST_SIMULATION_DATA.worldGenerationsData, initialPopulation: 0,
      enabledActions: [...TEST_SIMULATION_DATA.worldGenerationsData.enabledActions, ...extraActions] as never },
  });

  test('with BirthMass, a large animal gets a BirthMass gene that makes it large', () => {
    const world = makeWorld(["BirthMass"]);
    for (let i = 0; i < 20; i++) {
      const genes = CreatureGenus.geneArrayForGenus(world.generations, "animal_large", 4);
      const creature = world.generations.newCreature([i % 10, Math.floor(i / 10)], true, new Genome(genes));
      expect(creature.trophicLevel).toBe("animal_large");
      expect(creature.brain.birthMassFactor).toBeGreaterThanOrEqual(2);
    }
  });
  test('without BirthMass, or with a range that cannot reach the factor, it is built as a small animal', () => {
    for (const world of [makeWorld([]), makeWorld(["BirthMass"], { MASS_AT_BIRTH_GENE_RANGE: 1.5 })]) {
      const genes = CreatureGenus.geneArrayForGenus(world.generations, "animal_large", 4);
      const creature = world.generations.newCreature([0, 0], true, new Genome(genes));
      expect(creature.trophicLevel).toBe("animal_small");
    }
  });
  test('largeAnimalWeight is the lowest weight that makes an animal large', () => {
    expect(CreatureGenus.largeAnimalWeight({ MASS_AT_BIRTH_GENE_RANGE: 4, ANIMAL_LARGE_BIRTH_FACTOR: 2 })).toBeCloseTo(2, 3);
    expect(CreatureGenus.largeAnimalWeight({ MASS_AT_BIRTH_GENE_RANGE: 1.5, ANIMAL_LARGE_BIRTH_FACTOR: 2 })).toBeNull();
    expect(CreatureGenus.largeAnimalWeight({ ANIMAL_LARGE_BIRTH_FACTOR: 1 })).toBe(0);
  });
});
