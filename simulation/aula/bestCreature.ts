import type WorldController from "@/simulation/world/WorldController";
import type Creature from "@/simulation/creature/Creature";
import type { Gene } from "@/simulation/creature/brain/Genome";

/*
The best creature of a generation, for the classroom pages about evolution: the page marks it on the
world with the path it followed, and can run copies of it (GenerationsWorld.startCopies).

TrailRecorder keeps, for every creature of the generation in the world, the cell it was in after
each step, and the step at which its score last went up. The best is the one with the highest score;
of those with the same score, the one that reached it first (in the maze: the first to get out).

Plain TypeScript: it reads the creatures and draws no random numbers.
*/

/** how a page ranks its creatures, and what it wants to know about the best */
export type BestRule<I> = {
  /** higher is better; computed after every step */
  score: (creature: Creature) => number;
  /** what the page tells about the best, read when it is chosen */
  describe: (creature: Creature) => I;
};

export type BestCreature<I> = {
  generation: number;
  /** the size of the world, to place the path on the canvas */
  worldSize: number;
  /** the cells it went through: its birth cell, then one per step */
  trail: [number, number][];
  /** the step at which it reached its score */
  reachedAt: number;
  /** the step the generation was at when it was chosen */
  step: number;
  /** the whole generation had run */
  complete: boolean;
  genes: Gene[];
  color: string;
  info: I;
};

type Track = { trail: number[]; score: number; reachedAt: number };

export class TrailRecorder<I> {
  private generation = 0;
  private tracks = new Map<Creature, Track>();
  /** the best of the last generation that ran to its end */
  private lastComplete: BestCreature<I> | null = null;

  constructor(private rule: BestRule<I>) {}

  /** a new run: forget everything */
  reset(): void {
    this.generation = 0;
    this.tracks.clear();
    this.lastComplete = null;
  }

  /** after each step; at the last step of a generation it keeps its best */
  record(controller: WorldController): void {
    if (controller.currentGen !== this.generation) {
      this.generation = controller.currentGen;
      this.tracks.clear();
    }
    const step = controller.currentStep;
    for (const creature of controller.generations.currentCreatures) {
      let track = this.tracks.get(creature);
      if (!track) {
        // the first step of the creature: it started from the cell it was in before it
        track = { trail: [creature.lastPosition[0], creature.lastPosition[1]], score: -Infinity, reachedAt: step };
        this.tracks.set(creature, track);
      }
      track.trail.push(creature.position[0], creature.position[1]);
      const score = this.rule.score(creature);
      if (score > track.score) {
        track.score = score;
        track.reachedAt = step;
      }
    }
    if (step === controller.stepsPerGen) this.lastComplete = this.pick(controller, true);
  }

  /**
   * The best creature to show now: of the generation in the world if it has run some steps,
   * otherwise of the last one that ran to its end. Null before any step.
   */
  best(controller: WorldController, finished: boolean): BestCreature<I> | null {
    // after the last generation the engine already holds the next one, which never ran
    if (finished) return this.lastComplete;
    if (controller.currentGen === this.generation && this.tracks.size > 0) {
      return this.pick(controller, controller.currentStep >= controller.stepsPerGen);
    }
    return this.lastComplete;
  }

  private pick(controller: WorldController, complete: boolean): BestCreature<I> | null {
    let best: Creature | null = null;
    let bestTrack: Track | null = null;
    for (const creature of controller.generations.currentCreatures) {
      const track = this.tracks.get(creature);
      if (!track) continue;
      if (!bestTrack || track.score > bestTrack.score
        || (track.score === bestTrack.score && track.reachedAt < bestTrack.reachedAt)) {
        best = creature;
        bestTrack = track;
      }
    }
    if (!best || !bestTrack) return null;
    const trail: [number, number][] = [];
    for (let i = 0; i < bestTrack.trail.length; i += 2) trail.push([bestTrack.trail[i], bestTrack.trail[i + 1]]);
    return {
      generation: this.generation,
      worldSize: controller.simData.worldControllerData.size,
      trail,
      reachedAt: bestTrack.reachedAt,
      step: controller.currentStep,
      complete,
      genes: best.brain.genome.genes.slice(),
      color: best.getColor(),
      info: this.rule.describe(best),
    };
  }
}
