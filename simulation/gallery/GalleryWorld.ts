import WorldController from "@/simulation/world/WorldController";
import WorldCanvas from "@/simulation/world/WorldCanvas";
import { WorldEvents } from "@/simulation/events/WorldEvents";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import { loadSavedWorldAndResumeRun } from "@/simulation/world/loadWorld";
import { loadViewOptions } from "@/simulation/serialization/viewOptions";

/*
The engine as the gallery page (/galeria/<slug>) uses it: one WorldController and one WorldCanvas,
without the Jotai store of the main app, like the classroom pages. It loads a .sim file (a stage of
the simulation) paused, and runs it at one of four speeds. The page only calls these methods and
listens to subscribe().
*/

export type GallerySpeed = "slow" | "normal" | "fast" | "fastest";

/** pause between steps (ms) and steps between redraws */
const SPEEDS: Record<GallerySpeed, { pause: number; steps: number }> = {
  slow: { pause: 30, steps: 1 },
  normal: { pause: 0, steps: 2 },
  fast: { pause: 0, steps: 20 },
  fastest: { pause: 0, steps: 300 },
};

export type GalleryGeneration = { generation: number; survivors: number; population: number };

/** what the page shows, rebuilt at most once per animation frame */
export type GalleryState = {
  loaded: boolean;
  running: boolean;
  generation: number;
  step: number;
  stepsPerGen: number;
  /** a continuous run: it has no selection, so the page counts the living instead of the survivors */
  continuous: boolean;
  /** creatures alive now, by trophic level */
  plants: number;
  herbivores: number;
  carnivores: number;
  /** the last generation that ended, with its survivors */
  last: GalleryGeneration | undefined;
};

export default class GalleryWorld {
  readonly controller: WorldController;
  private canvas: WorldCanvas;
  private speed: GallerySpeed = "normal";
  private loaded = false;
  private frame = 0;
  private listeners = new Set<(state: GalleryState) => void>();
  private state: GalleryState;

  constructor(canvasElement: HTMLCanvasElement) {
    this.controller = new WorldController(startUpScenarioSimulationData);
    this.canvas = new WorldCanvas(this.controller, canvasElement);
    // the page shows the generation under the world
    this.canvas.showGeneration = false;
    const events = this.controller.events;
    events.addEventListener(WorldEvents.initializeWorld, this.onRedraw);
    events.addEventListener(WorldEvents.redraw, this.onRedraw);
    events.addEventListener(WorldEvents.endStep, this.notify);
    events.addEventListener(WorldEvents.endGeneration, this.notify);
    events.addEventListener(WorldEvents.stateChange, this.notify);
    this.state = this.buildState();
  }

  /**
   * Loads a saved simulation, paused, as the Load button of the app does: a setup starts a new run,
   * a file with creatures goes on from where it was saved. Throws, and leaves the world on screen as
   * it was, if the file cannot be loaded.
   */
  load(text: string): void {
    this.controller.pause();
    const view = text.includes('"viewOptions"') ? loadViewOptions(JSON.parse(text).viewOptions) : {};
    loadSavedWorldAndResumeRun(this.controller, text);
    // the areas explain the simulation: show them unless the file says otherwise
    this.controller.showObjects = view.showObjects ?? true;
    this.canvas.showWater = view.showWater ?? false;
    this.canvas.showRadiation = view.showRadiation ?? false;
    this.loaded = true;
    this.applySpeed();
    this.canvas.redraw();
    this.notify();
  }

  pause(): void { this.controller.pause(); }

  resume(): void {
    if (!this.loaded) return;
    this.controller.resume();
  }

  setSpeed(speed: GallerySpeed): void {
    this.speed = speed;
    this.applySpeed();
  }

  getState(): GalleryState { return this.state; }

  subscribe(listener: (state: GalleryState) => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  /** redraws the world now, for example after the canvas changed size */
  redraw(): void { this.canvas.redraw(); }

  /** stops the loop and the listeners; the page calls it when it unmounts */
  destroy(): void {
    this.controller.pause();
    const events = this.controller.events;
    events.removeEventListener(WorldEvents.initializeWorld, this.onRedraw);
    events.removeEventListener(WorldEvents.redraw, this.onRedraw);
    events.removeEventListener(WorldEvents.endStep, this.notify);
    events.removeEventListener(WorldEvents.endGeneration, this.notify);
    events.removeEventListener(WorldEvents.stateChange, this.notify);
    cancelAnimationFrame(this.frame);
    this.listeners.clear();
  }

  private applySpeed(): void {
    const { pause, steps } = SPEEDS[this.speed];
    this.controller.setSpeed(pause, 0, steps);
  }

  private onRedraw = () => {
    this.canvas.redraw();
    this.notify();
  };

  private buildState(): GalleryState {
    const controller = this.controller;
    const generations = controller.generationRegistry.generations;
    const last = generations[generations.length - 1];
    const count = { plant: 0, animal_small: 0, animal_large: 0, unknown: 0 };
    if (this.loaded) {
      for (const creature of controller.generations.currentCreatures) {
        if (creature.isAlive) count[creature.trophicLevel]++;
      }
    }
    return {
      loaded: this.loaded,
      running: !controller.isPaused,
      generation: controller.currentGen,
      step: controller.currentStep,
      stepsPerGen: controller.stepsPerGen,
      continuous: this.loaded && controller.generations.isContinuous,
      plants: count.plant,
      herbivores: count.animal_small,
      carnivores: count.animal_large,
      last: last && { generation: last.generation, survivors: last.survivorCount, population: last.startingPopulation },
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
