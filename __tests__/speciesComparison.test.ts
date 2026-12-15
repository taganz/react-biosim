import { comparisonRows, SpeciesColumn, SpeciesTraits } from "@/components/simulation/tabs/population/speciesComparison";
import type { SpeciesStats } from "@/simulation/generations/creatureQueries";

const balance = {
  start: 1, photosynthesis: 0.5, fromPlants: 0, fromAnimals: 0, basal: 0.1, thinking: 0.1, moving: 0.1,
  attacking: 0, reproductionCost: 0, givenToChildren: 0, takenByPredator: 0, end: 1.2, notAssimilated: 0,
};

const stats = (overrides: Partial<SpeciesStats> = {}): SpeciesStats => ({
  alive: 3, started: 2, bornSince: 2, died: 1,
  living: { age: 10, mass: 1.5, health: 100, distance: 4, stepsStopped: 2, canMove: 100, canReproduce: 50 },
  perCreature: { children: 0.5, plantBites: 1, animalBites: 0, plantKills: 0, animalKills: 0, attacks: 1, photosynthesis: 0, fromPlants: 0, fromAnimals: 0, balance },
  averageAgeAtDeath: 20,
  deathCauses: [{ cause: "old", percentage: 100 }],
  ...overrides,
});

const traits = (overrides: Partial<SpeciesTraits> = {}): SpeciesTraits => ({
  massAtBirth: 1, basalConsumption: 0.01, thinkCost: 0.02, metabolismEnabled: true, eatsPrey: false,
  genes: 8, staminaGenes: null, birthMassGenes: null, detectRadiusGenes: null, neurons: 2, connections: 5,
  stamina: 1, birthMassFactor: null, detectRadius: null, oscillatorPeriodGenes: null, oscillatorPeriod: null,
  ...overrides,
});

const row = (rows: ReturnType<typeof comparisonRows>, label: string) => rows.find((r) => r.label === label);

describe("comparisonRows", () => {
  it("gives one value per species in every row", () => {
    const columns: SpeciesColumn[] = [{ stats: stats(), traits: traits() }, { stats: stats({ alive: 7 }), traits: traits({ genes: 12 }) }];
    const rows = comparisonRows(columns, 100);
    for (const r of rows) expect(r.values).toHaveLength(2);
    expect(row(rows, "Alive")!.values).toEqual(["3", "7"]);
    expect(row(rows, "Genes")!.values).toEqual(["8", "12"]);
  });

  it("shows a dash where a species has no value", () => {
    const columns: SpeciesColumn[] = [
      { stats: stats(), traits: traits() },
      { stats: stats({ living: null, died: 0, averageAgeAtDeath: null, deathCauses: [] }), traits: traits() },
    ];
    const rows = comparisonRows(columns, 100);
    expect(row(rows, "Age")!.values).toEqual(["10.0", "—"]);
    expect(row(rows, "Old age")!.values).toEqual(["100%", "—"]);
  });

  it("leaves out the rows that apply to none of the species", () => {
    const rows = comparisonRows([{ stats: stats(), traits: traits() }], 100);
    expect(row(rows, "Health")).toBeUndefined();
    expect(row(rows, "Attacks")).toBeUndefined();
    expect(row(rows, "Genes stamina")).toBeUndefined();
    expect(row(rows, "Eaten")).toBeUndefined();
  });

  it("adds the animal rows when one species eats prey", () => {
    const rows = comparisonRows([{ stats: stats(), traits: traits() }, { stats: stats(), traits: traits({ eatsPrey: true }) }], 100);
    expect(row(rows, "Attacks")!.values).toEqual(["—", "1.00"]);
    expect(row(rows, "+ Eaten from plants")).toBeDefined();
  });
});
