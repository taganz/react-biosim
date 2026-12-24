import { StopTracker, metricValue } from "@/simulation/headless/stopCondition";
import type { GenerationRow } from "@/simulation/headless/runHeadless";

const row = (generation: number, fitness: number, survivors = 0, run = 0): GenerationRow => ({
  run, generation, startingPopulation: 10, survivorCount: survivors, births: 0, deaths: 0, maxFitnessValue: fitness,
  durationMs: 0, nextPopulation: 10, nextPlants: 0, nextAnimalsSmall: 10, nextAnimalsLarge: 0, nextUnknown: 0, filterPassedCount: survivors,
});

describe("StopTracker", () => {
  test("survival is a percentage of the starting population", () => {
    expect(metricValue(row(1, 0, 4), "survival")).toBe(40);
    expect(metricValue({ ...row(1, 0, 0), startingPopulation: 0 }, "survival")).toBe(0);
  });

  test("stops when the metric reaches the target", () => {
    const tracker = new StopTracker({ target: 5 });
    expect(tracker.add(row(1, 3))).toBeUndefined();
    expect(tracker.add(row(2, 5))).toBe("reached");
    expect(tracker.reachedGeneration).toBe(2);
  });

  test("averages over the window, waiting until it is full", () => {
    const tracker = new StopTracker({ metric: "survival", target: 50, window: 3 });
    expect(tracker.add(row(1, 0, 9))).toBeUndefined();
    expect(tracker.value).toBeUndefined();
    expect(tracker.add(row(2, 0, 9))).toBeUndefined();
    expect(tracker.add(row(3, 0, 0))).toBe("reached"); // (90 + 90 + 0) / 3 = 60
    expect(tracker.value).toBe(60);
  });

  test("stops when the metric has not improved for stall generations", () => {
    const tracker = new StopTracker({ stall: 2, stallGain: 1 });
    expect(tracker.add(row(1, 10))).toBeUndefined();
    expect(tracker.add(row(2, 10.5))).toBeUndefined(); // the best, but not more than 10 + 1
    expect(tracker.add(row(3, 12))).toBeUndefined(); // an improvement
    expect(tracker.add(row(4, 9))).toBeUndefined();
    expect(tracker.add(row(5, 12.5))).toBe("stalled");
    expect(tracker.best).toBe(12.5);
    expect(tracker.bestGeneration).toBe(5);
  });

  test("starts again after an extinction", () => {
    const tracker = new StopTracker({ stall: 2 });
    tracker.add(row(1, 10));
    tracker.add(row(2, 5));
    expect(tracker.add(row(1, 1, 0, 1))).toBeUndefined();
    expect(tracker.best).toBe(1);
    expect(tracker.sinceImprovement).toBe(0);
  });
});
