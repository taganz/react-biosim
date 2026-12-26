import WorldController from "@/simulation/world/WorldController";
import WorldCanvas from "@/simulation/world/WorldCanvas";
import { WorldEvents } from "@/simulation/events/WorldEvents";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import type { SavedSimulationData } from "@/simulation/serialization/data/SavedSimulationData";
import type { SimulationData } from "@/simulation/SimulationData";
import { AulaCounts, AulaOptions, aulaBuiltInBase, aulaColors, aulaSimulationData, countAula } from "./aulaScenario";

/*
The engine as the /aula/ecosistema page uses it: one WorldController and one WorldCanvas, without the Jotai
store of the main app. It starts the classroom scenario (a base, see aulaScenario.ts) with the
options of the page, runs it at one of three speeds, and keeps the history of plants, herbivores
and carnivores for the chart.

Other continuous classroom pages (/aula/poblaciones, /aula/oasis) use it with their own scenario:
how their options turn the base into a run (AulaScenario). A page may also change the world in the
middle of a run (changeWorld(), the drought of /aula/oasis).

Plain TypeScript: the page only calls these methods and listens to onChange.
*/

/** how a page turns its options into a run of the base */
export type AulaScenario<O> = {
  simulationData: (controller: WorldController, base: SavedSimulationData, options: O) => SimulationData;
  /**
   * pause once when only plants are left (on /aula/ecosistema, where animals start: nothing more can
   * happen but the plants filling the world)
   */
  pauseWhenOnlyPlants: boolean;
  /** the run ends, paused for good, after this many steps; without it, it goes on */
  maxSteps?: (options: O) => number;
  /** paint the water of the empty cells under the creatures (/aula/oasis: the oases and the desert) */
  showWater?: boolean;
  /** the colour of a full cell when showing the water */
  waterColor?: [number, number, number];
};

/** the food chain of /aula/ecosistema */
export const FOOD_CHAIN_SCENARIO: AulaScenario<AulaOptions> = { simulationData: aulaSimulationData, pauseWhenOnlyPlants: true };

export type AulaSpeed = "slow" | "normal" | "fast";

/** pause between steps (ms) and steps between redraws */
const SPEEDS: Record<AulaSpeed, { pause: number; steps: number }> = {
  slow: { pause: 40, steps: 1 },
  normal: { pause: 0, steps: 2 },
  fast: { pause: 0, steps: 10 },
};

/** a point of the history every this many steps */
export const AULA_SAMPLE_EVERY = 10;

export type AulaPoint = AulaCounts & { step: number };

export type AulaExtinction = { level: keyof AulaCounts; step: number };

/** what the page shows, rebuilt at most once per animation frame */
export type AulaState = {
  running: boolean;
  /** steps since the start */
  step: number;
  counts: AulaCounts;
  history: readonly AulaPoint[];
  /** levels that had creatures and have none left, in the order they died out, with the step */
  extinct: readonly AulaExtinction[];
  /** every creature died: the world was emptied and the run stopped */
  allDead: boolean;
  /** the run reached the maxSteps of its scenario and stopped */
  finished: boolean;
  /** the steps the run on screen lasts, when it ends */
  maxSteps: number | undefined;
  /**
   * only plants are left: the run paused itself once, since nothing more can happen but the plants
   * filling the world; resume() goes on
   */
  onlyPlants: boolean;
  /** the world of preview(), paused before its first step: resume() runs it */
  preview: boolean;
  /** the step of the last changeWorld() of the run, if any */
  changedAt: number | undefined;
  /** the colour each kind is drawn with, kept from the last time one was alive */
  colors: Partial<Record<keyof AulaCounts, string>>;
};

const LEVELS: (keyof AulaCounts)[] = ["plants", "herbivores", "carnivores"];

export default class AulaWorld<O = AulaOptions> {
  readonly controller: WorldController;
  private canvas: WorldCanvas;
  private speed: AulaSpeed = "normal";
  private step = 0;
  private history: AulaPoint[] = [];
  private extinct: AulaExtinction[] = [];
  private started = false;
  private allDead = false;
  private finished = false;
  /** the maxSteps of the run on screen */
  private maxSteps: number | undefined;
  private onlyPlants = false;
  private previewing = false;
  private changedAt: number | undefined;
  /** during changeWorld(): the engine announces the changed world, which is not a new run */
  private changing = false;
  private hadAtStart: AulaCounts = { plants: 0, herbivores: 0, carnivores: 0 };
  private colors: Partial<Record<keyof AulaCounts, string>> = {};
  private frame = 0;
  private listeners = new Set<(state: AulaState) => void>();
  private state: AulaState;
  /** the saved simulation the runs start from: the built-in scenario until setBase() */
  private base: SavedSimulationData;

  constructor(canvasElement: HTMLCanvasElement, private scenario: AulaScenario<O> = FOOD_CHAIN_SCENARIO as AulaScenario<O>) {
    this.controller = new WorldController(startUpScenarioSimulationData);
    // the classroom pages draw only the obstacles, not the areas (Show objects off)
    this.controller.showObjects = false;
    this.canvas = new WorldCanvas(this.controller, canvasElement);
    // generations mean nothing in a continuous run; the page shows the days
    this.canvas.showGeneration = false;
    this.canvas.showWater = scenario.showWater ?? false;
    if (scenario.waterColor) this.canvas.waterColor = scenario.waterColor;
    const events = this.controller.events;
    events.addEventListener(WorldEvents.initializeWorld, this.onInitialize);
    events.addEventListener(WorldEvents.endStep, this.onEndStep);
    events.addEventListener(WorldEvents.redraw, this.onRedraw);
    events.addEventListener(WorldEvents.stateChange, this.notify);
    this.base = aulaBuiltInBase(this.controller);
    this.state = this.buildState();
  }

  getBase(): SavedSimulationData { return this.base; }

  /** the base of the next start(); the run on screen goes on as it is */
  setBase(base: SavedSimulationData): void {
    this.base = base;
  }

  /**
   * A new run of the base with these options, from step 0; it starts running at once. Throws, and
   * leaves the run on screen as it was, if the base cannot start (for example, too little water).
   */
  start(options: O): void {
    this.newRun(options, false);
  }

  /**
   * The world a run with these options starts with, paused before its first step, so that the
   * page can show it; resume() runs it. Throws, and leaves the world on screen as it was, as start().
   */
  preview(options: O): void {
    this.controller.pause();
    this.newRun(options, true);
    // generation 1 is in the world now: count it for the boxes under the world
    this.hadAtStart = countAula(this.controller);
    this.colors = { ...this.colors, ...aulaColors(this.controller) };
    this.notify();
  }

  pause(): void { this.controller.pause(); }

  resume(): void {
    if (this.allDead || this.finished) return;
    this.previewing = false;
    this.controller.resume();
  }

  /**
   * Changes the world of the run on screen, keeping its creatures and its days (the drought of
   * /aula/oasis). Only during a run that has started and not ended.
   */
  changeWorld(change: (controller: WorldController) => void): void {
    if (!this.started || this.previewing || this.allDead || this.finished) return;
    this.changing = true;
    try {
      change(this.controller);
    } finally {
      this.changing = false;
    }
    this.changedAt = this.step;
    this.applySpeed();
    this.canvas.redraw();
    this.notify();
  }

  setSpeed(speed: AulaSpeed): void {
    this.speed = speed;
    this.applySpeed();
  }

  getState(): AulaState { return this.state; }

  subscribe(listener: (state: AulaState) => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  /** stops the loop and the listeners; the page calls it when it unmounts */
  destroy(): void {
    this.controller.pause();
    const events = this.controller.events;
    events.removeEventListener(WorldEvents.initializeWorld, this.onInitialize);
    events.removeEventListener(WorldEvents.endStep, this.onEndStep);
    events.removeEventListener(WorldEvents.redraw, this.onRedraw);
    events.removeEventListener(WorldEvents.stateChange, this.notify);
    cancelAnimationFrame(this.frame);
    this.listeners.clear();
  }

  /** redraws the world now, for example after the canvas changed size */
  redraw(): void { this.canvas.redraw(); }

  private newRun(options: O, paused: boolean): void {
    const sim = this.scenario.simulationData(this.controller, this.base, options);
    // startRun() announces the new world (initializeWorld) before it returns, so mark it as ours
    // first; it checks the water before changing anything, so if it throws the old run is intact
    const wasStarted = this.started;
    this.started = false;
    try {
      this.controller.startRun(sim, undefined, true, paused);
    } catch (error) {
      this.started = wasStarted;
      throw error;
    }
    this.previewing = paused;
    this.maxSteps = this.scenario.maxSteps?.(options);
    this.applySpeed();
  }

  private applySpeed(): void {
    const { pause, steps } = SPEEDS[this.speed];
    this.controller.setSpeed(pause, 0, steps);
  }

  private onInitialize = () => {
    if (this.changing) return;
    // the first one is our start; any later one is the engine starting again because every
    // creature died: stop there and keep the history, which is what the class wants to see
    if (this.started) {
      this.controller.pause();
      this.allDead = true;
      // the last sample may be up to AULA_SAMPLE_EVERY steps old: end the history at zero
      this.history.push({ step: this.step, plants: 0, herbivores: 0, carnivores: 0 });
      for (const level of LEVELS) {
        if (this.hadAtStart[level] > 0 && !this.extinct.some((e) => e.level === level)) {
          this.extinct.push({ level, step: this.step });
        }
      }
      this.notify();
      return;
    }
    this.started = true;
    this.allDead = false;
    this.finished = false;
    this.onlyPlants = false;
    this.changedAt = undefined;
    this.step = 0;
    this.history = [];
    this.extinct = [];
    this.hadAtStart = { plants: 0, herbivores: 0, carnivores: 0 };
    this.applySpeed();
    this.canvas.redraw();
    this.notify();
  };

  private onEndStep = () => {
    // the restart starts its loop after initializeWorld, so the pause there does not hold: stop here
    if (this.allDead || this.finished) {
      this.controller.pause();
      return;
    }
    this.step++;
    if (this.step === 1) {
      // generation 1 is placed by now
      this.hadAtStart = countAula(this.controller);
      this.colors = { ...this.colors, ...aulaColors(this.controller) };
    }
    const last = this.maxSteps !== undefined && this.step >= this.maxSteps;
    if (this.step === 1 || this.step % AULA_SAMPLE_EVERY === 0 || last) {
      const counts = countAula(this.controller);
      this.history.push({ step: this.step, ...counts });
      for (const level of LEVELS) {
        if (this.hadAtStart[level] > 0 && counts[level] === 0 && !this.extinct.some((e) => e.level === level)) {
          this.extinct.push({ level, step: this.step });
        }
      }
      // only once a run, so that Seguir can go on
      if (this.scenario.pauseWhenOnlyPlants && !this.onlyPlants
        && counts.plants > 0 && counts.herbivores === 0 && counts.carnivores === 0) {
        this.onlyPlants = true;
        this.controller.pause();
      }
      if (last) {
        this.finished = true;
        this.controller.pause();
      }
      this.notify();
    }
  };

  private onRedraw = () => { this.canvas.redraw(); };

  private buildState(): AulaState {
    return {
      running: !this.controller.isPaused,
      step: this.step,
      counts: this.history.length ? this.history[this.history.length - 1] : this.hadAtStart,
      history: this.history.slice(),
      extinct: this.extinct.slice(),
      allDead: this.allDead,
      finished: this.finished,
      maxSteps: this.maxSteps,
      onlyPlants: this.onlyPlants,
      preview: this.previewing,
      changedAt: this.changedAt,
      colors: this.colors,
    };
  }

  // at most one new state, and one call to the listeners, per animation frame
  private notify = () => {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.state = this.buildState();
      this.listeners.forEach((listener) => listener(this.state));
    });
  };
}
