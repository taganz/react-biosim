import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { decodeGene } from "@/simulation/creature/brain/buildNetwork";
import { GeneDecoding, translateGenome } from "@/simulation/creature/brain/geneTranslation";
import {
  allGeneLists, basicPlant, fromLabSpecies, labDecoding, loadLab, mergeLab, missingForLab, saveLab, saveSpeciesFile, speciesFileName, toLabSpecies, withMaxNeurons,
} from "@/simulation/lab/labSpecies";
import migrateSavedSimulationData from "@/simulation/serialization/migrateSavedSimulationData";
import { readImportFile } from "@/simulation/creature/importSpecies";
import { APP_VERSION } from "@/simulation/appVersion";

const gene = (sourceType: number, sourceId: number, sinkType: number, sinkId: number, weight = 1234) =>
  ((sourceType << 31) | (sourceId << 24) | (sinkType << 23) | (sinkId << 16) | weight) >>> 0;
const sensorToAction = (sensorId: number, actionId: number) => gene(NeuronType.SENSOR, sensorId, NeuronType.ACTION, actionId);

// the names a gene connects, read with a decoding
function describe2(g: number, decoding: GeneDecoding) {
  const c = decodeGene(g, { sensorCount: decoding.sensors.length, actionCount: decoding.actions.length, maxNeurons: decoding.maxNeurons });
  const source = c.sourceType === NeuronType.SENSOR ? decoding.sensors[c.sourceId] : `N${c.sourceId}`;
  const sink = c.sinkType === NeuronType.ACTION ? decoding.actions[c.sinkId] : `N${c.sinkId}`;
  return `${source}>${sink}`;
}

describe("lab species", () => {
  const all = allGeneLists();
  const scenario: GeneDecoding = { sensors: [all.sensors[2], all.sensors[5]], actions: [all.actions[0], all.actions[3]], maxNeurons: 2 };

  it("keeps the brain when a genome comes into the lab and goes back", () => {
    const genes = [sensorToAction(1, 1), gene(NeuronType.SENSOR, 0, NeuronType.NEURON, 1)];
    const lab = toLabSpecies(genes, scenario, { id: "a", name: "A", source: "test" });
    expect(lab.maxNeurons).toBe(2);
    expect(lab.genes.map((g) => describe2(g, labDecoding(2)))).toEqual(genes.map((g) => describe2(g, scenario)));
    expect(fromLabSpecies(lab, scenario).genes.map((g) => describe2(g, scenario))).toEqual(genes.map((g) => describe2(g, scenario)));
  });

  it("lists what a destination lacks, in table order", () => {
    const sensorIds = [7, 3];
    const lab = toLabSpecies(sensorIds.map((id) => sensorToAction(id, 0)), labDecoding(4), { id: "a", name: "A", source: "" });
    const missing = missingForLab([lab], scenario);
    expect(missing.sensors).toEqual([all.sensors[3], all.sensors[7]]);
    expect(missing.actions).toEqual([]);
    expect(missing.maxNeurons).toBeNull();
    // without enabling them, the genes of the missing sensors are deleted on the way
    expect(fromLabSpecies(lab, scenario).removed).toBe(1);
  });

  it("asks for more neurons when a neuron would fold", () => {
    const lab = toLabSpecies([gene(NeuronType.NEURON, 3, NeuronType.ACTION, 0)], labDecoding(4), { id: "a", name: "A", source: "" });
    expect(missingForLab([lab], scenario).maxNeurons).toBe(4);
  });

  it("changes Max neurons keeping the neuron numbers that still exist", () => {
    const lab = toLabSpecies([gene(NeuronType.NEURON, 1, NeuronType.ACTION, 2)], labDecoding(3), { id: "a", name: "A", source: "" });
    const more = withMaxNeurons(lab, 6);
    expect(more.genes.map((g) => describe2(g, labDecoding(6)))).toEqual([`N1>${all.actions[2]}`]);
  });

  it("saves and loads, rewriting genes saved with other tables", () => {
    const lab = toLabSpecies([sensorToAction(4, 2)], labDecoding(2), { id: "a", name: "A", source: "s" });
    const saved = JSON.parse(JSON.stringify(saveLab([lab])));
    expect(loadLab(saved)).toEqual([lab]);

    // saved when the tables had only some of the sensors: positions differ
    const old = { sensors: [all.sensors[4]], actions: [all.actions[2]], species: [{ ...lab, genes: [sensorToAction(0, 0)], originalGenes: [sensorToAction(0, 0)] }] };
    const [loaded] = loadLab(old);
    expect(describe2(loaded.genes[0], labDecoding(2))).toBe(`${all.sensors[4]}>${all.actions[2]}`);
  });

  it("loads genes of a renamed sensor under its new name, and drops those of a removed one", () => {
    const old = {
      sensors: ["Mass", "PredatorDistance", "PredatorDirection"], actions: [all.actions[2]],
      species: [{ id: "a", name: "A", source: "", maxNeurons: 1, genes: [sensorToAction(1, 0), sensorToAction(2, 0)] }],
    };
    const [loaded] = loadLab(old);
    expect(loaded.genes.map((g) => describe2(g, labDecoding(1)))).toEqual([`PredatorProximity>${all.actions[2]}`]);
  });

  it("ignores what it cannot read", () => {
    expect(loadLab(null)).toEqual([]);
    expect(loadLab({ sensors: [], actions: [], species: [{ name: "x", genes: "nope" }, null] })).toEqual([]);
  });

  it("adds the species of a file once, with a new id when another has its id", () => {
    const a = toLabSpecies([sensorToAction(1, 1)], labDecoding(2), { id: "a", name: "A", source: "" });
    const b = toLabSpecies([sensorToAction(2, 1)], labDecoding(2), { id: "b", name: "B", source: "" });
    const otherA = { ...b, id: "a", name: "other A" };
    const { species, added } = mergeLab([a], [a, b, otherA], () => "new");
    expect(added).toBe(2);
    expect(species.map((entry) => entry.id)).toEqual(["a", "b", "new"]);
  });

  it("keeps the lab of a .sim file through the migration", () => {
    const lab = saveLab([toLabSpecies([sensorToAction(1, 1)], labDecoding(2), { id: "a", name: "A", source: "" })]);
    const file = { version: 1, constants: {}, worldGenerationsData: { enabledSensors: [], enabledActions: [], plantGenes: [] }, worldControllerData: {}, worldObjects: [], lab };
    expect(migrateSavedSimulationData(JSON.parse(JSON.stringify(file))).lab).toEqual(lab);
  });

  test("a basic plant is N0 to Photosynthesis and Reproduction with stamina 0.2", () => {
    const plant = basicPlant({ id: "p", name: "Basic plant", source: "test" });
    const decoding = labDecoding(1);
    expect(plant.maxNeurons).toBe(1);
    expect(plant.genes.slice(0, 2).map((g) => describe2(g, decoding))).toEqual(["N0>Photosynthesis", "N0>Reproduction"]);
    const stamina = decodeGene(plant.genes[2], { sensorCount: decoding.sensors.length, actionCount: decoding.actions.length, maxNeurons: 1 });
    expect(decoding.actions[stamina.sinkId]).toBe("Stamina");
    // stamina = (weight + 4) / 8, with weight = bits / 8192 - 4
    expect((plant.genes[2] & 65535) / 8192 / 8).toBeCloseTo(0.2, 4);
  });

  describe("species files", () => {
    const a = toLabSpecies([sensorToAction(4, 2)], labDecoding(3), { id: "a", name: "Edited A", source: "Population, generation 7" });

    it("exports and imports lab species keeping their brains", () => {
      const text = JSON.stringify(saveSpeciesFile([a]));
      const { sim, lab, appVersion } = readImportFile(text);
      expect(sim).toBeNull();
      expect(lab).toEqual([a]);
      expect(appVersion).toBe(APP_VERSION);
      expect(appVersion).toMatch(/^\d+\.\d+\.\d+/);
    });

    it("reads an exported file written with other tables", () => {
      const file = saveSpeciesFile([a]);
      // the same genes, with the sensors listed in another order: the positions change, the brain does not
      const sensors = file.sensors.slice().reverse();
      const genes = translateGenome(a.genes, labDecoding(3), { sensors: sensors as never, actions: file.actions as never, maxNeurons: 3 }).genes;
      const old = { ...file, sensors, species: [{ ...file.species[0], genes, originalGenes: genes }] };
      const [loaded] = readImportFile(JSON.stringify(old)).lab;
      expect(loaded.genes.map((g) => describe2(g, labDecoding(3)))).toEqual(a.genes.map((g) => describe2(g, labDecoding(3))));
    });

    it("reads the lab saved in a .sim file besides its creatures", () => {
      const file = {
        version: 1, constants: {}, worldGenerationsData: { enabledSensors: [], enabledActions: [], plantGenes: [] },
        worldControllerData: {}, worldObjects: [], lab: saveLab([a]),
      };
      const { sim, lab } = readImportFile(JSON.stringify(file));
      expect(sim).not.toBeNull();
      expect(lab).toEqual([a]);
    });

    it("refuses a species file with no species", () => {
      expect(() => readImportFile(JSON.stringify(saveSpeciesFile([])))).toThrow("no species");
    });

    it("names the file after the only species or how many there are", () => {
      expect(speciesFileName([{ name: 'Fast: "herbivore"' }])).toBe("Fast_ _herbivore_.species.json");
      expect(speciesFileName([{ name: "A" }, { name: "B" }])).toBe("2 lab species.species.json");
    });
  });
});
