import { speciesName } from "@/components/simulation/tabs/population/speciesName";

describe("speciesName", () => {
  test("gives the same name to the same id", () => {
    expect(speciesName("9a1cc9cd88ee15a2")).toBe(speciesName("9a1cc9cd88ee15a2"));
  });

  test("is two capitalised words", () => {
    expect(speciesName("9a1cc9cd88ee15a2")).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+$/);
  });

  test("spreads ids over many names", () => {
    const names = new Set<string>();
    for (let i = 0; i < 500; i++) names.add(speciesName(i.toString(16).padStart(16, "0")));
    expect(names.size).toBeGreaterThan(400);
  });
});
