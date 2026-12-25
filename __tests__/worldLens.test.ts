import { LENS_CELLS, lensCenter, lensView, nextLensCells } from "@/simulation/world/worldLens";

describe("lensView", () => {
  test("centres the view on the cell", () => {
    expect(lensView([50, 40], 21, 100)).toEqual({ x: 40, y: 30, cells: 21 });
  });

  test("stays inside the world near its edges", () => {
    expect(lensView([0, 99], 21, 100)).toEqual({ x: 0, y: 79, cells: 21 });
    expect(lensView([-5, 200], 21, 100)).toEqual({ x: 0, y: 79, cells: 21 });
  });

  test("shows the whole of a world smaller than the view", () => {
    expect(lensView([3, 3], 21, 10)).toEqual({ x: 0, y: 0, cells: 10 });
  });

  test("the centre of a view gives the same view", () => {
    for (const cells of [...LENS_CELLS, 200]) {
      for (const center of [0, 7, 50, 99]) {
        const view = lensView([center, center], cells, 100);
        expect(lensView(lensCenter(view), cells, 100)).toEqual(view);
      }
    }
  });
});

describe("nextLensCells", () => {
  test("goes through the sides and stops at the ends", () => {
    expect(nextLensCells(21, -1, 100)).toBe(11);
    expect(nextLensCells(11, -1, 100)).toBeNull();
    expect(nextLensCells(21, 1, 100)).toBe(41);
    expect(nextLensCells(81, 1, 100)).toBeNull();
  });

  test("does not zoom out past the whole world, and zooms in from it", () => {
    expect(nextLensCells(41, 1, 30)).toBeNull();
    expect(nextLensCells(81, -1, 30)).toBe(21);
  });
});
