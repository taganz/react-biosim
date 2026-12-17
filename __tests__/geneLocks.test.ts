import Genome, { Gene } from "@/simulation/creature/brain/Genome";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { MutationMode } from "@/simulation/creature/brain/MutationMode";
import { decodeGene } from "@/simulation/creature/brain/buildNetwork";
import { lockRulesFor, readLocks, sameLocks } from "@/simulation/creature/brain/geneLocks";
import { setSeed } from "@/simulation/helpers/random";
import WorldController from "@/simulation/world/WorldController";
import { SimulationData } from "@/simulation/SimulationData";
import { TEST_SIMULATION_DATA } from "./support/testSimulationData";
import { selectPopulationStrategy } from "@/simulation/generations/population/populationStrategyOptions";
import SelectionMethod from "@/simulation/generations/selection/SelectionMethod";
import Creature from "@/simulation/creature/Creature";
import serializeSpecies, { deserializeSpecies } from "@/simulation/serialization/formatters/speciesSerialization";
import { allGeneLists, loadLab, saveLab, toggleLock, toLabSpecies, withGenes } from "@/simulation/lab/labSpecies";
import { Generation1Entry, linkGeneration1 } from "@/simulation/lab/labGeneration1";

/* Locked sensors and actions: a mutation never takes from a genome the last gene of one */

const connection = (sourceType: number, sourceId: number, sinkType: number, sinkId: number, weight = 1) =>
  Genome.connectionToGene({ sourceType, sourceId, sinkType, sinkId, weight });
const sensorToAction = (sensorId: number, actionId: number, weight = 1) =>
  connection(NeuronType.SENSOR, sensorId, NeuronType.ACTION, actionId, weight);

const decoding = {
  sensors: ["Age", "Oscillator", "Random", "Mass"],
  actions: ["MoveNorth", "MoveEast", "Reproduction"],
  maxNeurons: 2,
};
const counts = { sensorCount: 4, actionCount: 3, maxNeurons: 2 };
const usesSensor = (genes: readonly Gene[], id: number) => genes.some((gene) => {
  const c = decodeGene(gene, counts);
  return c.sourceType === NeuronType.SENSOR && c.sourceId === id;
});
const usesAction = (genes: readonly Gene[], id: number) => genes.some((gene) => {
  const c = decodeGene(gene, counts);
  return c.sinkType === NeuronType.ACTION && c.sinkId === id;
});

describe("lock rules", () => {
  beforeEach(() => setSeed(4321));

  test("readLocks keeps names, drops empty locks and renames old sensors", () => {
    expect(readLocks(undefined)).toBeNull();
    expect(readLocks({ sensors: [], actions: [] })).toBeNull();
    expect(readLocks({ sensors: ["Age", "Age", 3], actions: ["Reproduction"] })).toEqual({ sensors: ["Age"], actions: ["Reproduction"] });
    expect(sameLocks({ sensors: ["A", "B"], actions: [] }, { sensors: ["B", "A"], actions: [] })).toBe(true);
    expect(sameLocks(null, { sensors: [], actions: [] })).toBe(true);
    expect(sameLocks(null, { sensors: ["A"], actions: [] })).toBe(false);
  });

  test("no rules when no locked name is enabled", () => {
    expect(lockRulesFor(null, decoding)).toBeUndefined();
    expect(lockRulesFor({ sensors: ["TouchNorth"], actions: [] }, decoding)).toBeUndefined();
  });

  test("removable marks only the last gene of a locked part", () => {
    const rules = lockRulesFor({ sensors: ["Age"], actions: ["Reproduction"] }, decoding)!;
    const genes = [sensorToAction(0, 0), sensorToAction(0, 1), sensorToAction(1, 2), sensorToAction(2, 1)];
    // Age is read twice, Reproduction driven once
    expect(rules.removable(genes)).toEqual([true, true, false, true]);
    expect(rules.losesLock(genes, genes.slice(0, 3))).toBe(false);
    expect(rules.losesLock(genes, [genes[0], genes[1], genes[3]])).toBe(true);
  });

  test.each([MutationMode.wholeGene, MutationMode.singleBit, MutationMode.singleHexDigit])(
    "clones never lose a locked sensor or action (%s)", (mode) => {
      const rules = lockRulesFor({ sensors: ["Age"], actions: ["Reproduction"] }, decoding);
      let genome = new Genome([sensorToAction(0, 0), sensorToAction(1, 2), sensorToAction(2, 1)]);
      let lostWithout = false;
      for (let i = 0; i < 2000; i++) {
        genome = genome.clone(true, mode, 6, 1, 1, 0.7, undefined, undefined, rules);
        expect(usesSensor(genome.genes, 0)).toBe(true);
        expect(usesAction(genome.genes, 2)).toBe(true);
        expect(genome.genes.length).toBeGreaterThan(0);
      }
      // without the rules the same mutations lose them
      genome = new Genome([sensorToAction(0, 0), sensorToAction(1, 2), sensorToAction(2, 1)]);
      for (let i = 0; i < 2000 && !lostWithout; i++) {
        genome = genome.clone(true, mode, 6, 1, 1, 0.7);
        lostWithout = !usesSensor(genome.genes, 0) || !usesAction(genome.genes, 2);
      }
      expect(lostWithout).toBe(true);
    });

  test("the other genes still mutate", () => {
    const rules = lockRulesFor({ sensors: ["Age"], actions: [] }, decoding);
    const start = [sensorToAction(0, 0), sensorToAction(1, 2), sensorToAction(2, 1)];
    let changed = 0;
    for (let i = 0; i < 200; i++) {
      const child = new Genome(start).clone(true, MutationMode.wholeGene, 6, 1, 0, 0, undefined, undefined, rules);
      if (child.genes.some((gene, index) => gene !== start[index])) changed++;
    }
    expect(changed).toBeGreaterThan(100);
  });
});

describe("species with locks in a running world", () => {
  // Age (enabled id 2) → MoveEast (2), Oscillator (3) → MoveNorth (0), Random (4) → Reproduction (7)
  const GENOME = [sensorToAction(2, 2), sensorToAction(3, 0), sensorToAction(4, 7)];
  const LOCKS = { sensors: ["Age"], actions: ["Reproduction"] };

  function newWorld(): WorldController {
    const simulationData: SimulationData = {
      ...TEST_SIMULATION_DATA,
      constants: {
        ...TEST_SIMULATION_DATA.constants,
        POPULATION_DEFAULT_SPECIES: [{ name: "locked", genome: GENOME, locks: LOCKS }, { name: "free", genome: GENOME }],
      },
      worldControllerData: { ...TEST_SIMULATION_DATA.worldControllerData, size: 40 },
      worldGenerationsData: {
        ...TEST_SIMULATION_DATA.worldGenerationsData,
        populationStrategy: selectPopulationStrategy("DefaultSpeciesPopulation"),
        initialPopulation: 40,
        mutationProbability: 1,
        geneInsertionDeletionProbability: 1,
        deletionRatio: 0.8,
      },
      worldObjects: [],
    };
    const worldController = new WorldController(simulationData);
    worldController.currentGen = 1;
    return worldController;
  }

  beforeEach(() => {
    setSeed(99);
    (globalThis as any).window = globalThis;
    jest.spyOn(console, "log").mockImplementation(() => {});
    jest.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  const keepsLocks = (creature: Creature) => {
    const generations = creature.generations;
    const connections = creature.brain.genome.genes.map((gene) => Genome.geneToConnection(gene, generations));
    const sensor = generations.sensors.enabledSensors.indexOf("Age");
    const action = generations.actions.enabledActions.indexOf("Reproduction");
    return connections.some((c) => c.sourceType === NeuronType.SENSOR && c.sourceId === sensor)
      && connections.some((c) => c.sinkType === NeuronType.ACTION && c.sinkId === action);
  };

  test("generation 1 gets the locks of its species and its descendants keep them", () => {
    const worldController = newWorld();
    const generations = worldController.generations;
    generations.populate();
    expect(generations.currentCreatures.filter((creature) => creature.locks).length).toBe(20);
    for (let i = 0; i < 6; i++) {
      generations.selectionMethod = {
        name: "Test", shouldResetLastCreatureIdCreatedEveryGeneration: false,
        getSurvivors: () => ({ survivors: generations.currentCreatures.slice(), fitnessMaxValue: 0 }),
      } as unknown as SelectionMethod;
      worldController.currentGen++;
      generations.selectionAndRepopulate();
    }
    const locked = generations.currentCreatures.filter((creature) => creature.locks);
    const free = generations.currentCreatures.filter((creature) => !creature.locks);
    expect(locked.length).toBeGreaterThan(0);
    expect(locked.every(keepsLocks)).toBe(true);
    expect(locked.every((creature) => sameLocks(creature.locks, LOCKS))).toBe(true);
    expect(free.some((creature) => !keepsLocks(creature))).toBe(true);
  });

  test("a placed creature takes the locks it is given", () => {
    const generations = newWorld().generations;
    const result = generations.placeCreature([3, 3], GENOME, LOCKS);
    expect("creature" in result && result.creature.locks).toEqual(LOCKS);
  });

  test("the locks are saved with each creature", () => {
    const worldController = newWorld();
    worldController.generations.populate();
    const loaded = deserializeSpecies(worldController, serializeSpecies(worldController)).flatMap((species) => species.creatures);
    expect(loaded.filter((creature) => sameLocks(creature.locks, LOCKS) && creature.locks).length).toBe(20);
    expect(loaded.filter((creature) => !creature.locks).length).toBe(20);
  });
});

describe("locks of lab species", () => {
  const all = allGeneLists();
  const lab = { ...all, maxNeurons: 1 };
  const s = (name: string) => all.sensors.indexOf(name as never);
  const a = (name: string) => all.actions.indexOf(name as never);
  const genes = [sensorToActionAll(s("Age"), a("MoveEast")), sensorToActionAll(s("Random"), a("Reproduction"))];
  function sensorToActionAll(sensorId: number, actionId: number) {
    return connection(NeuronType.SENSOR, sensorId, NeuronType.ACTION, actionId);
  }

  test("only a used sensor or action can be locked, and a lock goes with its last gene", () => {
    let species = toLabSpecies(genes, lab, { id: "x", name: "X", source: "" });
    species = toggleLock(species, "sensor", "Age");
    species = toggleLock(species, "action", "Reproduction");
    species = toggleLock(species, "sensor", "Mass");
    expect(species.locks).toEqual({ sensors: ["Age"], actions: ["Reproduction"] });
    species = withGenes(species, [genes[1]]);
    expect(species.locks).toEqual({ sensors: [], actions: ["Reproduction"] });
    species = toggleLock(species, "action", "Reproduction");
    expect(species.locks).toBeUndefined();
  });

  test("the locks are saved with the lab", () => {
    const species = toggleLock(toLabSpecies(genes, lab, { id: "x", name: "X", source: "" }), "sensor", "Age");
    const [loaded] = loadLab(JSON.parse(JSON.stringify(saveLab([species]))));
    expect(loaded.locks).toEqual({ sensors: ["Age"], actions: [] });
  });

  test("an entry of generation 1 takes the locks of its lab species", () => {
    const scenario = { sensors: ["Age", "Random"], actions: ["MoveEast", "Reproduction"], maxNeurons: 1 } as never;
    const species = toggleLock(toLabSpecies(genes, lab, { id: "x", name: "X", source: "" }), "action", "Reproduction");
    const entries: Generation1Entry[] = [{ name: "X", genome: [sensorToAction(0, 0), sensorToAction(1, 1)], labId: "x" }];
    const result = linkGeneration1([species], entries, scenario, () => "new");
    expect(result.entries[0].locks).toEqual({ sensors: [], actions: ["Reproduction"] });
    // unlocked again, the entry loses them
    const unlocked = toggleLock(species, "action", "Reproduction");
    const again = linkGeneration1([unlocked], result.entries, scenario, () => "new");
    expect(again.entries[0].locks).toBeUndefined();
  });

  test("a new lab species made from an entry keeps the locks of the entry", () => {
    const scenario = { sensors: ["Age", "Random"], actions: ["MoveEast", "Reproduction"], maxNeurons: 1 } as never;
    const entries: Generation1Entry[] = [{ name: "X", genome: [sensorToAction(0, 0), sensorToAction(1, 1)], locks: { sensors: ["Age"], actions: [] } }];
    const result = linkGeneration1([], entries, scenario, () => "new");
    expect(result.lab[0].locks).toEqual({ sensors: ["Age"], actions: [] });
    expect(result.entries[0].locks).toEqual({ sensors: ["Age"], actions: [] });
  });
});
