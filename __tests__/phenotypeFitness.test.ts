import WorldController from "@/simulation/world/WorldController";
import CreaturePhenothype from "@/simulation/creature/CreaturePhenothype";
import { Species } from "@/simulation/creature/Species";
import { METRIC_MIN_AGE, metricRate, phenotypeMetricOf, traitPosition } from "@/simulation/creature/phenotypeMetrics";
import PhenotypeScale from "@/simulation/world/stats/PhenotypeScale";
import { deserializeWorldGenerationData, serializeWorldGenerationData } from "@/simulation/serialization/formatters/worldGenerationDataSerialization";
import worldControllerSimDataHotChange from "@/simulation/world/worldControllerSimDataHotChange";
import { cloneTestSimulationData, withTestPlants } from "./support/testSimulationData";

function newWorld() {
  const data = withTestPlants(cloneTestSimulationData());
  data.worldObjects = [];   // the clone has no methods
  data.worldGenerationsData.phenotypeColorMode = "fitness";
  data.worldGenerationsData.metabolismEnabled = true;
  data.worldGenerationsData.initialPopulation = 100;
  data.worldControllerData.seed = 5;
  const world = new WorldController(data);
  world.startRun(data);
  world.pause();
  const creatures = world.generations.currentCreatures;
  // startRun() already ran a step
  for (const creature of creatures) creature.waterFromPhotosynthesis = creature.waterFromPlants = creature.waterFromAnimals = 0;
  return {
    world,
    plants: creatures.filter((creature) => creature.trophicLevel === "plant"),
    animals: creatures.filter((creature) => creature.trophicLevel === "animal_small"),
  };
}

const lightness = (color: string) => Number(color.match(/, (\d+(?:\.\d+)?)%\)$/)![1]);

describe("fitness phenotype mode", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    // WorldController schedules with window.setTimeout
    (globalThis as any).window = globalThis;
    jest.spyOn(console, "log").mockImplementation(() => {});
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test("each trophic level is measured by its own food, per step of life", () => {
    const { plants: [plant], animals: [animal] } = newWorld();
    for (const creature of [plant, animal]) {
      creature._age = 100;
      creature.waterFromPhotosynthesis = 10;
      creature.waterFromPlants = 20;
      creature.waterFromAnimals = 5;
    }
    expect(metricRate(plant, "food")).toBeCloseTo(0.1);
    expect(metricRate(animal, "food")).toBeCloseTo(0.25);
    // a young creature counts as METRIC_MIN_AGE steps
    animal._age = 1;
    expect(metricRate(animal, "food")).toBeCloseTo(25 / METRIC_MIN_AGE);
  });

  test("the scale of a level is the record of its 95th percentile and never goes down", () => {
    const { plants, animals } = newWorld();
    const twenty = plants.slice(0, 20);
    twenty.forEach((plant, i) => { plant._age = 100; plant.childrenCount = i + 1; });
    const scale = new PhenotypeScale();
    scale.update([...plants, ...animals], "children");
    expect(scale.top("plant", "children")).toBeCloseTo(0.19);
    expect(scale.top("animal_small", "children")).toBe(0);
    expect(scale.position(twenty[19], "children")).toBe(1);   // above the top
    expect(scale.position(twenty[0], "children")).toBeCloseTo(1 / 19);
    expect(scale.position(animals[0], "children")).toBe(0);

    twenty.forEach((plant) => { plant.childrenCount = 1; });
    scale.update(plants, "children");
    expect(scale.top("plant", "children")).toBeCloseTo(0.19);
    // another metric starts again
    scale.update(plants, "food");
    scale.update(plants, "children");
    expect(scale.top("plant", "children")).toBeCloseTo(0.01);
  });

  test("the colour follows the value, with the hue of the level, and is not kept", () => {
    const { world, plants } = newWorld();
    const [low, high] = plants;
    low._age = high._age = 100;
    expect(high.getColor()).toBe(CreaturePhenothype.fitnessColor("plant", 0));
    high.waterFromPhotosynthesis = 10;
    low.waterFromPhotosynthesis = 2;
    world.generationRegistry.updatePhenotypeScale();
    expect(high.getColor()).toBe(CreaturePhenothype.fitnessColor("plant", 1));
    expect(low.getColor()).toBe(CreaturePhenothype.fitnessColor("plant", 0.2));
    expect(lightness(high.getColor())).toBeLessThan(lightness(low.getColor()));
    // a species: the average of its creatures
    expect(new Species(low.brain.genome, [low, high]).getColor()).toBe(CreaturePhenothype.fitnessColor("plant", 0.6));
    expect(CreaturePhenothype.fitnessColor("animal_small", 1)).toMatch(/^hsl\(220,/);
    expect(CreaturePhenothype.fitnessColor("animal_large", 1)).toMatch(/^hsl\(0,/);
    expect(CreaturePhenothype.fitnessColor("unknown", 1)).toBe("#808080");
  });

  test("traits have a fixed range", () => {
    const { world, plants: [plant] } = newWorld();
    plant.brain.stamina = 0.3;
    expect(traitPosition(plant, "stamina")).toBeCloseTo(0.3);
    const range = world.simData.worldControllerData.MASS_AT_BIRTH_GENE_RANGE ?? 4;
    for (const [factor, position] of [[1 / range, 0], [1, 0.5], [range, 1]]) {
      plant.brain.birthMassFactor = factor;
      expect(traitPosition(plant, "birthMass")).toBeCloseTo(position);
    }
    plant.brain.detectRadiusWeight = -4;
    expect(traitPosition(plant, "detectRadius")).toBeCloseTo(0);
    plant.brain.detectRadiusWeight = null;   // no gene: the largest radius
    expect(traitPosition(plant, "detectRadius")).toBeCloseTo(1);
  });

  test("the metric is a run option, kept by files and by Update simulation with its scale", () => {
    const { world, plants } = newWorld();
    expect(world.generations.phenotypeMetric).toBe("food");
    plants[0]._age = 100;
    plants[0].childrenCount = 3;
    const updated = world.setRunOptions({ phenotypeMetric: "children" });
    expect(updated.worldGenerationsData.phenotypeMetric).toBe("children");
    // the scale is ready at once, also while paused
    expect(plants[0].fitnessPosition).toBe(1);
    expect(deserializeWorldGenerationData(serializeWorldGenerationData(world)).phenotypeMetric).toBe("children");

    worldControllerSimDataHotChange(world, structuredClonePlain(updated));
    expect(world.generations.phenotypeMetric).toBe("children");
    expect(world.generationRegistry.phenotypeScale.top("plant", "children")).toBeCloseTo(0.03);
  });

  test("files without a metric, or with an unknown one, show the food", () => {
    expect(phenotypeMetricOf(undefined)).toBe("food");
    expect(phenotypeMetricOf("other")).toBe("food");
  });
});

// a draft with new objects, as the Scenario tab makes it
function structuredClonePlain<T extends { worldGenerationsData: object; worldControllerData: object }>(data: T): T {
  return { ...data, worldGenerationsData: { ...data.worldGenerationsData }, worldControllerData: { ...data.worldControllerData } };
}
