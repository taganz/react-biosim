import { countsByWeight, interleave } from "@/simulation/generations/population/shares";
import { creaturesBySpecies, speciesShare } from "@/simulation/generations/population/DefaultSpeciesPopulation";

describe('shares', () => {
  test('countsByWeight rounds to the largest remainders, ties to the lowest index', () => {
    expect(countsByWeight([2, 1], 30)).toEqual([20, 10]);
    expect(countsByWeight([1, 1, 1], 10)).toEqual([4, 3, 3]);
    expect(countsByWeight([3, 0, 1], 10)).toEqual([8, 0, 2]);
    expect(countsByWeight([0, 0], 5)).toEqual([3, 2]);
    expect(countsByWeight([], 5)).toEqual([]);
  });

  test('interleave gives each index its count, spread out', () => {
    expect(interleave([2, 1])).toEqual([0, 1, 0]);
    expect(interleave([0, 2])).toEqual([1, 1]);
    const order = interleave([6, 3, 1]);
    expect([0, 1, 2].map((i) => order.filter((x) => x === i).length)).toEqual([6, 3, 1]);
  });

  test('with equal shares the order is i mod n, as before shares existed', () => {
    for (let n = 1; n <= 6; n++) {
      for (let total = 0; total <= 40; total++) {
        const order = interleave(countsByWeight(new Array(n).fill(1), total));
        expect(order).toEqual(Array.from({ length: total }, (_, i) => i % n));
      }
    }
  });

  test('a missing or invalid share counts as 1', () => {
    expect(speciesShare({})).toBe(1);
    expect(speciesShare({ share: -1 })).toBe(1);
    expect(speciesShare({ share: "2" })).toBe(1);
    expect(speciesShare({ share: 0 })).toBe(0);
    expect(creaturesBySpecies([{ share: 3 }, {}], 8)).toEqual([6, 2]);
  });
});
