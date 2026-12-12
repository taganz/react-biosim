import Creature from "@/simulation/creature/Creature";
import Genome from "@/simulation/creature/brain/Genome";
import CreatureGenus, { GenusKind as Genus } from "@/simulation/creature/CreatureGenus";
import { creatureMassBalance, creatureRealMass } from "@/simulation/generations/creatureQueries";
import { GridPosition } from "@/simulation/world/grid/Grid";
import WorldController from "@/simulation/world/WorldController";
import { TEST_SIMULATION_DATA } from "./support/testSimulationData";

/* with metabolism, the mass balance of every creature (start + gains âˆ’ costs) must end at its
   real mass: its mass while it lives, the mass it had when it died otherwise */

const EFFICIENCY = {
  plant: { photosynthesis: 0.8 },
  animal_small: { photosynthesis: 0.5, prey: 0.6 },
  animal_large: { photosynthesis: 0.5, prey: 0.6 },
};

describe("mass balance", () => {
  let worldController: WorldController;

  beforeEach(() => {
    jest.useFakeTimers();
    // WorldController schedules with window.setTimeout
    (globalThis as any).window = globalThis;
    jest.spyOn(console, "log").mockImplementation(() => {});
    jest.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    worldController.pause();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  function expectBalanced(creature: Creature) {
    expect(creatureMassBalance(creature).end).toBeCloseTo(creatureRealMass(creature), 6);
  }

  describe("a single attack", () => {
    beforeEach(() => {
      worldController = new WorldController({
        ...TEST_SIMULATION_DATA,
        worldObjects: [],
        worldControllerData: { ...TEST_SIMULATION_DATA.worldControllerData, size: 5, ASSIMILATION_EFFICIENCY: EFFICIENCY },
        worldGenerationsData: { ...TEST_SIMULATION_DATA.worldGenerationsData, initialPopulation: 0, metabolismEnabled: true },
      });
    });

    function spawn(genus: Genus, position: GridPosition): Creature {
      const genome = new Genome([CreatureGenus.mainGeneForGenus(worldController.generations, genus)]);
      return worldController.generations.newCreature(position, true, genome);
    }

    test("a prey eaten whole ends its balance at 0, the bite as a loss", () => {
      const attacker = spawn("animal", [2, 2]);
      const prey = spawn("plant", [3, 2]);
      const preyMass = prey.mass;

      attacker.attack(1, attacker.findPreyDirection());

      expect(prey.isAlive).toBe(false);
      expect(prey._mass.massAtDeath).toBe(0);
      expect(prey._mass.takenByPredator).toBeCloseTo(preyMass);
      expectBalanced(prey);
      expectBalanced(attacker);
      // of what it took, 60 % became mass and the rest went to the cloud
      const taken = prey._mass.takenByPredator;
      expect(attacker.waterFromPlants).toBeCloseTo(taken * 0.6);
      expect(attacker._mass.totalNotAssimilated).toBeCloseTo(taken * 0.4);
    });

    test("a prey that survives a bite stays balanced", () => {
      const attacker = spawn("animal", [2, 2]);
      const prey = spawn("plant", [3, 2]);
      attacker._mass._mass = attacker._mass._maxMass - 0.3;
      prey._mass.setStartMass(2);

      attacker.attack(1, attacker.findPreyDirection());

      expect(prey.isAlive).toBe(true);
      expect(prey._mass.takenByPredator).toBeCloseTo(0.3 / 0.6);
      expectBalanced(prey);
    });

    test("a prey bitten below its minimum mass dies, balanced, its rest back to its cell", () => {
      const attacker = spawn("animal", [2, 2]);
      const prey = spawn("plant", [3, 2]);
      const total = worldController.worldWater.totalWater;
      // the bite takes 0.5: the plant keeps 0.1, below its minimum of 0.1 × 2
      attacker._mass._mass = attacker._mass._maxMass - 0.3;
      prey._mass.setStartMass(0.6);

      attacker.attack(1, attacker.findPreyDirection());

      expect(prey.isAlive).toBe(false);
      expect(prey.deathCause).toBe("attacked");
      expect(prey._mass.massAtDeath).toBeCloseTo(0.1);
      expectBalanced(prey);
      expect(worldController.worldWater.totalWater).toBeCloseTo(total);
    });

    test("photosynthesis counts what it does not assimilate", () => {
      const plant = spawn("plant", [1, 1]);
      plant.photosynthesis(1);

      expect(plant.waterFromPhotosynthesis).toBeGreaterThan(0);
      expect(plant._mass.totalNotAssimilated).toBeCloseTo(plant.waterFromPhotosynthesis * 0.2 / 0.8);
      expectBalanced(plant);
    });
  });

  test.each(["continuous", "generational"] as const)("every creature is balanced in a %s run", async (simulationType) => {
    const sim = {
      ...TEST_SIMULATION_DATA,
      worldObjects: [],
      worldControllerData: {
        ...TEST_SIMULATION_DATA.worldControllerData,
        size: 30, stepsPerGen: 1000, pauseBetweenSteps: 0, immediateSteps: 1, pauseBetweenGenerations: 0,
        // a fixed seed: with a random one, now and then no creature died in the 80 steps
        seed: 1,
        // low enough that plants reproduce
        REPRODUCTION_MULTIPLE_MASS_AT_BIRTH: 3,
        ASSIMILATION_EFFICIENCY: EFFICIENCY,
      },
      worldGenerationsData: {
        ...TEST_SIMULATION_DATA.worldGenerationsData,
        initialPopulation: 150, simulationType, metabolismEnabled: true,
      },
    };
    worldController = new WorldController(sim);
    worldController.startRun(sim);
    worldController.pause();

    const runId = (worldController as any)._runId;
    for (let i = 0; i < 80; i++) {
      if (await (worldController as any).runStep(runId) === "restarted") throw new Error("everybody died");
    }

    const generations = worldController.generations;
    const creatures = [...generations.currentCreatures, ...generations.speciesRegistry.deadThisGeneration];
    expect(generations.currentCreatures.length).toBeGreaterThan(0);
    expect(generations.speciesRegistry.deadThisGeneration.length).toBeGreaterThan(0);
    for (const creature of creatures) expectBalanced(creature);
    expect(creatures.some((creature) => creature._mass.totalNotAssimilated > 0)).toBe(true);
  });
});
