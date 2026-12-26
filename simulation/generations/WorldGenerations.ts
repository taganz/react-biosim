import CreatureActions from "../creature/brain/CreatureActions";
import { isAnimal } from "../creature/genus";
import Creature from "../creature/Creature";
import { MutationMode } from "../creature/brain/MutationMode";
//import AsexualZonePopulation from "../creature/population/AsexualZonePopulation";
import PopulationStrategy from "./population/PopulationStrategy";
//import InsideReproductionAreaSelection from "../creature/selection/InsideReproductionAreaSelection";
import SelectionMethod, { SelectionResult } from "./selection/SelectionMethod";
import CreatureSensors from "../creature/brain/CreatureSensors";
import {Grid, GridPosition} from "../world/grid/Grid"
import Genome, { Gene, TraitGeneRules } from "@/simulation/creature/brain/Genome";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import CreatureBrain, { STAMINA_MISSING_VALUES } from "@/simulation/creature/brain/CreatureBrain";
import type { TraitName } from "@/simulation/creature/brain/buildNetwork";
import { random } from "@/simulation/helpers/random";
import { stepsSinceBitten } from "../world/BittenPlantMarks";
import worldGenerationsData from "./WorldGenerationsData";
import WorldController from "../world/WorldController";
import SpeciesRegistry from "./SpeciesRegistry";
import { sameGenes, speciesOfChild } from "../creature/speciesId";
import {PhenoTypeColorMode} from "@/simulation/creature/PhenoTypeColorMode";
import { PhenotypeMetric, phenotypeMetricOf } from "@/simulation/creature/phenotypeMetrics";
import WorldGenerationsData from "./WorldGenerationsData";
import { SensorName } from "../creature/brain/CreatureSensors";
import { ActionName } from "../creature/brain/CreatureActions";
import { SimulationType } from "./SimulationType";
import { GeneDecoding } from "../creature/brain/geneTranslation";
import { GeneLocks, LockRules, lockRulesFor } from "../creature/brain/geneLocks";
import { addAnimalOldAgeDeath, computeAnimalGenomeStats, AnimalGenomeStats, AnimalOldAgeDeaths } from "./creatureQueries";
import { planPlacement, positionInArea, spawnAreas } from "./population/spawnZones";
import { RADIATION_HALF_LIFE_DEFAULT } from "../radiation/radiationDefaults";
import { addFixedCreatures, fixedTotal } from "./population/fixedSpecies";
import {
  shiftGeneWeight, SPECIES_WEIGHT_THRESHOLD_DEFAULT, WEIGHT_DRIFT_PROBABILITY_DEFAULT, WEIGHT_DRIFT_STEP_DEFAULT,
} from "../creature/brain/geneWeight";


// doesn't know currentStep nor currentGeneration, uses worldController

export type PlaceResult =
  | { creature: Creature; replaced: Creature | null; error?: undefined }
  | { error: "outside" | "obstacle" | "noGenes" | "waiting" };

/** a birth with a mutated genome: the child's cell, and its number among them (1, 2, ...) */
export interface MutationBirth { x: number; y: number; index: number }
/** how many of the latest mutation births WorldGenerations keeps */
export const MUTATION_BIRTHS_KEPT = 64;

/** a plant left without mass by a bite: where, and when (generation and step) */
export interface PlantKill { x: number; y: number; gen: number; step: number }

export default class WorldGenerations {
  
  worldController: WorldController;
  grid: Grid;
  currentCreatures: Creature[] = [];
  /** the species seen in the current generation (see SpeciesRegistry) */
  speciesRegistry = new SpeciesRegistry();
  worldGenerationsData : WorldGenerationsData;
  
  //TODO following data is repeated in worldGenerationsData

  // initial values
  simulationType: SimulationType;
  maxAge: number;
  populationStrategy:   PopulationStrategy; 
  selectionMethod: SelectionMethod;  
  initialPopulation: number = 0;
  initialGenomeSize: number = 0;
  maxGenomeSize: number = 0;
  maxNumberNeurons: number = 0;
  mutationMode : MutationMode; 
  mutationProbability: number = 0;
  deletionRatio : number;
  geneInsertionDeletionProbability: number = 0;
  /** steps for the radiation a pulse adds to fall to half */
  radiationHalfLife: number = RADIATION_HALF_LIFE_DEFAULT;
  /** chance that a child has the weight of one gene moved, and the largest step */
  weightDriftProbability: number = WEIGHT_DRIFT_PROBABILITY_DEFAULT;
  weightDriftStep: number = WEIGHT_DRIFT_STEP_DEFAULT;
  /** below this change in every weight a child keeps its parent's species (see speciesOfChild) */
  speciesWeightThreshold: number = SPECIES_WEIGHT_THRESHOLD_DEFAULT;
  sensors: CreatureSensors;
  enabledSensors: SensorName[];
  enabledActions: ActionName[];
  actions: CreatureActions;
  metabolismEnabled : boolean;
  phenotypeColorMode : PhenoTypeColorMode;
  phenotypeMetric : PhenotypeMetric;
  // state values
  // .. read by creature
  lastCreatureIdCreated : number = 0;   
  // .. read by GenerationRegistry      //TODO passar com a parametre?
  lastCreatureCount: number = 0;      
  // the creatures, without the fixed copies, the current generation started with; lastCreatureCount
  // gets it when the generation ends, for the survival rate and the stats of that generation
  startCount: number = 0;
  lastSurvivorsCount: number = 0;
  lastFitnessMaxValue : number = 0;
  // the creatures of the last generation that passed the filter of the selection method; undefined in continuous runs
  lastFilterPassedCount : number | undefined = undefined;
  // set by selectSurvivors() at the end of a generation, used by selectionAndRepopulate()
  private selection: SelectionResult | null = null;
  lastSurvivalRate : number = 0;
  // births and deaths during the current generation, and during the last one
  birthsThisGeneration: number = 0;
  deathsThisGeneration: number = 0;
  lastBirths: number = 0;
  lastDeaths: number = 0;
  // animals that died of old age during the current generation, and the stats of the last one
  private animalOldAgeDeaths: AnimalOldAgeDeaths = new Map();
  lastAnimalGenomeStats: AnimalGenomeStats | null = null;
  // average distance index of the living creatures of each species at the end of the last generation, by species id
  lastSpeciesDistances: Map<string, number> = new Map();
  // genomes of the creatures placed at the start of the current generation, for "Save generation"
  startGenomes : Genome[] = [];
  // the latest births with a genome different from the parent's in a continuous run, for the
  // mutation rings of the world view. mutationBirthCount counts them all, so a viewer can tell
  // which ones it has not seen yet. Not saved, and nothing in the simulation reads them
  recentMutationBirths: MutationBirth[] = [];
  mutationBirthCount: number = 0;
  // the cells where a bite killed a plant in the latest steps, oldest first, for the marks of the
  // world view (BittenPlantMarks). Not saved, and nothing in the simulation reads them
  recentPlantKills: PlantKill[] = [];




  // if creatures is not null, assume we are loading a saved state
  constructor(worldController: WorldController, worldGenerationsData: worldGenerationsData, grid: Grid, creatures?: Creature[]) {
        
    this.worldController = worldController;
    this.worldGenerationsData = worldGenerationsData;
    this.grid = grid;
    
    // initial values
    this.simulationType = worldGenerationsData.simulationType;
    this.maxAge = worldGenerationsData.maxAge;
    this.populationStrategy = worldGenerationsData.populationStrategy;
    this.selectionMethod = worldGenerationsData.selectionMethod;
    this.initialPopulation = worldGenerationsData.initialPopulation;
    this.initialGenomeSize = worldGenerationsData.initialGenomeSize;
    this.maxGenomeSize = worldGenerationsData.maxGenomeSize;
    this.maxNumberNeurons = worldGenerationsData.maxNumberNeurons;
    this.mutationMode = worldGenerationsData.mutationMode;
    this.mutationProbability = worldGenerationsData.mutationProbability;
    this.deletionRatio = worldGenerationsData.deletionRatio;
    this.geneInsertionDeletionProbability = worldGenerationsData.geneInsertionDeletionProbability;
    this.radiationHalfLife = worldGenerationsData.radiationHalfLife ?? RADIATION_HALF_LIFE_DEFAULT;
    this.weightDriftProbability = worldGenerationsData.weightDriftProbability ?? WEIGHT_DRIFT_PROBABILITY_DEFAULT;
    this.weightDriftStep = worldGenerationsData.weightDriftStep ?? WEIGHT_DRIFT_STEP_DEFAULT;
    this.speciesWeightThreshold = worldGenerationsData.speciesWeightThreshold ?? SPECIES_WEIGHT_THRESHOLD_DEFAULT;
    this.sensors = new CreatureSensors();
    this.actions = new CreatureActions (worldController.simData.worldControllerData.ACTION_ATTACK_OFFSET);
    this.sensors.loadFromList(worldGenerationsData.enabledSensors);
    this.actions.loadFromList(worldGenerationsData.enabledActions);
    // the lists the brain uses: table order, without names that no longer exist (older files)
    this.enabledSensors = this.sensors.enabledSensors;
    this.enabledActions = this.actions.enabledActions;
  
    this.metabolismEnabled = worldGenerationsData.metabolismEnabled;
    this.phenotypeColorMode = worldGenerationsData.phenotypeColorMode;
    this.phenotypeMetric = phenotypeMetricOf(worldGenerationsData.phenotypeMetric);

    //TODO should take into account objects size
    if (this.initialPopulation >= this.grid.size * this.grid.size) {
      throw new Error(
        "The population cannot be greater than the number of available tiles in the worldController: ".concat(this.initialPopulation.toString(), " vs ", (this.grid.size * this.grid.size).toString())
      );
    }

    if (!creatures) {
      this.currentCreatures = [];
      // state values
      this.lastCreatureIdCreated = 0;  
      this.lastCreatureCount = 0;
      this.lastSurvivorsCount = 0;
      this.lastFitnessMaxValue = 0;
      this.lastSurvivalRate = 0;
    }
    else {
      this.currentCreatures = [...creatures] ;
      // state values
      this.lastCreatureIdCreated = worldGenerationsData.lastCreatureIdCreated; 
      this.lastCreatureCount = worldGenerationsData.lastCreatureCount;
      // older files: the count of the last generation that ended is the closest
      this.startCount = worldGenerationsData.startCreatureCount ?? worldGenerationsData.lastCreatureCount;
      this.lastSurvivorsCount = worldGenerationsData.lastSurvivorsCount;
      this.lastFitnessMaxValue = worldGenerationsData.lastFitnessMaxValue;
      this.lastSurvivalRate = worldGenerationsData.lastSurvivalRate;
    }
    //console.log("worldGenerations initialized");
  }

  
  get isContinuous(): boolean {
    return this.simulationType === "continuous";
  }

  /** whether creatures record their distance to the goal: only for a ranking that uses it */
  get tracksGoalDistance(): boolean {
    return !this.isContinuous && this.selectionMethod.ranking.tracksGoalDistance === true;
  }

  /** the steps from a position to the goal, or null when not tracked, without a goal or out of its reach */
  public goalDistanceAt(position: GridPosition): number | null {
    return this.tracksGoalDistance ? this.grid.goalDistanceAt(position[0], position[1]) : null;
  }

  public populate() {
      this.speciesRegistry.beginPlacing();
      this.populateWithFixed();
      this.speciesRegistry.endPlacing();
      this.lastCreatureCount = this.countWithoutFixed();
      this.startCount = this.lastCreatureCount;
      // the initial population are not births
      this.birthsThisGeneration = 0;
      this.recordStartGenomes();
  }

  /**
   * Starts the generation with the given genomes, one creature each, without mutation.
   * They are placed like generation 1: in the spawn areas, in proportion to their size, if there
   * are any, otherwise at random.
   */
  public populateWithGenomes(genomes: Genome[]) {
    this.speciesRegistry.beginPlacing();
    const areas = spawnAreas(this.grid);
    const plan = planPlacement(areas, genomes.map(() => null));
    genomes.forEach((genome, i) => {
      const position : GridPosition | null = areas.length > 0
        ? positionInArea(this.grid, areas[plan.area[i]], plan.counts[plan.area[i]])
        : this.grid.getRandomAvailablePosition();
      if (position != null) {
        const creature = this.newCreature(position, true, new Genome(genome.genes.slice()));
        if (areas.length > 0) creature.spawnZone = plan.zone[i];
      }
      else {
        console.warn("no position for creature");
      }
    });
    this.speciesRegistry.endPlacing();
    this.lastCreatureCount = this.countWithoutFixed();
    this.startCount = this.lastCreatureCount;
    // the initial population are not births
    this.birthsThisGeneration = 0;
    this.recordStartGenomes();
  }

  // The rules of the trait genes (Stamina, BirthMass, DetectRadius, OscillatorPeriod). Without any trait action: undefined,
  // and genomes are cloned as before
  public traitGeneRules(): TraitGeneRules | undefined {
    const ids = this.actions.traitIds();
    if (ids.Stamina < 0 && ids.BirthMass < 0 && ids.DetectRadius < 0 && ids.OscillatorPeriod < 0) return undefined;
    const data = this.worldController.simData.worldControllerData;
    // a stamina step is 8 times as big in weight (-4..4 is stamina 0..1)
    const staminaStep = 8 * (data.STAMINA_MUTATION_STEP ?? STAMINA_MISSING_VALUES.STAMINA_MUTATION_STEP);
    const birthMassStep = CreatureBrain.birthMassWeightStep(data);
    const detectRadiusStep = CreatureBrain.detectRadiusWeightStep(data, this.worldController.simData.constants.DETECT_RADIUS);
    const oscillatorPeriodStep = CreatureBrain.oscillatorPeriodWeightStep(data);
    // the enabled id of the trait action a gene drives, -1 if it is not a trait gene
    const traitOf = (gene: Gene) => {
      const connection = Genome.geneToConnection(gene, this);
      if (connection.sinkType !== NeuronType.ACTION) return -1;
      return connection.sinkId === ids.Stamina || connection.sinkId === ids.BirthMass
        || connection.sinkId === ids.DetectRadius || connection.sinkId === ids.OscillatorPeriod ? connection.sinkId : -1;
    };
    return {
      isTraitGene: (gene: Gene) => traitOf(gene) >= 0,
      mutateTraitGene: (gene: Gene) => {
        const trait = traitOf(gene);
        const weightStep = trait === ids.Stamina ? staminaStep : trait === ids.BirthMass ? birthMassStep
          : trait === ids.DetectRadius ? detectRadiusStep : oscillatorPeriodStep;
        return shiftGeneWeight(gene, (random() * 2 - 1) * weightStep);
      },
    };
  }

  // a gene of a trait action with this weight; its source is not used
  private newTraitGene(action: TraitName, weight: number): Gene {
    return Genome.connectionToGene({
      sourceType: NeuronType.SENSOR, sourceId: 0,
      sinkType: NeuronType.ACTION, sinkId: this.actions.actionNameToId(action),
      weight,
    });
  }

  // with a trait action enabled, every new genome has a gene of it: genomes without one get it.
  // Stamina: a random stamina between 0 and 1. BirthMass: random in a random genome; otherwise
  // weight 0, the massAtBirth of its genus, the one it had without the gene. DetectRadius: random in a
  // random genome; otherwise DETECT_RADIUS, the radius it had without the gene. OscillatorPeriod: random in
  // a random genome; otherwise weight 0, the period it had without the gene
  private addMissingTraitGenes(genome: Genome, randomGenome: boolean): Genome {
    const ids = this.actions.traitIds();
    const drives = (id: number) => genome.genes.some((gene) => {
      const connection = Genome.geneToConnection(gene, this);
      return connection.sinkType === NeuronType.ACTION && connection.sinkId === id;
    });
    if (ids.Stamina >= 0 && !drives(ids.Stamina)) {
      genome = new Genome([...genome.genes, this.newTraitGene("Stamina", -4 + 8 * random())]);
    }
    if (ids.BirthMass >= 0 && !drives(ids.BirthMass)) {
      genome = new Genome([...genome.genes, this.newTraitGene("BirthMass", randomGenome ? -4 + 8 * random() : 0)]);
    }
    if (ids.DetectRadius >= 0 && !drives(ids.DetectRadius)) {
      const maxRadius = this.worldController.simData.constants.DETECT_RADIUS;
      genome = new Genome([...genome.genes, this.newTraitGene("DetectRadius",
        randomGenome ? -4 + 8 * random() : CreatureBrain.detectRadiusWeight(maxRadius, maxRadius))]);
    }
    if (ids.OscillatorPeriod >= 0 && !drives(ids.OscillatorPeriod)) {
      genome = new Genome([...genome.genes, this.newTraitGene("OscillatorPeriod", randomGenome ? -4 + 8 * random() : 0)]);
    }
    return genome;
  }

  // genomes are not changed after birth, so keeping the references is enough
  private recordStartGenomes() {
    this.startGenomes = this.currentCreatures.map((creature) => creature.brain.genome);
  }


  // the radiation of a cell; 1 if the position is not in the world
  private radiationAt([x, y]: GridPosition): number {
    return this.grid.isTileInsideWorld(x, y) ? this.grid.radiation.at(x, y) : 1;
  }

  // creates a new creature, add to currentCreatures, add to grid, mutate genome.
  // parent is the creature the genome comes from, recorded for the lineage
  public newCreature(position : GridPosition, firstGeneration: boolean, genome?: Genome, parent?: Creature) : Creature {
    return this.addNewCreature(this.buildCreature(position, firstGeneration, genome, parent), parent);
  }

  // the child of parent at position, like newCreature, or null if the place of its kind in that
  // cell is taken (see Grid.hasRoom): the position is chosen for the parent's kind, and a mutation
  // can change the kind of the child. Then nothing is recorded: no birth, no lineage
  public newChild(position : GridPosition, parent: Creature) : Creature | null {
    const child = this.buildCreature(position, false, parent.brain.genome, parent);
    if (!this.grid.hasRoom(position[0], position[1], child.inAnimalSlot)) return null;
    return this.addNewCreature(child, parent);
  }

  // the creature newCreature makes, with its genome mutated, not yet in the world
  private buildCreature(position : GridPosition, firstGeneration: boolean, genome?: Genome, parent?: Creature) : Creature {
    const traitRules = this.traitGeneRules();
    const randomGenome = !genome;
    // the child of a creature that does not mutate is an exact copy of it
    if (genome && !firstGeneration && parent && !parent.mutates) {
      genome = new Genome(genome.genes.slice());
    }
    else if (genome && !firstGeneration) {
      // the radiation of the parent's cell (or of the birth cell, without a parent) multiplies
      // the mutation probabilities; it is 1 on maps without radiation areas and pulses
      const radiation = this.radiationAt(parent ? parent.position : position);
      genome = genome.clone(
        true,
        this.mutationMode,
        this.maxGenomeSize,
        Math.min(1, this.mutationProbability * radiation),
        Math.min(1, this.geneInsertionDeletionProbability * radiation),
        this.deletionRatio,
        traitRules,
        { probability: Math.min(1, this.weightDriftProbability * radiation), step: this.weightDriftStep },
        this.lockRules(parent?.locks ?? null, traitRules)
      )
    }
    else if (!genome && traitRules) {
      // the random genome the creature would make, made here to add the trait genes;
      // its genes are drawn again until they are not trait genes
      genome = new Genome([...new Array(this.initialGenomeSize)].map(() => {
        let gene = Genome.generateRandomGene();
        while (traitRules.isTraitGene(gene)) gene = Genome.generateRandomGene();
        return gene;
      }));
    }
    if (genome && traitRules) genome = this.addMissingTraitGenes(genome, randomGenome);
    return new Creature(this, position, firstGeneration, genome);
  }

  // records a creature of buildCreature: its lineage, the grid, the creature list and the species
  private addNewCreature(creature: Creature, parent?: Creature) : Creature {
    const position = creature.position;
    const traitRules = this.traitGeneRules();
    if (parent) {
      creature.parentId = parent.id;
      creature.parentBirthGen = parent.birthGen;
      creature.spawnZone = parent.spawnZone;
      creature.mutates = parent.mutates;
      creature.locks = parent.locks;
      parent.childrenCount++;
      const genes = creature.brain.genome.genes;
      const lineage = speciesOfChild(genes, parent,
        { threshold: this.speciesWeightThreshold, isTraitGene: traitRules?.isTraitGene });
      creature.speciesId = lineage.speciesId;
      creature.speciesParentId = lineage.speciesParentId;
      // the same species keeps its reference genome; a new one starts with the child's genes
      creature.speciesGenes = lineage.speciesId === parent.speciesId ? parent.speciesGenes : genes;
      // the genes changed: a mutation, a weight drift, an insertion or a deletion
      if (this.isContinuous && !sameGenes(genes, parent.brain.genome.genes)) this.recordMutationBirth(position);
    }
    this.grid.addCreature(creature);
    this.currentCreatures.push(creature);
    this.speciesRegistry.addCreature(creature);
    this.lastCreatureIdCreated += 1;  
    this.birthsThisGeneration++;
    return creature;
  }

  recordPlantKill([x, y]: GridPosition): void {
    const world = this.worldController;
    const kills = this.recentPlantKills;
    kills.push({ x, y, gen: world.currentGen, step: world.currentStep });
    // the marks that have faded out are dropped
    while (kills.length > 0 && stepsSinceBitten(kills[0].gen, kills[0].step, world, this.isContinuous) === null) {
      kills.shift();
    }
  }

  private recordMutationBirth([x, y]: GridPosition): void {
    this.mutationBirthCount++;
    this.recentMutationBirths.push({ x, y, index: this.mutationBirthCount });
    if (this.recentMutationBirths.length > MUTATION_BIRTHS_KEPT) this.recentMutationBirths.shift();
  }

  /**
   * Puts a creature with these genes on a cell, as the user asks from the Lab or Population tab.
   * It is born like a creature of generation 1: without mutation, with the birth mass of its genus
   * taken from the cloud, and a species of its own (a new lineage). On an obstacle it is refused;
   * a creature already in the place of its kind on the cell (see GridCell) dies (cause "replaced")
   * and returns its mass, as any death; the creature of the other place stays.
   * The genes must be read with the decoding of this generations (geneDecoding).
   * Not during step(), which goes through currentCreatures.
   */
  // the rules that keep the locked sensors and actions of a lineage, with the running decoding
  private lockRules(locks: GeneLocks | null, traitRules?: TraitGeneRules): LockRules | undefined {
    return lockRulesFor(locks, this.geneDecoding, traitRules?.isTraitGene);
  }

  // locks: the sensors and actions its lineage keeps (those of the lab species it is placed from)
  public placeCreature(position: GridPosition, genes: readonly Gene[], locks: GeneLocks | null = null): PlaceResult {
    const [x, y] = position;
    if (!this.grid.isTileInsideWorld(x, y)) return { error: "outside" };
    const cell = this.grid.cell(x, y);
    if (cell.isSolid) return { error: "obstacle" };
    if (genes.length === 0) return { error: "noGenes" };
    const creature = this.buildCreature([x, y], true, new Genome(genes.slice()));
    creature.locks = locks;
    const replaced = creature.inAnimalSlot ? cell.animal : cell.plant;
    if (replaced) {
      replaced.replacedByUser();
      this.grid.removeCreature(replaced);
      const index = this.currentCreatures.indexOf(replaced);
      if (index >= 0) this.currentCreatures.splice(index, 1);
      this.deathsThisGeneration++;
      this.speciesRegistry.removeDeadCreature(replaced);
    }
    this.addNewCreature(creature);
    return { creature, replaced };
  }

  // Recreates a creature of a previous run bound to this generations and grid, keeping its
  // genome, position, mass and counters. Returns null if its cell is outside the world or not empty.
  /** how genes are decoded with these settings (see geneTranslation.ts) */
  get geneDecoding(): GeneDecoding {
    return { sensors: this.sensors.enabledSensors, actions: this.actions.enabledActions, maxNeurons: this.maxNumberNeurons };
  }

  // genes: the genome to give it instead of the source's one (a hot change translates them).
  // It keeps the species of the source, also with translated genes. firstGen: the generation
  // its species appeared in, when known. speciesGenes: the reference genome of its species, when it
  // is not its own genome (translated like genes)
  public restoreCreature(source: Creature, genes?: Gene[], firstGen?: number, speciesGenes?: readonly Gene[]) : Creature | null {
    const [x, y] = source.position;
    if (!this.grid.isTileInsideWorld(x, y)) return null;
    const creature = new Creature(this, [x, y], false, new Genome(genes ?? source.brain.genome.genes.slice()));
    // the place of its kind in the cell must be free (its kind can change with translated genes)
    if (!this.grid.hasRoom(x, y, creature.inAnimalSlot)) return null;
    creature.id = source.id;
    creature.stepBirth = source.stepBirth;
    creature.birthGen = source.birthGen;
    creature.parentId = source.parentId;
    creature.parentBirthGen = source.parentBirthGen;
    creature.speciesId = source.speciesId;
    creature.speciesParentId = source.speciesParentId;
    creature.speciesGenes = speciesGenes
      ?? (sameGenes(source.speciesGenes, source.brain.genome.genes) ? creature.brain.genome.genes : source.speciesGenes);
    creature.mutates = source.mutates;
    creature.locks = source.locks;
    // a fixed copy stays one: otherwise it could be a parent, and its species would spread
    creature.fixedCopy = source.fixedCopy;
    creature.spawnZone = source.spawnZone;
    creature.thinkCount = source.thinkCount;
    creature.childrenCount = source.childrenCount;
    creature.attackCount = source.attackCount;
    creature.plantBiteCount = source.plantBiteCount;
    creature.animalBiteCount = source.animalBiteCount;
    creature.plantKillCount = source.plantKillCount;
    creature.animalKillCount = source.animalKillCount;
    creature.waterFromPhotosynthesis = source.waterFromPhotosynthesis;
    creature.waterFromPlants = source.waterFromPlants;
    creature.waterFromAnimals = source.waterFromAnimals;
    creature._age = source._age;
    creature.lastPosition = [source.lastPosition[0], source.lastPosition[1]];
    creature.lastMovement = [source.lastMovement[0], source.lastMovement[1]];
    creature.distancePartial = source.distancePartial;
    creature.distanceCovered = source.distanceCovered;
    creature.stepsStopped = source.stepsStopped;
    creature.lastDirection = source.lastDirection;
    // the constructor measured the distance from its cell on this grid. A creature that already
    // had one keeps its distance at birth, and its least distance unless the new map brings it closer
    if (creature.goalDistanceMin !== null && source.goalDistanceAtBirth !== null && source.goalDistanceMin !== null) {
      creature.goalDistanceAtBirth = source.goalDistanceAtBirth;
      creature.goalDistanceMin = Math.min(source.goalDistanceMin, creature.goalDistanceMin);
    }
    creature.massAtBirth = source.massAtBirth;
    creature._mass._mass = source.mass;
    creature._mass.copyTotals(source._mass);
    // the world water is new, so the water in this creature is taken from the cloud
    this.worldController.worldWater.getWaterFromCloud(source.mass);
    this.grid.addCreature(creature);
    this.currentCreatures.push(creature);
    this.speciesRegistry.addCreature(creature, firstGen ?? Math.min(source.birthGen, this.currentGen));
    return creature;
  }


  
  

/** animals and large animals alive at the start of the last step (see step()) */
public animalsAlive = 0;
public largeAnimalsAlive = 0;

public step(): number {

    let creaturesStillLive = 0;
    let animalsAlive = 0;
    let largeAnimalsAlive = 0;
    // the dead are set to null and taken out after the loop, keeping the order: splicing each
    // one moved the rest of the list. Nothing reads the list during the loop but newCreature,
    // which only pushes at the end, past the creatures the loop visits
    const creatures = this.currentCreatures as (Creature | null)[];
    let firstRemoved = creatures.length;
    for (let i= creatures.length -1; i >= 0; i--) {
      const creature = creatures[i]!;
      if (creature.isAlive) {
        creaturesStillLive++;
        const level = creature.trophicLevel;
        if (level === "animal_small") animalsAlive++;
        else if (level === "animal_large") { animalsAlive++; largeAnimalsAlive++; }
        /*
        // Effect of the areas the creature is in
        const point = this.grid.cell(creature.position[0], creature.position[1]);
        for (
          let objectIndex = 0;
          objectIndex < point.objects.length;
          objectIndex++
        ) {
          point.objects[objectIndex].areaEffectOnCreature?.(creature);
        }
        */
        creature.computeStep();
      } 
      if (!creature.isAlive) {
        // its remaining mass goes back to its cell before it leaves it
        creature.starveIfOutOfMass();
        this.grid.removeCreature(creature);
        creatures[i] = null;
        firstRemoved = i;
        this.deathsThisGeneration++;
        this.speciesRegistry.removeDeadCreature(creature);
        if (creature.deathCause === "old" && isAnimal(creature.genus)) {
          addAnimalOldAgeDeath(this.animalOldAgeDeaths, creature);
        }
      }
    }

    let kept = firstRemoved;
    for (let i = firstRemoved; i < creatures.length; i++) {
      const creature = creatures[i];
      if (creature !== null) creatures[kept++] = creature;
    }
    creatures.length = kept;

    this.animalsAlive = animalsAlive;
    this.largeAnimalsAlive = largeAnimalsAlive;
  return creaturesStillLive;
  
  }


// continuous runs: the generation is only a time window, so the creatures carry on
// and only the stats of the window are recorded. The population is the plotted value.
public endTimeWindow(): void {
  this.lastSurvivorsCount = this.currentCreatures.length;
  this.lastSurvivalRate = this.lastCreatureCount > 0 ? this.lastSurvivorsCount / this.lastCreatureCount : 0;
  this.lastFitnessMaxValue = this.currentCreatures.length;
  this.closeBirthAndDeathCounts();
  this.speciesRegistry.startTimeWindow();
  // the population at the start of the next window
  this.lastCreatureCount = this.currentCreatures.length;
}

// called when the generation ends, while its creatures are still in the world
public closeAnimalGenomeStats(): void {
  this.lastAnimalGenomeStats = computeAnimalGenomeStats(this.currentGen, this.currentCreatures, this.animalOldAgeDeaths);
  this.animalOldAgeDeaths = new Map();
}

// called when the generation ends, while its creatures are still in the world
public closeSpeciesDistances(): void {
  const totals = new Map<string, {total: number, living: number}>();
  for (const creature of this.currentCreatures) {
    if (!creature.isAlive) continue;
    const entry = totals.get(creature.speciesId) ?? {total: 0, living: 0};
    entry.total += creature.distanceCovered;
    entry.living++;
    totals.set(creature.speciesId, entry);
  }
  this.lastSpeciesDistances = new Map(
    Array.from(totals, ([speciesId, {total, living}]) => [speciesId, total / living])
  );
}

private closeBirthAndDeathCounts(): void {
  this.lastBirths = this.birthsThisGeneration;
  this.lastDeaths = this.deathsThisGeneration;
  this.birthsThisGeneration = 0;
  this.deathsThisGeneration = 0;
}

// Get survivors and calculate maximum fitness for this generation; returns the number of survivors
public selectSurvivors(): number {
  this.selection = this.selectionMethod.getSurvivors(this);
  return this.selection.survivors.length;
}

public selectionAndRepopulate(): void {

  const selection = this.selection ?? this.selectionMethod.getSurvivors(this);
  this.selection = null;
  // the fixed copies are never parents: their species comes back every generation anyway
  const survivors = selection.survivors.filter((creature) => !creature.fixedCopy);
  const fitnessMaxValue = selection.fitnessMaxValue;

  this.grid.clearCreatures();
  this.currentCreatures = [];
  this.lastCreatureIdCreated = 0;

  
  this.closeBirthAndDeathCounts();

  // Repopulate with survivors
  this.speciesRegistry.beginPlacing();
  this.populateWithFixed(survivors);
  this.speciesRegistry.endPlacing();
  // the generation that ended started with startCount creatures; the new one starts with these
  this.lastCreatureCount = this.startCount;
  this.startCount = this.countWithoutFixed();
  // the new generation are not births
  this.birthsThisGeneration = 0;
  this.recordStartGenomes();

  // update generation stats
  // the survival rate leaves the fixed copies out, on both sides
  this.lastSurvivorsCount = survivors.length;
  this.lastSurvivalRate = this.lastCreatureCount > 0 ? this.lastSurvivorsCount / this.lastCreatureCount : 0;
  this.lastFitnessMaxValue = fitnessMaxValue;
  this.lastFilterPassedCount = selection.passedCount;



}



/** the creatures the population strategy makes: initialPopulation without the fixed copies (population/fixedSpecies.ts) */
get strategyPopulation(): number {
  return this.initialPopulation - fixedTotal(this);
}

// the population strategy makes the generation without the fixed copies, which are added after it.
// When the strategy makes nobody from the survivors (none, or only fixed copies, survived), the
// generation stays empty, so the run restarts as after an extinction, as without fixed species; unless
// the fixed species are the whole population
private populateWithFixed(survivors?: Creature[]): void {
  this.populationStrategy.populate(this, survivors);
  if (survivors && this.currentCreatures.length === 0 && this.strategyPopulation > 0) return;
  addFixedCreatures(this);
}

/** the creatures a selection method chooses the survivors among: all but the fixed copies */
get selectableCreatures(): Creature[] {
  return this.currentCreatures.filter((creature) => !creature.fixedCopy);
}

// the creatures of the generation that are not fixed copies
private countWithoutFixed(): number {
  return this.currentCreatures.reduce((count, creature) => count + (creature.fixedCopy ? 0 : 1), 0);
}

get isFirstGeneration() {
  return this.worldController.currentGen == 1;
}
get currentGen() {
  return this.worldController.currentGen;
}

public creatureById(id: number) : Creature {

  for (let i = 0; i< this.currentCreatures.length; i++) {
    if (this.currentCreatures[i].id == id) {
      return this.currentCreatures[i];
    }
  }
  throw new Error ("Creature id not found");
}
}
