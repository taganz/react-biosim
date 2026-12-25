import WorldController from "../WorldController";
import { GENERA, Genus } from "../../creature/genus";
import PhenotypeScale from "./PhenotypeScale";

export type SingleGeneration = {
  generation: number;
  survivorCount: number;
  startingPopulation: number;
  maxFitnessValue : number;
  /** creatures born and dead during the generation (missing in older saved files) */
  births?: number;
  deaths?: number;
  /** creatures that passed the filter of the selection method (missing in older files and in continuous runs) */
  filterPassedCount?: number;
};

/**
 * Plants and animals alive at the end of a step, and where the water is, in runs with metabolism.
 * Animals are every creature that is not a plant. The water fields are missing in older saved files.
 */
export type PopulationSample = {
  /** steps since the run started: (generation - 1) * stepsPerGen + step */
  step: number;
  plants: number;
  animals: number;
  /** water in the cloud and in the cells */
  cloud?: number;
  cells?: number;
  /** water in the creatures (their mass): plants, and the rest */
  plantWater?: number;
  animalWater?: number;
  /** the water rained since the previous sample (it rains every step), and the steps in which the rain
   *  fell short (or did not fall) because the cloud had too little water. Missing in generational runs
   *  of files saved before version 0.7.0, which rained between generations */
  rain?: number;
  noRainSteps?: number;
  /** creatures of each genus, in the order of GENERA (missing in older files) */
  genera?: number[];
};

// the place of each genus in PopulationSample.genera
const GENUS_INDEX = Object.fromEntries(GENERA.map((genus, i) => [genus, i])) as Record<Genus, number>;

/**
 * A first rain: at the start of the run, and after each reset of the water between generations (generational
 * runs with the classic selection methods). The rain itself falls a little every step and is counted in the
 * population samples. Files saved before version 0.7.0 also have the rains between generations. In runs
 * with metabolism.
 */
export type RainEvent = {
  /** steps since the run started, as in PopulationSample: the first step of the generation */
  step: number;
  /** water that went from the cloud to the cells */
  water: number;
  /** the cloud had too little water for the whole rain, so it shared what it had (or did not rain) */
  skipped?: boolean;
};

/** steps between two population samples: a tenth of the shorter of maxAge and stepsPerGen, at least 1 */
export function populationSampleInterval(maxAge: number, stepsPerGen: number): number {
  return Math.max(1, Math.floor(Math.min(maxAge, stepsPerGen) / 10));
}

export class GenerationRegistry {
  generations: SingleGeneration[] = [];
  populationSamples: PopulationSample[] = [];
  rainEvents: RainEvent[] = [];
  /** the shades of the "fitness" phenotype mode; not saved */
  readonly phenotypeScale = new PhenotypeScale();
  // the rain of continuous runs since the last sample
  private stepRain = 0;
  private stepsWithoutRain = 0;
  minSurvivorCount: number = Number.MAX_VALUE;
  maxSurvivorCount: number = Number.MIN_VALUE;
  maxFitnessValue : number = 0;

  constructor(public worldController: WorldController) {}

  startGeneration() {
    // Register generation stats
    if (this.worldController.currentGen > 1) {
      const generation = this.worldController.currentGen - 1;
      const survivorCount = this.worldController.generations.lastSurvivorsCount;
      const startingPopulation = this.worldController.generations.lastCreatureCount;
      const maxFitnessValue = this.worldController.generations.lastFitnessMaxValue;
      const births = this.worldController.generations.lastBirths;
      const deaths = this.worldController.generations.lastDeaths;
      const filterPassedCount = this.worldController.generations.lastFilterPassedCount;

      if (survivorCount > this.maxSurvivorCount) {
        this.maxSurvivorCount = survivorCount;
      }

      if (survivorCount < this.minSurvivorCount) {
        this.minSurvivorCount = survivorCount;
      }

      //console.log("gen registry: ", this.worldController.currentGen, ".", this.worldController.currentStep," ----", generation, survivorCount, startingPopulation, maxFitnessValue )      ;
      this.generations.push({ generation, survivorCount, startingPopulation, maxFitnessValue, births, deaths, filterPassedCount });
    }
  }

  /** the current creatures can raise the scale of the "fitness" phenotype mode, while it is on */
  updatePhenotypeScale() {
    const { phenotypeColorMode, phenotypeMetric, currentCreatures } = this.worldController.generations;
    if (phenotypeColorMode === "fitness") this.phenotypeScale.update(currentCreatures, phenotypeMetric);
  }

  // runs after every step, every populationSampleInterval() steps: the phenotype scale and, only in
  // runs with metabolism, the population samples
  endStep() {
    const worldController = this.worldController;
    const generations = worldController.generations;
    const step = (worldController.currentGen - 1) * worldController.stepsPerGen + worldController.currentStep;
    if (step % populationSampleInterval(generations.maxAge, worldController.stepsPerGen) !== 0) return;
    this.updatePhenotypeScale();
    if (!generations.metabolismEnabled) return;
    let plants = 0;
    let plantWater = 0;
    let animalWater = 0;
    const genera = GENERA.map(() => 0);
    for (const creature of generations.currentCreatures) {
      genera[GENUS_INDEX[creature.genus]]++;
      if (creature.genus === "plant") {
        plants++;
        plantWater += creature.mass;
      } else {
        animalWater += creature.mass;
      }
    }
    const water = worldController.worldWater;
    this.populationSamples.push({
      step, plants, animals: generations.currentCreatures.length - plants,
      cloud: water.waterInCloud, cells: water.waterInCells, plantWater, animalWater, genera,
      rain: this.stepRain, noRainSteps: this.stepsWithoutRain,
    });
    this.stepRain = 0;
    this.stepsWithoutRain = 0;
  }

  /** the rain of a step: the water it added, or null when it did not rain;
   *  short when the cloud had too little water for the whole rain */
  recordStepRain(water: number | null, short: boolean = water === null) {
    if (short) this.stepsWithoutRain++;
    this.stepRain += water ?? 0;
  }

  /** a first rain (the water it added, or null when it did not rain; short when the cloud had too little
   *  water for the whole rain); rains at the same step add up */
  recordRain(water: number | null, short: boolean = water === null) {
    const worldController = this.worldController;
    if (!worldController.generations.metabolismEnabled) return;
    const step = (worldController.currentGen - 1) * worldController.stepsPerGen + worldController.currentStep;
    const last = this.rainEvents[this.rainEvents.length - 1];
    if (last && last.step === step) {
      last.water += water ?? 0;
      if (short) last.skipped = true;
      return;
    }
    this.rainEvents.push(short ? { step, water: water ?? 0, skipped: true } : { step, water: water ?? 0 });
  }

  copyExceptWorldController(generationRegistry: GenerationRegistry) {
      this.generations = [...generationRegistry.generations];
      this.populationSamples = [...generationRegistry.populationSamples];
      this.rainEvents = [...generationRegistry.rainEvents];
      this.minSurvivorCount = generationRegistry.minSurvivorCount;
      this.maxSurvivorCount = generationRegistry.maxSurvivorCount;
      this.maxFitnessValue = generationRegistry.maxFitnessValue;
  }
}
