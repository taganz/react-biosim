import MutationRings, { MUTATION_RING_DURATION_MS, MUTATION_RINGS_MAX } from "@/simulation/world/MutationRings";
import { MUTATION_BIRTHS_KEPT, MutationBirth } from "@/simulation/generations/WorldGenerations";
import type WorldGenerations from "@/simulation/generations/WorldGenerations";

// the part of WorldGenerations that MutationRings reads
function fakeGenerations(): WorldGenerations & { add: (n: number) => void } {
  const generations = {
    recentMutationBirths: [] as MutationBirth[],
    mutationBirthCount: 0,
    add(n: number) {
      for (let i = 0; i < n; i++) {
        this.mutationBirthCount++;
        this.recentMutationBirths.push({ x: i, y: i, index: this.mutationBirthCount });
        if (this.recentMutationBirths.length > MUTATION_BIRTHS_KEPT) this.recentMutationBirths.shift();
      }
    },
  };
  return generations as unknown as WorldGenerations & { add: (n: number) => void };
}

describe("MutationRings", () => {
  test("starts a ring only for births after it first saw the generations", () => {
    const rings = new MutationRings();
    const generations = fakeGenerations();
    generations.add(3);
    rings.collect(generations, 0, true);
    expect(rings.isActive(0)).toBe(false);
    generations.add(2);
    rings.collect(generations, 10, true);
    expect(rings.isActive(10)).toBe(true);
  });

  test("rings fade out after their duration", () => {
    const rings = new MutationRings();
    const generations = fakeGenerations();
    rings.collect(generations, 0, true);
    generations.add(1);
    rings.collect(generations, 100, true);
    expect(rings.isActive(100 + MUTATION_RING_DURATION_MS - 1)).toBe(true);
    expect(rings.isActive(100 + MUTATION_RING_DURATION_MS)).toBe(false);
  });

  test("disabled, births are marked seen and show no ring when enabled again", () => {
    const rings = new MutationRings();
    const generations = fakeGenerations();
    rings.collect(generations, 0, true);
    generations.add(4);
    rings.collect(generations, 10, false);
    rings.collect(generations, 20, true);
    expect(rings.isActive(20)).toBe(false);
  });

  test("a new generations object starts over without rings", () => {
    const rings = new MutationRings();
    const first = fakeGenerations();
    rings.collect(first, 0, true);
    first.add(1);
    rings.collect(first, 10, true);
    const second = fakeGenerations();
    second.add(5);
    rings.collect(second, 20, true);
    expect(rings.isActive(20)).toBe(false);
  });

  test("draws at most MUTATION_RINGS_MAX rings", () => {
    const rings = new MutationRings();
    const generations = fakeGenerations();
    rings.collect(generations, 0, true);
    generations.add(MUTATION_RINGS_MAX + 20);
    rings.collect(generations, 10, true);
    let arcs = 0;
    const ctx = {
      save() {}, restore() {}, beginPath() {}, stroke() {},
      arc() { arcs++; },
    } as unknown as CanvasRenderingContext2D;
    rings.draw(ctx, 5, 5, 10);
    expect(arcs).toBe(MUTATION_RINGS_MAX);
  });
});
