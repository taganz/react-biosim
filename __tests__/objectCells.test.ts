import RectangleObject from "@/simulation/world/objects/RectangleObject";
import EllipseObject from "@/simulation/world/objects/EllipseObject";

const columns = (pixels: [number, number][]) => new Set(pixels.map(([x]) => x));
const rows = (pixels: [number, number][]) => new Set(pixels.map(([, y]) => y));

describe("cells of relative objects", () => {
  it("a rectangle that ends at the right edge covers the last column", () => {
    const rect = new RectangleObject(0.85, 0, 0.15, 1);
    rect.computePixels(64);
    const xs = columns(rect.pixels);
    expect(Math.min(...xs)).toBe(54);
    expect(Math.max(...xs)).toBe(63);
  });

  it("a rectangle that ends at the bottom edge covers the last row", () => {
    const rect = new RectangleObject(0, 0.85, 1, 0.15);
    rect.computePixels(64);
    expect(Math.max(...rows(rect.pixels))).toBe(63);
  });

  it("a sum just under a cell boundary is not one cell short", () => {
    // 0.3 + 0.6 is 0.8999… in floating point
    const rect = new RectangleObject(0.3, 0, 0.6, 0.1);
    rect.computePixels(10);
    expect([...columns(rect.pixels)].sort((a, b) => a - b)).toEqual([3, 4, 5, 6, 7, 8]);
  });

  it("whole-cell rectangles keep their cells", () => {
    const rect = new RectangleObject(0.25, 0.5, 0.5, 0.25);
    rect.computePixels(8);
    expect(rect.pixels.length).toBe(4 * 2);
    expect(Math.min(...columns(rect.pixels))).toBe(2);
    expect(Math.max(...columns(rect.pixels))).toBe(5);
  });

  it("an ellipse that ends at the right edge reaches the last column", () => {
    const ellipse = new EllipseObject(0.85, 0, 0.15, 1);
    ellipse.computePixels(64);
    expect(Math.max(...columns(ellipse.pixels))).toBe(63);
  });
});
