import WorldController from "@/simulation/world/WorldController";
import WorldCanvas from "@/simulation/world/WorldCanvas";
import { WorldEvents } from "@/simulation/events/WorldEvents";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import type { SimulationOverrides } from "@/simulation/headless/runHeadless";
import Genome, { Gene } from "@/simulation/creature/brain/Genome";
import { evolutionSimulationData } from "./evolutionScenarios";
import { BestCreature, BestRule, TrailRecorder } from "./bestCreature";
import type Creature from "@/simulation/creature/Creature";
import worldControllerSimDataHotChange from "@/simulation/world/worldControllerSimDataHotChange";

/**
 * Replaces the objects of the map (areas and walls) of the run in the controller with those of these
 * overrides, without starting again: the creatures stay where they are, in the same generation, as
 * Update simulation does in the main app. Call it between two steps, not from a step's event.
 */
export function changeWorldObjects(controller: WorldController, overrides: SimulationOverrides): void {
  const current = controller.simData;
  const objects = evolutionSimulationData(controller, overrides).worldObjects;
  worldControllerSimDataHotChange(controller, {
    ...current,
    worldObjects: objects,
    worldGenerationsData: { ...current.worldGenerationsData },
    worldControllerData: { ...current.worldControllerData },
  });
}

/*
The engine as the classroom pages about evolution use it (/aula/seleccion, /aula/laberinto): one
WorldController and one WorldCanvas, without the store of the main app, as AulaWorld does for the
food chain. The difference is that these runs go by generations: the page shows one value per
generation, measured at its last step while its creatures are still in the world, and the run
stops after a number of generations, or when no creature is left to have children.

Plain TypeScript: the page only calls these methods and listens to onChange.
*/

export type GenerationsSpeed = "slow" | "normal" | "fast";

/** pause between steps and between generations (ms), and steps between redraws */
const SPEEDS: Record<GenerationsSpeed, { pause: number; betweenGenerations: number; steps: number }> = {
  // slow enough to follow one creature, with a stop at the end of each generation to see who made it
  slow: { pause: 30, betweenGenerations: 1200, steps: 1 },
  normal: { pause: 0, betweenGenerations: 400, steps: 2 },
  fast: { pause: 0, betweenGenerations: 0, steps: 25 },
};

export type GenerationPoint<S> = S & { generation: number };

/** what the page shows, rebuilt at most once per animation frame */
export type GenerationsState<S> = {
  running: boolean;
  /** the generation in the world, from 1 */
  generation: number;
  /** step of that generation, from 1 to stepsPerGen */
  step: number;
  stepsPerGen: number;
  /** one point per finished generation */
  history: readonly GenerationPoint<S>[];
  /** the last generation had no survivors: the population died out and the run stopped */
  extinct: boolean;
  /** the run reached its last generation and stopped */
  finished: boolean;
  /** the world of preview(), paused before its first step: resume() runs it */
  preview: boolean;
  /** the generation in which changeMap() changed the map of this run, if it did */
  mapChangedAt: number | null;
};

export type GenerationsWorldOptions<S, I> = {
  /** the score of a generation, at its last step */
  measure: (controller: WorldController) => S;
  /** the run stops after this many generations */
  maxGenerations: number;
  /** how to find the best creature of a generation; without it getBest() gives null */
  best?: BestRule<I>;
  /** the colour of each creature on the world, in place of its own */
  colorOf?: (creature: Creature) => string;
  /** write the number of each spawn zone on the world (default true) */
  showZoneNumbers?: boolean;
};

export default class GenerationsWorld<S extends object, I = unknown> {
  readonly controller: WorldController;
  private canvas: WorldCanvas;
  private speed: GenerationsSpeed = "normal";
  private history: GenerationPoint<S>[] = [];
  private started = false;
  private extinct = false;
  private finished = false;
  private previewing = false;
  private mapChangedAt: number | null = null;
  /** changeMap() is replacing the world: its initializeWorld is not a new run nor an extinction */
  private changingMap = false;
  private frame = 0;
  private listeners = new Set<(state: GenerationsState<S>) => void>();
  private state: GenerationsState<S>;
  private trails: TrailRecorder<I> | null;

  constructor(canvasElement: HTMLCanvasElement, private options: GenerationsWorldOptions<S, I>) {
    this.trails = options.best ? new TrailRecorder(options.best) : null;
    this.controller = new WorldController(startUpScenarioSimulationData);
    this.canvas = new WorldCanvas(this.controller, canvasElement);
    // the page writes the generation next to the world, in Spanish
    this.canvas.showGeneration = false;
    this.canvas.colorOf = options.colorOf ?? null;
    this.canvas.showZoneNumbers = options.showZoneNumbers ?? true;
    const events = this.controller.events;
    events.addEventListener(WorldEvents.initializeWorld, this.onInitialize);
    events.addEventListener(WorldEvents.endStep, this.onEndStep);
    events.addEventListener(WorldEvents.endGeneration, this.notify);
    events.addEventListener(WorldEvents.redraw, this.onRedraw);
    events.addEventListener(WorldEvents.stateChange, this.notify);
    this.state = this.buildState();
  }

  /** A new run of the scenario, from generation 1; it starts running at once. Throws if it cannot start */
  start(overrides: SimulationOverrides, seed?: number): void {
    this.newRun(overrides, seed, false);
  }

  /**
   * The first generation of a run with these overrides, paused before its first step, so that the
   * page can show it; resume() runs it. Throws, and leaves the world on screen as it was, as start().
   */
  preview(overrides: SimulationOverrides, seed?: number): void {
    this.controller.pause();
    this.newRun(overrides, seed, true);
  }

  /**
   * A run of one or more generations whose first one is these copies of a genome, without
   * mutations, placed as generation 1 would be. Starts at once, or paused before its first step as
   * preview() does. Throws if it cannot start
   */
  startCopies(overrides: SimulationOverrides, genes: Gene[], copies: number, paused = false): void {
    const sim = evolutionSimulationData(this.controller, overrides);
    sim.startGenomes = Array.from({ length: copies }, () => new Genome(genes.slice()));
    const wasStarted = this.started;
    this.started = false;
    if (paused) this.controller.pause();
    try {
      this.controller.startGeneration(sim, paused);
    } catch (error) {
      this.started = wasStarted;
      throw error;
    }
    this.previewing = paused;
    this.applySpeed();
    this.notify();
  }

  /**
   * Changes the map of the run on screen to that of these overrides, in the middle of the
   * generation, without starting again (a climate change). Only during a run that has not ended
   */
  changeMap(overrides: SimulationOverrides): void {
    if (!this.started || this.previewing || this.extinct || this.finished) return;
    this.changingMap = true;
    try {
      changeWorldObjects(this.controller, overrides);
    } finally {
      this.changingMap = false;
    }
    this.mapChangedAt = this.controller.currentGen;
    this.canvas.redraw();
    this.notify();
  }

  /** the best creature of the generation in the world, or of the last one that ended; see bestCreature.ts */
  getBest(): BestCreature<I> | null {
    return this.trails?.best(this.controller, this.finished) ?? null;
  }

  pause(): void { this.controller.pause(); }

  resume(): void {
    if (this.extinct || this.finished) return;
    this.previewing = false;
    this.controller.resume();
  }

  setSpeed(speed: GenerationsSpeed): void {
    this.speed = speed;
    this.applySpeed();
  }

  getState(): GenerationsState<S> { return this.state; }

  subscribe(listener: (state: GenerationsState<S>) => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  /** stops the loop and the listeners; the page calls it when it unmounts */
  destroy(): void {
    this.controller.pause();
    const events = this.controller.events;
    events.removeEventListener(WorldEvents.initializeWorld, this.onInitialize);
    events.removeEventListener(WorldEvents.endStep, this.onEndStep);
    events.removeEventListener(WorldEvents.endGeneration, this.notify);
    events.removeEventListener(WorldEvents.redraw, this.onRedraw);
    events.removeEventListener(WorldEvents.stateChange, this.notify);
    cancelAnimationFrame(this.frame);
    this.listeners.clear();
  }

  /**
   * Redraws the world now, for example after the canvas changed size. Not after the run finished or
   * died out: the engine already holds the next generation (or a new run), and the world on screen is
   * how the last one ended
   */
  redraw(): void {
    if (!this.finished && !this.extinct) this.canvas.redraw();
  }

  private newRun(overrides: SimulationOverrides, seed: number | undefined, paused: boolean): void {
    const sim = evolutionSimulationData(this.controller, overrides, seed);
    // startRun() announces the new world (initializeWorld) before it returns, so mark it as ours first
    const wasStarted = this.started;
    this.started = false;
    try {
      this.controller.startRun(sim, undefined, true, paused);
    } catch (error) {
      this.started = wasStarted;
      throw error;
    }
    this.previewing = paused;
    this.applySpeed();
    this.notify();
  }

  private applySpeed(): void {
    const { pause, betweenGenerations, steps } = SPEEDS[this.speed];
    this.controller.setSpeed(pause, betweenGenerations, steps);
  }

  private onInitialize = () => {
    if (this.changingMap) return;
    // the first one is our start; any later one is the engine starting again because no creature
    // survived: stop there and keep the history
    if (this.started) {
      this.controller.pause();
      this.extinct = true;
      this.notify();
      return;
    }
    this.started = true;
    this.extinct = false;
    this.finished = false;
    this.mapChangedAt = null;
    this.history = [];
    this.trails?.reset();
    this.applySpeed();
    this.canvas.redraw();
    this.notify();
  };

  private onEndStep = () => {
    // the restart starts its loop after initializeWorld, so the pause there does not hold: stop here
    if (this.extinct || this.finished) {
      this.controller.pause();
      return;
    }
    const controller = this.controller;
    this.trails?.record(controller);
    if (controller.currentStep === controller.stepsPerGen) {
      this.history.push({ ...this.options.measure(controller), generation: controller.currentGen });
      if (controller.currentGen >= this.options.maxGenerations) {
        // the world stays as the last generation ended, with its creatures where they got to
        this.finished = true;
        controller.pause();
        this.canvas.redraw();
      }
      this.notify();
    } else if (controller.currentStep % 10 === 0) {
      this.notify();
    }
  };

  private onRedraw = () => { this.redraw(); };

  private buildState(): GenerationsState<S> {
    const controller = this.controller;
    // when the run finishes the engine has already made the next generation, which never runs, and
    // when it dies out it has started a new run: report the last one, whose end the world shows
    const finishedAt = this.finished || this.extinct ? this.history[this.history.length - 1]?.generation : undefined;
    return {
      running: !controller.isPaused,
      generation: finishedAt ?? (this.started ? controller.currentGen : 0),
      step: finishedAt !== undefined ? controller.stepsPerGen : this.started ? controller.currentStep : 0,
      stepsPerGen: controller.stepsPerGen,
      history: this.history.slice(),
      extinct: this.extinct,
      finished: this.finished,
      preview: this.previewing,
      mapChangedAt: this.mapChangedAt,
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
