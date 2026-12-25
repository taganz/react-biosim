import type { GeneLocks } from "../creature/brain/geneLocks";
import { WorldEvents } from "../events/WorldEvents";
import { sameGenes } from "../creature/speciesId";
import { GenerationRegistry } from "./stats/GenerationRegistry";
import {Grid} from "./grid/Grid"
import WorldObject from "./objects/WorldObject";
import WorldControllerData, { RestartCriterion } from "./WorldControllerData";
import WorldGenerations, { PlaceResult } from "../generations/WorldGenerations";
import Creature from "../creature/Creature"
import SimulationLog, { LogOptions } from "../log/SimulationLog";
import generateRandomString from "@/helpers/generateRandomString";
import { checkWaterSettings } from "../water/checkWaterSettings";
import WorldWater from "../water/WorldWater";
import { SimulationData } from "../SimulationData";
import { PhenoTypeColorMode } from "../creature/PhenoTypeColorMode";
import { PhenotypeMetric } from "../creature/phenotypeMetrics";
import { randomSeed, setSeed, setRandomState } from "../helpers/random";
import { findLivingCreatureById } from "../generations/creatureQueries";
import Genome, { Gene } from "../creature/brain/Genome";
import { decodingFromData, translateGenome } from "../creature/brain/geneTranslation";

// max time (ms) spent computing steps before yielding to the browser
const MAX_TICK_MS = 30;


// Manages generation-step loop
// ImmediateSteps for canvas redraw 
// Extintion detection and restart
// Pause/resume
// Logger
/** options of the Simulation tab; WorldController.setRunOptions() applies them at once */
export interface RunOptions {
  simCode?: string;
  /** null: a new random seed for every run */
  seed?: number | null;
  phenotypeColorMode?: PhenoTypeColorMode;
  /** what the "fitness" phenotype mode shows */
  phenotypeMetric?: PhenotypeMetric;
  /** whether the world canvas draws the objects; a view option, not saved */
  showObjects?: boolean;
  restartWhen?: RestartCriterion;
}

export default class WorldController {
  static instance?: WorldController ;

  generations : WorldGenerations;
  grid: Grid;
  generationRegistry = new GenerationRegistry(this);
  /** the log of species and creatures (Simulation → Log) */
  simulationLog : SimulationLog;
  worldWater : WorldWater;
  simData : SimulationData;
  /** the configuration the run started (or was loaded) with; Update simulation changes simData but not this */
  private runStartSimData? : SimulationData;

  // initial values
  simCode: string = "XXX";
  /** true while simCode was picked at random (or came with a loaded file), false once the user chose it */
  isSimCodeRandom: boolean = true;
  /** seed of the random generator for this run: worldControllerData.seed, or a random one */
  seed: number = 0;
  size: number = 10;
  stepsPerGen: number = 0;
  initialPopulation: number = 0;
  objects: WorldObject[] = [];   // to be set externally
  // whether the world canvas draws the objects. They still act on the creatures when hidden
  showObjects = true;
  //waterFirstRainPerCell: number = 0;
  //waterCellCapacity: number = 0;
  
  // user values 
  pauseBetweenSteps: number = 0;
  immediateSteps: number = 1;    // number of steps to run without redrawing
  pauseBetweenGenerations: number = 0;
  /** when the run starts again from generation 1 (worldControllerData.restartWhen) */
  restartWhen: RestartCriterion = "extinct";
  /** ms the last world stays on screen before an automatic restart goes back to generation 1 */
  restartDelay = 1000;
  // whether the run has had animals (large ones) alive, so that losing them restarts it
  private _hadAnimals = false;
  private _hadLargeAnimals = false;
  /** restarts the run made by itself (extinction or restartWhen) since the user last started or loaded one */
  autoRestarts = 0;
  
  // state values
  currentGen: number = 1;
  currentStep: number = 1;
  lastGenerationDuration: number = 0; 
  /** id of a creature that is not alive yet: when it is born the run pauses and it is announced. null when none */
  watchedCreatureId: number | null = null;
  totalTime: number = 0;
  /** increases every time the canvas is told to redraw; costly UI values are recomputed only when it changes */
  redrawCount: number = 0;
  

  events: EventTarget = new EventTarget();
  _immediateStepsCounter : number = 1;
  _lastGenerationDate: Date = new Date();
  _lastPauseDate: Date | undefined = new Date();
  _pauseTime: number = 0;
  _timeoutId?: number;
  // without a pause between steps the next tick is not a timeout: browsers clamp chained
  // setTimeout calls to ~4 ms. In the browser it is a MessageChannel message, which cannot be
  // cancelled: each message carries a number and only the one in _pendingTick runs (0: none)
  private _tickChannel?: MessageChannel;
  private _pendingTick = 0;
  private _lastTick = 0;
  // Node has setImmediate instead
  private _immediateId?: ReturnType<typeof setImmediate>;
  private _runTick = () => { this.mainLoop(); };
  // incremented when the world is replaced (start/resume run), so a loop from the previous run stops
  private _runId = 0;
  private _paused = true;
  // a tick can be waiting inside an await (pause between generations, extinction restart)
  private _tickInFlight = false;
  // set during those two waits: the generation or the restart is half done, so it must not be saved
  private _wait?: { done: Promise<void>; resolve: () => void };

  constructor(sim: SimulationData) {
    this.simData = sim;
    this.loadWorldControllerInitialAndUserData(sim.worldControllerData);
    this.objects = sim.worldObjects;
    this.grid = new Grid(this.size, this.objects, sim.waterData.waterCellCapacity);
    this.generations = new WorldGenerations(this, sim.worldGenerationsData, this.grid);
    this.simulationLog = new SimulationLog(this);
    this.worldWater = new WorldWater(this.size, sim.waterData);   // TO DO should deal with this in startRun and resumeRun
    this.worldWater.firstRain(this.grid);
    // request worldCanvas initialization 
    this.events.dispatchEvent(
      new CustomEvent(WorldEvents.initializeWorld, { detail: { worldController: this } })
    );
  
    //console.log("*** worldController initialized ***");
  }

  /**
   * Starts a new run from generation 1 with sim as settings and map. Uses simCode
   * if given, otherwise a new random code; the code is also written into
   * sim.worldControllerData and returned.
   * Seeds the random generator with worldControllerData.seed, or a new random seed;
   * with reseed false (restart after an extinction) it goes on with the same numbers.
   * With keepPause true (a restart), a paused simulation stays paused with the creatures of
   * generation 1 in the world; otherwise the run starts at once.
   */
  public startRun(sim: SimulationData, simCode?: string, reseed: boolean = true, keepPause: boolean = false): string {
    // before changing anything, so the running world stays as it was
    const waterError = checkWaterSettings(sim).errors[0];
    if (waterError) throw new Error(waterError);
    this.simulationLog.beforeRunReplaced();

    if (reseed) {
      this.seed = sim.worldControllerData.seed ?? randomSeed();
      setSeed(this.seed);
    }
    this.simData = sim;
    this.runStartSimData = sim;
    this.loadWorldControllerInitialAndUserData(sim.worldControllerData);
    this.resetRestartTracking();
    this.objects = sim.worldObjects; 
    // a restart that repeats the run gets the running code, which stays random
    this.isSimCodeRandom = simCode === undefined || (simCode === this.simCode && this.isSimCodeRandom);
    this.simCode = simCode ?? generateRandomString(sim.constants.SIM_CODE_LENGTH);
    sim.worldControllerData.simCode = this.simCode;
    this.grid = new Grid(this.size, this.objects, sim.waterData.waterCellCapacity);
    this.worldWater = new WorldWater(this.size, sim.waterData);   // TO DO should deal with this in startRun and resumeRun
    this.generations = new WorldGenerations(this, sim.worldGenerationsData, this.grid);
    this.generationRegistry = new GenerationRegistry(this);
    this.simulationLog.onRunReplaced();
    this.initialPopulation = sim.worldGenerationsData.initialPopulation;
     
    // state data
    this.currentGen = 1;
    this.currentStep = 1;
    this.lastGenerationDuration = 0;
    this.totalTime = 0;
  
  
    this.events.dispatchEvent(
      new CustomEvent(WorldEvents.initializeWorld, { detail: { worldController: this } })
    );

    this.generations.populate();
    // after populating: the creatures take their mass from the cloud first, and the first rain
    // gets what is left, as between generations. Before, the rain could leave too little for them
    this.generationRegistry.recordRain(this.worldWater.firstRain(this.grid));
    this.startLoop(keepPause);

    return this.simCode;
  
  }

  /**
   * The code a restart with the Settings draft should use: the draft code if the user
   * chose it (now or in an earlier update), or if the draft is the configuration the run
   * started with and has a fixed seed, so the restart repeats the same simulation. Settings
   * applied with Update simulation make it another simulation. Otherwise undefined,
   * for a new random code.
   */
  public restartSimCode(draft: SimulationData): string | undefined {
    const draftCode = draft.worldControllerData.simCode;
    const repeatsRun = draft === this.runStartSimData && draft.worldControllerData.seed !== undefined;
    return draftCode !== this.simCode || !this.isSimCodeRandom || repeatsRun ? draftCode : undefined;
  }

  /**
   * Starts generation sim.worldControllerData.currentGen of a saved run, with
   * sim.startGenomes as its creatures (no mutation) and sim.stats as its history.
   * Keeps the simulation code of the saved run. keepPause as in startRun().
   */
  public startGeneration(sim: SimulationData, keepPause: boolean = false): void {

    this.simulationLog.beforeRunReplaced();
    this.restoreRandom(sim.worldControllerData);
    this.simData = sim;
    this.runStartSimData = sim;
    this.loadWorldControllerInitialAndUserData(sim.worldControllerData);
    this.resetRestartTracking();
    this.objects = sim.worldObjects;
    this.grid = new Grid(this.size, this.objects, sim.waterData.waterCellCapacity);
    this.worldWater = new WorldWater(this.size, sim.waterData);
    this.generations = new WorldGenerations(this, sim.worldGenerationsData, this.grid);
    this.generationRegistry = new GenerationRegistry(this);
    if (sim.stats !== undefined) {
      this.generationRegistry.copyExceptWorldController(sim.stats);
    }
    this.simulationLog.onRunReplaced();
    this.initialPopulation = sim.worldGenerationsData.initialPopulation;

    // state data
    this.simCode = sim.worldControllerData.simCode;
    this.isSimCodeRandom = true;
    this.currentGen = sim.worldControllerData.currentGen;
    this.currentStep = 1;
    this.lastGenerationDuration = sim.worldControllerData.lastGenerationDuration;
    this.totalTime = sim.worldControllerData.totalTime;

    this.events.dispatchEvent(
      new CustomEvent(WorldEvents.initializeWorld, { detail: { worldController: this } })
    );

    this.generations.populateWithGenomes(sim.startGenomes ?? []);
    // the creatures take their mass from the cloud before the first rain, as in startRun()
    this.worldWater.firstRain(this.grid);
    this.startLoop(keepPause);
  }

  /**
   * Loads a previous simulation and runs from its state: generation, step,
   * stats, and its creatures. The creatures come from `creatures` if given
   * (hot change of the running simulation), otherwise from sim.species.
   * keepPause as in startRun().
   */
  public resumeRun(sim: SimulationData, creatures?: Creature[], keepPause: boolean = false): void {
    // a loaded file replaces the run; a hot change goes on with it
    if (!creatures) this.simulationLog.beforeRunReplaced();

    const sourceCreatures : Creature[] = creatures ?? sim.species?.flatMap((species) => species.creatures) ?? [];
    // a hot change keeps the brains: the genes are rewritten for the new sensors, actions and neurons
    const oldDecoding = creatures ? this.generations.geneDecoding : undefined;
    const newDecoding = creatures ? decodingFromData(sim.worldGenerationsData) : undefined;
    const translate = (genes: Gene[]) =>
      oldDecoding && newDecoding ? translateGenome(genes, oldDecoding, newDecoding).genes : genes.slice();
    // a hot change stays in the same generation, so it keeps its start genomes
    const startGenomes = creatures
      ? this.generations.startGenomes.map((genome) => new Genome(translate(genome.genes)))
      : sourceCreatures.map((creature) => creature.brain.genome);
    // the cells keep their water, like the creatures keep their mass: the first rain would refill them
    const cellWater = creatures ? WorldWater.cellWater(this.grid) : sim.cellWater;
    // and the radiation of the pulses, over the normal levels of the new map
    const cellRadiation = creatures ? this.grid.radiation.excess() : sim.cellRadiation;
    // a hot change goes on with the same random numbers
    if (!creatures) {
      this.restoreRandom(sim.worldControllerData);
      this.runStartSimData = sim;
      this.resetRestartTracking();
    }
    this.simData = sim;
    this.loadWorldControllerInitialAndUserData(sim.worldControllerData);
    this.objects = sim.worldObjects;
    this.grid = new Grid(this.size, this.objects, sim.waterData.waterCellCapacity);
    this.worldWater = new WorldWater(this.size, sim.waterData);
    // a hot change keeps the species seen in the generation; a file gives when each species appeared
    const speciesRegistry = creatures ? this.generations.speciesRegistry : undefined;
    const firstGens = new Map((sim.species ?? []).map((species) => [species.id, species.firstGen]));
    this.generations = new WorldGenerations(this, sim.worldGenerationsData, this.grid, []);
    if (speciesRegistry) {
      this.generations.speciesRegistry = speciesRegistry;
      speciesRegistry.beginRestoring();
    } else {
      this.generations.speciesRegistry.beginPlacing();
    }
    // creatures are rebuilt so they use the new grid and settings;
    // the ones now outside the world or on an occupied cell are dropped
    // the reference genome of a species is translated once and shared by its creatures
    const speciesGenes = new Map<readonly number[], number[]>();
    for (const creature of sourceCreatures) {
      const genes = translate(creature.brain.genome.genes);
      const sameAsOwn = sameGenes(creature.speciesGenes, creature.brain.genome.genes);
      let reference = sameAsOwn ? undefined : speciesGenes.get(creature.speciesGenes);
      if (!sameAsOwn && !reference) {
        reference = translate([...creature.speciesGenes]);
        speciesGenes.set(creature.speciesGenes, reference);
      }
      this.generations.restoreCreature(creature, genes, firstGens.get(creature.speciesId), reference);
    }
    if (speciesRegistry) speciesRegistry.endRestoring();
    else this.generations.speciesRegistry.endPlacing();
    // the creatures take their mass from the cloud first, then the cells get theirs, as in startRun().
    // Older files have no cell water, and a hot change can change the world size
    if (!cellWater || !this.worldWater.restoreCells(this.grid, cellWater)) {
      this.worldWater.firstRain(this.grid);
    }
    if (cellRadiation) this.grid.radiation.restoreExcess(cellRadiation);
    this.generations.startGenomes = startGenomes;
    // a hot change keeps the history of the running simulation; sim.stats is the one from load time.
    // A file without stats starts an empty history.
    if (!creatures) {
      this.generationRegistry = new GenerationRegistry(this);
      if (sim.stats !== undefined) {
        this.generationRegistry.copyExceptWorldController(sim.stats);
      }
    }
    // a hot change goes on with the recording
    if (!creatures) this.simulationLog.onRunReplaced();
    this.initialPopulation = sim.worldGenerationsData.initialPopulation;


    // state data
    // a hot change with another code means the user chose it; a loaded file keeps its code
    // until the next restart, like a random one
    if (!creatures) {
      this.isSimCodeRandom = true;
    } else if (sim.worldControllerData.simCode !== this.simCode) {
      this.isSimCodeRandom = false;
    }
    this.simCode = sim.worldControllerData.simCode;
    this.currentGen = sim.worldControllerData.currentGen;
    this.currentStep = sim.worldControllerData.currentStep;
    this.lastGenerationDuration = sim.worldControllerData.lastGenerationDuration;
    this.totalTime = sim.worldControllerData.totalTime;

  
    this.events.dispatchEvent(
      new CustomEvent(WorldEvents.initializeWorld, { detail: { worldController: this } })
    );

    // a hot change goes on with the generation that is running
    this.startLoop(keepPause, !creatures);
  }

  // a new run (or a loaded one) has not had animals yet, nor restarted by itself; a hot change goes on with the run
  private resetRestartTracking() : void {
    this._hadAnimals = false;
    this._hadLargeAnimals = false;
    this.autoRestarts = 0;
  }

  /**
   * Why the run must start again after a step with this many creatures alive at its start,
   * following restartWhen, or undefined to go on. Animals count once the run has had them.
   */
  private restartReason(survivors: number): string | undefined {
    if (survivors === 0) return "All creatures dead";
    const { animalsAlive, largeAnimalsAlive } = this.generations;
    if (animalsAlive > 0) this._hadAnimals = true;
    if (largeAnimalsAlive > 0) this._hadLargeAnimals = true;
    if (this.restartWhen === "noAnimals" && this._hadAnimals && animalsAlive === 0) return "No animals alive";
    if (this.restartWhen === "noLargeAnimals" && this._hadLargeAnimals && largeAnimalsAlive === 0) return "No large animals alive";
    return undefined;
  }

  // a saved run goes on from its saved random state; older files get a new seed
  private restoreRandom(worldControllerData: WorldControllerData) : void {
    if (worldControllerData.rngState !== undefined) {
      this.seed = worldControllerData.runSeed ?? worldControllerData.seed ?? 0;
      setRandomState(worldControllerData.rngState);
    } else {
      this.seed = worldControllerData.seed ?? randomSeed();
      setSeed(this.seed);
    }
  }

  private loadWorldControllerInitialAndUserData(worldControllerData: WorldControllerData) : void {
    // --> load only worldController values. worldGeneration will load others

    this.size = worldControllerData.size;
    this.stepsPerGen = worldControllerData.stepsPerGen;
    this.pauseBetweenSteps = worldControllerData.pauseBetweenSteps;
    this.immediateSteps = worldControllerData.immediateSteps;
    this._immediateStepsCounter = this.immediateSteps;
    this.pauseBetweenGenerations = worldControllerData.pauseBetweenGenerations;
    this.restartWhen = worldControllerData.restartWhen ?? "extinct";

  }

  // speed controls of the control bar; they apply from the next step
  public setSpeed(pauseBetweenSteps: number, pauseBetweenGenerations: number, immediateSteps: number) : void {
    this.pauseBetweenSteps = pauseBetweenSteps;
    this.pauseBetweenGenerations = pauseBetweenGenerations;
    // restart the count, otherwise going from 200 to 20 waits for the rest of the 200 steps
    if (immediateSteps !== this.immediateSteps) {
      this._immediateStepsCounter = immediateSteps;
    }
    this.immediateSteps = immediateSteps;
  }

  // generations enters mainLoop() with currentCreatures already populated
  // Runs several steps per tick (up to Immediate steps or MAX_TICK_MS). Without a pause between
  // steps the next tick is a MessageChannel message (setImmediate in Node, see scheduleTick),
  // which browsers do not clamp to ~4 ms like chained setTimeout calls.
  private async mainLoop(): Promise<void> {

    const runId = this._runId;
    this._timeoutId = undefined;
    this._immediateId = undefined;
    this._tickInFlight = true;

    const maxSteps = this.pauseBetweenSteps > 0 ? 1 : Math.max(1, this.immediateSteps);
    const tickStart = performance.now();
    let stepsDone = 0;

    while (!this._paused && stepsDone < maxSteps && performance.now() - tickStart < MAX_TICK_MS) {
      const result = await this.runStep(runId);
      // the world was restarted or reloaded while this step was running; the new run has its own loop
      if (runId !== this._runId) return;
      this.checkWatchedCreature();
      stepsDone++;
      if (result === "generationEnded") break;
    }

    this._tickInFlight = false;

    // loop after pause
    if (!this._paused) {
      this.scheduleTick();
    }

  }

  private scheduleTick(): void {
    if (this.pauseBetweenSteps > 0) {
      this._timeoutId = window.setTimeout(this._runTick, this.pauseBetweenSteps);
    } else if (typeof setImmediate === "function") {
      // Node (headless runner, Jest): not clamped either, and Jest's fake timers control it
      this._immediateId = setImmediate(this._runTick);
    } else if (typeof MessageChannel !== "undefined") {
      if (!this._tickChannel) {
        this._tickChannel = new MessageChannel();
        this._tickChannel.port1.onmessage = (event: MessageEvent) => {
          // a cancelled tick, or one replaced by a newer one: running it would start a second loop
          if (event.data !== this._pendingTick) return;
          this._pendingTick = 0;
          this.mainLoop();
        };
      }
      this._pendingTick = ++this._lastTick;
      this._tickChannel.port2.postMessage(this._pendingTick);
    } else {
      this._timeoutId = window.setTimeout(this._runTick, 0);
    }
  }

  private cancelTick(): void {
    window.clearTimeout(this._timeoutId);
    this._timeoutId = undefined;
    if (this._immediateId !== undefined) clearImmediate(this._immediateId);
    this._immediateId = undefined;
    this._pendingTick = 0;
  }

  // stops any loop left from the previous run and starts a new one
  // with keepPause, a paused simulation shows the new world and waits for Play.
  // newGeneration false (hot change) keeps timing the generation that is running
  private startLoop(keepPause: boolean = false, newGeneration: boolean = true): void {
    this.cancelTick();
    this._runId++;
    this._tickInFlight = false;
    // the new world is complete; the wait of the previous run no longer matters
    this.endWait(this._wait);
    if (newGeneration) {
      // the generation time counts from now, without the pauses of the old run
      this._lastGenerationDate = new Date();
      this._pauseTime = 0;
      this._lastPauseDate = this._paused ? new Date() : undefined;
    }
    if (keepPause && this._paused) {
      // no step runs, so nothing else redraws the canvas or updates the tabs
      this.dispatchRedraw();
      this.notifyStateChange();
      return;
    }
    if (this._paused && this._lastPauseDate) {
      this._pauseTime += new Date().getTime() - this._lastPauseDate.getTime();
    }
    this._paused = false;
    this._lastPauseDate = undefined;
    this.notifyStateChange();
    this.mainLoop();
  }

  private beginWait(): { done: Promise<void>; resolve: () => void } {
    let resolve = () => {};
    const done = new Promise<void>((r) => { resolve = r; });
    this._wait = { done, resolve };
    return this._wait;
  }

  private endWait(wait: { done: Promise<void>; resolve: () => void } | undefined): void {
    if (!wait) return;
    if (this._wait === wait) this._wait = undefined;
    wait.resolve();
  }

  /** true during the pause between generations and the wait after an extinction */
  get isWaiting(): boolean {
    return this._wait !== undefined;
  }

  /** resolves when the world is between two steps, so that it can be saved */
  async untilBetweenSteps(): Promise<void> {
    while (this._wait) await this._wait.done;
  }

  private async runStep(runId: number): Promise<"continue" | "generationEnded" | "restarted"> {

    if (this.currentStep === 1) {
      this.events.dispatchEvent(
        new CustomEvent(WorldEvents.startGeneration, { detail: { worldController: this } })
      );
    }

    this.events.dispatchEvent(
      new CustomEvent(WorldEvents.startStep, { detail: { worldController: this } })
    );

    // the rain of a generation is spread over its steps, in every kind of run
    // (with rainTypeSine it follows a wave over the steps of the whole run)
    const runStep = (this.currentGen - 1) * this.stepsPerGen + this.currentStep - 1;
    const rained = this.worldWater.rain(this.grid, this.worldWater.stepRainFraction(runStep, this.stepsPerGen));
    this.generationRegistry.recordStepRain(rained, this.worldWater.lastRainShort);

    // the radiation of the pulses falls back towards the normal level of each cell
    this.grid.radiation.decay(this.generations.radiationHalfLife);

    // Compute step of every creature
    const numberOfSurvivorsThisStep : number = this.generations.step();
    
    this.events.dispatchEvent(
      new CustomEvent(WorldEvents.endStep, { detail: { worldController: this } })
    );

    
    this.sendRedrawEventEveryImmediateSteps();
    
    // RD if everybody is dead (or what restartWhen asks for has died out), wait and restart
    const restartReason = this.restartReason(numberOfSurvivorsThisStep);
    if (restartReason) {
      console.log(`${restartReason}. Restarting at generation ${this.currentGen}, step ${this.currentStep}`);
      // the last rows of the run, with the species that died out
      this.simulationLog.onExtinction();
      // a pause on the last world before going back to generation 1
      const wait = this.beginWait();
      await new Promise((resolve) => setTimeout(() => resolve(true), this.restartDelay));
      // the user may have restarted or loaded another simulation during the wait
      if (runId === this._runId) {
        // not reseeded: with a fixed seed it would die out the same way again.
        // Paused during the wait, it stays paused
        const autoRestarts = this.autoRestarts;
        this.startRun(this.simData, this.restartSimCode(this.simData), false, true);
        // startRun() starts the count again, as for a restart by the user
        this.autoRestarts = autoRestarts + 1;
        this.notifyStateChange();
      }
      this.endWait(wait);
      return "restarted";
    }


    this.generationRegistry.endStep();
    if (this.currentStep != this.stepsPerGen) this.simulationLog.onStepEnd();

    if (this.currentStep == this.stepsPerGen) {
      // the survivors are selected before the pause and the next generation is made after it
      const wait = this.pauseBetweenGenerations > 0 ? this.beginWait() : undefined;
      await this.endGeneration(runId);
      this.endWait(wait);
      return "generationEnded";
    }
    this.currentStep++;
    return "continue";

  }

  
  private async endGeneration(runId: number): Promise<void> {

    this.worldWater.evaporation(this.grid);
    this.simulationLog.onGenerationEnd();
    this.generations.closeAnimalGenomeStats();
    this.generations.closeSpeciesDistances();
    if (!this.generations.isContinuous) {
      // selected before the pause, while the generation that ends is still in the world
      this.generations.selectSurvivors();
    }

    // Small pause
    if (this.pauseBetweenGenerations > 0) {
      await new Promise((resolve) =>
        setTimeout(() => resolve(true), this.pauseBetweenGenerations)
      );
      // don't touch the new world if it was restarted or reloaded during the pause
      if (runId !== this._runId) return;
    }
    //this._immediateStepsCounter = this.immediateSteps;

    
    this.lastGenerationDuration = new Date().getTime() - this._lastGenerationDate.getTime() - this._pauseTime;
    this._lastGenerationDate = new Date();
    this._pauseTime = 0;
    this.totalTime += this.lastGenerationDuration;
    this._lastPauseDate = undefined;

    this.currentStep = 1;
    this.currentGen++;
    
    if (this.generations.isContinuous) {
      // the creatures carry on and the water is kept
      this.generations.endTimeWindow();
    } else {
      this.generations.selectionAndRepopulate();

      const creaturesMass = this.generations.currentCreatures.reduce((total, creature) => total + creature.mass, 0);
      if (!this.generations.selectionMethod.filter.keepsWater) {
        this.worldWater.reset();
        // the mass of the new generation comes from the cloud, as in generation 1
        this.worldWater.getWaterFromCloud(creaturesMass);
        this.generationRegistry.recordRain(this.worldWater.firstRain(this.grid));
      } else {
        // the cells keep their water, but the creatures were replaced
        this.worldWater.replaceCreaturesWater(creaturesMass);
      }
    }
    this.generationRegistry.startGeneration();
    // GENERATION_START is logged by runStep() at step 1 of the new generation
    this.events.dispatchEvent(
      new CustomEvent(WorldEvents.endGeneration, { detail: { worldController: this } })
    );
  }

  private dispatchRedraw() : void {
    this.redrawCount++;
    this.events.dispatchEvent(
      new CustomEvent(WorldEvents.redraw, { detail: { worldController: this } })
    );
  }

  private sendRedrawEventEveryImmediateSteps() : void { 
    if (this.immediateSteps == 1) {
      this.dispatchRedraw();
    } else
    if (this._immediateStepsCounter > 0) {
      this._immediateStepsCounter--;
      if (this._immediateStepsCounter == 0) {
        this.dispatchRedraw();
        this._immediateStepsCounter = this.immediateSteps;
      } 
    }
  }

  


  /** waits for a creature with this id to be born (null stops waiting) */
  /**
   * A pulse of radiation centred on cell (x, y): see GridRadiation.pulse(). The births of the
   * creatures in those cells mutate more until it decays. Redraws the world, also while paused.
   * Returns the number of cells raised
   */
  irradiate(x: number, y: number, radius: number, intensity: number): number {
    if (!this.grid.isTileInsideWorld(x, y)) return 0;
    const cells = this.grid.radiation.pulse(x, y, radius, intensity);
    if (cells > 0) {
      this.dispatchRedraw();
      this.notifyStateChange();
    }
    return cells;
  }

  /**
   * Puts a creature with these genes on cell (x, y), replacing the one there (see
   * WorldGenerations.placeCreature). The genes are read with the sensors and actions of the running
   * simulation. Refused during the pause between generations and the wait after an extinction,
   * when the world is half way. Works paused and running: the loop only gives way between steps.
   * label names it in the EVENT row of the log. Redraws the world, also while paused.
   */
  placeCreature(x: number, y: number, genes: readonly Gene[], label: string, locks: GeneLocks | null = null): PlaceResult {
    if (this.isWaiting) return { error: "waiting" };
    const result = this.generations.placeCreature([x, y], genes, locks);
    if (result.error) return result;
    const { creature, replaced } = result;
    this.simulationLog.onUserEvent(
      "placeCreature",
      `${label} placed at (${x}, ${y}) as creature ${creature.id} of species ${creature.speciesId}` +
        (replaced ? `, replacing creature ${replaced.id} of species ${replaced.speciesId}` : "")
    );
    this.dispatchRedraw();
    this.notifyStateChange();
    return result;
  }

  watchCreatureId(id: number | null): void {
    this.watchedCreatureId = id;
    this.notifyStateChange();
  }

  // births happen during the steps and when a generation is populated, so this runs after every step
  private checkWatchedCreature(): void {
    if (this.watchedCreatureId === null) return;
    const creature = findLivingCreatureById(this.generations, this.watchedCreatureId);
    if (!creature) return;
    this.watchedCreatureId = null;
    this.pause();
    // the steps run without redrawing may have hidden the birth
    this.dispatchRedraw();
    this.events.dispatchEvent(
      new CustomEvent(WorldEvents.watchedCreatureBorn, { detail: { worldController: this, creature } })
    );
  }

  pause(): void {
    if (!this._paused) {
      this._paused = true;
      this.cancelTick();
      this._lastPauseDate = new Date();
    }
    this.notifyStateChange();
  }

  resume(): void {
    if (this._paused) {
      this._paused = false;
      this._pauseTime += this._lastPauseDate
        ? new Date().getTime() - this._lastPauseDate.getTime()
        : 0;

      // a tick still waiting inside an await will schedule the next one itself
      if (!this._tickInFlight) {
        this.mainLoop();
      }
    }
    this.notifyStateChange();
  }

  /**
   * Changes LOG_* constants of the running simulation, so they are saved with it. A recording
   * keeps the options it started with. simData is replaced, not mutated: the Settings draft may
   * share its constants. Returns the new simData.
   */
  setLogOptions(options: Partial<LogOptions>) : SimulationData {
    // log options do not change the simulation, so a restart still repeats the run
    const isRunStart = this.simData === this.runStartSimData;
    this.simData = {...this.simData, constants: {...this.simData.constants, ...options}};
    if (isRunStart) this.runStartSimData = this.simData;
    this.notifyStateChange();
    return this.simData;
  }

  /**
   * Replaces POPULATION_DEFAULT_SPECIES of the running simulation with the same species linked to
   * the Lab (their labId and lab name), so a draft that matched it still matches it. Names and links
   * do not change the run; the genomes and shares must be the same. Returns the new simData.
   */
  setDefaultSpeciesLinks(species: { name: string; genome: number[]; share?: number; labId?: string }[]) : SimulationData {
    const isRunStart = this.simData === this.runStartSimData;
    this.simData = {...this.simData, constants: {...this.simData.constants, POPULATION_DEFAULT_SPECIES: species}};
    if (isRunStart) this.runStartSimData = this.simData;
    this.notifyStateChange();
    return this.simData;
  }

  /**
   * Changes the run options of the Simulation tab, which apply at once: the simulation
   * code (renames the running simulation, and later restarts keep it), the seed (used by
   * the next restart; null makes it random), the restart criterion, the phenotype color mode and its metric, and whether the
   * objects are drawn (a view option, kept in the controller and not in simData).
   * simData is replaced, not mutated, like in setLogOptions(). Returns the new simData.
   */
  setRunOptions(options: RunOptions) : SimulationData {
    const { simCode, seed, phenotypeColorMode, phenotypeMetric, showObjects, restartWhen } = options;
    if (showObjects !== undefined) this.showObjects = showObjects;
    const worldControllerData = { ...this.simData.worldControllerData };
    const worldGenerationsData = { ...this.simData.worldGenerationsData };
    if (simCode !== undefined) {
      this.simCode = simCode;
      this.isSimCodeRandom = false;
      worldControllerData.simCode = simCode;
    }
    if (seed !== undefined) {
      if (seed === null) delete worldControllerData.seed;
      else worldControllerData.seed = seed;
    }
    if (restartWhen !== undefined) {
      this.restartWhen = restartWhen;
      worldControllerData.restartWhen = restartWhen;
    }
    if (phenotypeColorMode !== undefined) {
      this.generations.phenotypeColorMode = phenotypeColorMode;
      worldGenerationsData.phenotypeColorMode = phenotypeColorMode;
    }
    if (phenotypeMetric !== undefined) {
      this.generations.phenotypeMetric = phenotypeMetric;
      worldGenerationsData.phenotypeMetric = phenotypeMetric;
    }
    // the shades need a scale, also while paused
    this.generationRegistry.updatePhenotypeScale();
    // a restart still repeats the run unless the seed now differs from the one the run used
    const isRunStart = this.simData === this.runStartSimData
      && (worldControllerData.seed === undefined || worldControllerData.seed === this.seed);
    this.simData = { ...this.simData, worldControllerData, worldGenerationsData };
    if (isRunStart) this.runStartSimData = this.simData;
    // the colors and the objects change also while paused
    if (phenotypeColorMode !== undefined || phenotypeMetric !== undefined || showObjects !== undefined) this.dispatchRedraw();
    this.notifyStateChange();
    return this.simData;
  }

  /**
   * Runs one step and stays paused, pausing first if it was running. It does nothing while another
   * step is still running: the pause between generations or the wait after an extinction
   */
  async stepOnce(): Promise<void> {
    this.pause();
    if (this._tickInFlight) return;
    const runId = this._runId;
    this._tickInFlight = true;
    // the pause ends here for the time of the generation, and starts again after the step
    if (this._lastPauseDate) this._pauseTime += new Date().getTime() - this._lastPauseDate.getTime();
    this._lastPauseDate = undefined;

    const result = await this.runStep(runId);
    // restarted or reloaded while the step was running: the new run has its own loop
    if (runId !== this._runId) return;
    this._tickInFlight = false;
    this.checkWatchedCreature();
    // resume() during the step leaves the next tick to it
    if (!this._paused) {
      this.scheduleTick();
      return;
    }
    this._lastPauseDate ??= new Date();
    // the step may not have redrawn (Immediate steps above 1), or it made a new generation
    if (this.immediateSteps !== 1 || result === "generationEnded") this.dispatchRedraw();
    this.notifyStateChange();
  }

  // lets the UI know about changes that happen while the simulation loop is not running
  notifyStateChange() : void {
    this.events.dispatchEvent(
      new CustomEvent(WorldEvents.stateChange, { detail: { worldController: this } })
    );
  }

  get isPaused(): boolean {
    return this._paused;
  }
}
