import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { GeneDecoding } from "@/simulation/creature/brain/geneTranslation";
import { allGeneLists, fromLabSpecies, labDecoding, toLabSpecies } from "@/simulation/lab/labSpecies";
import { Generation1Entry, linkGeneration1, unlinkChanged } from "@/simulation/lab/labGeneration1";

const gene = (sourceType: number, sourceId: number, sinkType: number, sinkId: number, weight = 1234) =>
  ((sourceType << 31) | (sourceId << 24) | (sinkType << 23) | (sinkId << 16) | weight) >>> 0;
const sensorToAction = (sensorId: number, actionId: number, weight = 1234) =>
  gene(NeuronType.SENSOR, sensorId, NeuronType.ACTION, actionId, weight);

describe("species of generation 1 marked in the lab", () => {
  const all = allGeneLists();
  const scenario: GeneDecoding = { sensors: [all.sensors[2], all.sensors[5]], actions: [all.actions[0], all.actions[3]], maxNeurons: 2 };
  let ids = 0;
  const newId = () => `new-${ids++}`;
  beforeEach(() => { ids = 0; });

  it("adds an entry without a lab species to the lab and links it", () => {
    const entries: Generation1Entry[] = [{ name: "A", genome: [sensorToAction(1, 1)], share: 2 }];
    const result = linkGeneration1([], entries, scenario, newId);
    expect(result.added).toBe(1);
    expect(result.lab).toHaveLength(1);
    expect(result.lab[0]).toMatchObject({ id: "new-0", name: "A" });
    expect(result.entries[0]).toEqual({ name: "A", genome: [sensorToAction(1, 1)], share: 2, labId: "new-0" });
  });

  it("keeps the labId of the entry for the new lab species when it is free", () => {
    const entries: Generation1Entry[] = [{ name: "A", genome: [sensorToAction(1, 1)], labId: "lab-x" }];
    const result = linkGeneration1([], entries, scenario, newId);
    expect(result.lab[0].id).toBe("lab-x");
    expect(result.entries).toBe(entries);
  });

  it("links an entry to a lab species with the same genes", () => {
    const species = toLabSpecies([sensorToAction(0, 1)], scenario, { id: "a", name: "Lab A", source: "" });
    const entries: Generation1Entry[] = [{ name: "File A", genome: [sensorToAction(0, 1)] }];
    const result = linkGeneration1([species], entries, scenario, newId);
    expect(result.added).toBe(0);
    expect(result.lab).toHaveLength(1);
    // the lab is the source: the entry gets its name
    expect(result.entries[0]).toEqual({ name: "Lab A", genome: [sensorToAction(0, 1)], labId: "a" });
  });

  it("gives a linked entry the genes and name of its lab species, rewritten for the scenario", () => {
    const species = toLabSpecies([sensorToAction(0, 1, 99)], scenario, { id: "a", name: "Edited", source: "" });
    const entries: Generation1Entry[] = [{ name: "Old", genome: [sensorToAction(0, 1, 5)], share: 3, labId: "a" }];
    const result = linkGeneration1([species], entries, scenario, newId);
    expect(result.lab).toHaveLength(1);
    expect(result.entries[0]).toEqual({ name: "Edited", genome: fromLabSpecies(species, scenario).genes, share: 3, labId: "a" });
  });

  it("does not link two entries to the same lab species", () => {
    const species = toLabSpecies([sensorToAction(0, 1)], scenario, { id: "a", name: "A", source: "" });
    const entries: Generation1Entry[] = [
      { name: "A", genome: [sensorToAction(0, 1)], labId: "a" },
      { name: "A again", genome: [sensorToAction(0, 1)], labId: "a" },
    ];
    const result = linkGeneration1([species], entries, scenario, newId);
    expect(result.added).toBe(1);
    expect(result.entries.map((entry) => entry.labId)).toEqual(["a", "new-0"]);
  });

  it("returns the same arrays when everything is linked", () => {
    const first = linkGeneration1([], [{ name: "A", genome: [sensorToAction(1, 0)] }], scenario, newId);
    const second = linkGeneration1(first.lab, first.entries, scenario, newId);
    expect(second.lab).toBe(first.lab);
    expect(second.entries).toBe(first.entries);
    expect(second.added).toBe(0);
  });

  it("follows the sensors the scenario enables", () => {
    // the lab species reads a sensor the scenario does not enable: the entry loses that gene
    const species = toLabSpecies([sensorToAction(7, 0), sensorToAction(2, 0)], labDecoding(2), { id: "a", name: "A", source: "" });
    const entries: Generation1Entry[] = [{ name: "A", genome: [], labId: "a" }];
    const result = linkGeneration1([species], entries, scenario, newId);
    expect(result.entries[0].genome).toEqual(fromLabSpecies(species, scenario).genes);
    expect(result.entries[0].genome).toHaveLength(1);
  });

  it("unlinks the entries of a loaded file whose lab species has other genes", () => {
    const species = toLabSpecies([sensorToAction(0, 1, 99)], scenario, { id: "a", name: "A", source: "" });
    const same = toLabSpecies([sensorToAction(1, 1)], scenario, { id: "b", name: "B", source: "" });
    const entries: Generation1Entry[] = [
      { name: "A", genome: [sensorToAction(0, 1, 5)], labId: "a" },
      { name: "B", genome: [sensorToAction(1, 1)], labId: "b" },
      { name: "C", genome: [sensorToAction(1, 0)], labId: "gone" },
    ];
    expect(unlinkChanged([species, same], entries, scenario)).toEqual([
      { name: "A", genome: [sensorToAction(0, 1, 5)] },
      { name: "B", genome: [sensorToAction(1, 1)], labId: "b" },
      { name: "C", genome: [sensorToAction(1, 0)] },
    ]);
  });
});
