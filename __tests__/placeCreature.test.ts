import { TEST_SIMULATION_DATA } from "./support/testSimulationData";
import WorldController from "@/simulation/world/WorldController";
import RectangleObject from "@/simulation/world/objects/RectangleObject";
import { computeSpeciesId } from "@/simulation/creature/speciesId";

/* a creature placed by the user on a cell (Lab or Population → Place on the map) */

describe("placeCreature", () => {
  let worldController: WorldController;

  beforeEach(() => {
    jest.useFakeTimers();
    // WorldController schedules with window.setTimeout
    (globalThis as any).window = globalThis;
    jest.spyOn(console, "log").mockImplementation(() => {});
    jest.spyOn(console, "warn").mockImplementation(() => {});
    const sim = {
      ...TEST_SIMULATION_DATA,
      // an obstacle on cells 0-1 of a 20 cell world
      worldObjects: [new RectangleObject(0, 0, 0.1, 0.1)],
      worldControllerData: { ...TEST_SIMULATION_DATA.worldControllerData, size: 20, stepsPerGen: 100, pauseBetweenGenerations: 0 },
      worldGenerationsData: { ...TEST_SIMULATION_DATA.worldGenerationsData, initialPopulation: 30, metabolismEnabled: true },
    };
    worldController = new WorldController(sim);
    worldController.startRun(sim);
    worldController.pause();
  });

  afterEach(() => {
    worldController.pause();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const genes = () => worldController.generations.currentCreatures[0].brain.genome.genes.slice();
  const emptyCell = (): [number, number] => {
    const grid = worldController.grid;
    for (let x = 0; x < grid.size; x++) for (let y = 0; y < grid.size; y++) if (grid.isTileEmpty(x, y)) return [x, y];
    throw new Error("no empty cell");
  };
  const creaturesMass = () => worldController.generations.currentCreatures.reduce((total, c) => total + c.mass, 0);

  test("adds a creature of a new lineage on an empty cell, without mutation", () => {
    const [x, y] = emptyCell();
    const count = worldController.generations.currentCreatures.length;
    const placedGenes = genes();
    const result = worldController.placeCreature(x, y, placedGenes, "Test");
    if (result.error) throw new Error(result.error);

    expect(worldController.grid.creatureIn(x, y, result.creature.inAnimalSlot)).toBe(result.creature);
    expect(worldController.generations.currentCreatures).toHaveLength(count + 1);
    expect(result.replaced).toBeNull();
    expect(result.creature.brain.genome.genes.slice(0, placedGenes.length)).toEqual(placedGenes);
    expect(result.creature.speciesParentId).toBeNull();
    expect(result.creature.speciesId).toBe(computeSpeciesId(result.creature.brain.genome.genes, null));
    expect(result.creature.mass).toBeGreaterThan(0);
    // its mass came from the cloud: the water in creatures still matches their mass
    expect(worldController.worldWater.waterInCreatures).toBeCloseTo(creaturesMass(), 6);
  });

  test("replaces the creature on an occupied cell, which dies and returns its mass", () => {
    // a creature of the kind of genes(): the placed creature takes its place in the cell
    const creatures = worldController.generations.currentCreatures;
    const old = creatures.slice(1).find((c) => c.inAnimalSlot === creatures[0].inAnimalSlot) ?? creatures[0];
    const [x, y] = old.position;
    const count = worldController.generations.currentCreatures.length;
    const result = worldController.placeCreature(x, y, genes(), "Test");
    if (result.error) throw new Error(result.error);

    expect(result.replaced).toBe(old);
    expect(old.isAlive).toBe(false);
    expect(old.deathCause).toBe("replaced");
    expect(worldController.generations.currentCreatures).toHaveLength(count);
    expect(worldController.generations.currentCreatures).not.toContain(old);
    expect(worldController.grid.creatureIn(x, y, result.creature.inAnimalSlot)).toBe(result.creature);
    expect(worldController.worldWater.waterInCreatures).toBeCloseTo(creaturesMass(), 6);
  });

  test("is refused on an obstacle, outside the world and between generations", () => {
    expect(worldController.grid.cell(0, 0).isSolid).toBe(true);
    expect(worldController.placeCreature(0, 0, genes(), "Test").error).toBe("obstacle");
    expect(worldController.placeCreature(-1, 5, genes(), "Test").error).toBe("outside");
    jest.spyOn(worldController, "isWaiting", "get").mockReturnValue(true);
    expect(worldController.placeCreature(...emptyCell(), genes(), "Test").error).toBe("waiting");
  });

  test("the placed creature lives on in the next steps", async () => {
    const [x, y] = emptyCell();
    const result = worldController.placeCreature(x, y, genes(), "Test");
    if (result.error) throw new Error(result.error);
    const runId = (worldController as any)._runId;
    for (let i = 0; i < 5; i++) await (worldController as any).runStep(runId);
    expect(worldController.generations.currentCreatures.includes(result.creature) || !result.creature.isAlive).toBe(true);
    expect(worldController.generations.speciesRegistry.get(result.creature.speciesId)).toBeDefined();
  });

  test("is written as an EVENT row of the settings file", () => {
    worldController.simulationLog.startRecording();
    const [x, y] = emptyCell();
    worldController.placeCreature(x, y, genes(), "My species");
    const settings = worldController.simulationLog.recordedFiles().find((file) => file.kind === "settings")!;
    const event = settings.lines.find((line) => line.startsWith("EVENT;placeCreature.1;"));
    expect(event).toContain(`My species placed at (${x}, ${y})`);
    const snapshot = worldController.simulationLog.snapshot().find((file) => file.kind === "settings")!;
    expect(snapshot.lines.some((line) => line.startsWith("EVENT;placeCreature.1;"))).toBe(true);
  });
});
