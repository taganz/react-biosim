import { BITTEN_MARK_STEPS, stepsSinceBitten } from "../simulation/world/BittenPlantMarks";

const at = (currentGen: number, currentStep: number) => ({ currentGen, currentStep, stepsPerGen: 300 });

describe("stepsSinceBitten", () => {
  it("is null for a creature never bitten", () => {
    expect(stepsSinceBitten(null, 0, at(3, 50), true)).toBeNull();
  });

  it("counts the steps within a generation", () => {
    expect(stepsSinceBitten(3, 50, at(3, 50), false)).toBe(0);
    expect(stepsSinceBitten(3, 50, at(3, 55), false)).toBe(5);
  });

  it("counts across the start of the next generation only in continuous runs", () => {
    expect(stepsSinceBitten(3, 298, at(4, 2), true)).toBe(4);
    expect(stepsSinceBitten(3, 298, at(4, 2), false)).toBeNull();
  });

  it("is null once the mark has faded or for older generations", () => {
    expect(stepsSinceBitten(3, 50, at(3, 50 + BITTEN_MARK_STEPS), true)).toBeNull();
    expect(stepsSinceBitten(1, 299, at(3, 1), true)).toBeNull();
  });

  it("is null for a bite after the current step (a restart)", () => {
    expect(stepsSinceBitten(3, 80, at(3, 10), true)).toBeNull();
  });
});
