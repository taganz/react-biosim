import fs from "fs";
import path from "path";
import { GALLERY, galleryEntry } from "@/simulation/gallery/catalog";
import { describeSimulation } from "@/simulation/gallery/describeSimulation";
import { runHeadless } from "@/simulation/headless/runHeadless";
import type { SavedSimulationData } from "@/simulation/serialization/data/SavedSimulationData";

const folder = (slug: string) => path.join(__dirname, "..", "public", "galeria", slug);
const read = (slug: string, file: string): SavedSimulationData =>
  JSON.parse(fs.readFileSync(path.join(folder(slug), file), "utf8"));

describe("gallery", () => {
  test("the slugs are unique and work in an address", () => {
    const slugs = GALLERY.map((entry) => entry.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(galleryEntry(slugs[0])).toBe(GALLERY[0]);
    expect(galleryEntry("no-such-simulation")).toBeUndefined();
  });

  test.each(GALLERY.map((entry) => [entry.slug, entry] as const))("%s has its files and texts", (slug, entry) => {
    expect(fs.existsSync(path.join(folder(slug), entry.thumbnail))).toBe(true);
    expect(entry.stages.length).toBeGreaterThan(0);
    for (const stage of entry.stages) expect(fs.existsSync(path.join(folder(slug), stage.file))).toBe(true);
    // the stages are of one run, in order
    const generations = entry.stages.map((stage) => stage.generation);
    expect([...generations].sort((a, b) => a - b)).toEqual(generations);
    for (const text of [entry.title, entry.summary, entry.goal, ...entry.development]) expect(text.trim()).not.toBe("");
  });

  // a change to the engine can leave a saved stage unable to load or run: then it has to be made again
  test.each(GALLERY.flatMap((entry) => entry.stages.map((stage, i) => [entry.slug, stage.file, i] as const)))(
    "%s: %s loads at its generation and runs a generation",
    async (slug, file, index) => {
      const stage = galleryEntry(slug)!.stages[index];
      const saved = read(slug, file);
      expect(saved.worldControllerData.currentGen ?? 1).toBe(stage.generation);
      const result = await runHeadless({ base: saved, resume: index > 0, generations: 1, seed: 1, maxRestarts: 0 });
      expect(result.status).toBe("completed");
    },
    60_000,
  );

  test("the initial conditions are read from the first stage", () => {
    const conditions = describeSimulation(read("hacia-la-derecha", "setup.sim"));
    expect(conditions).toMatchObject({
      size: 100,
      stepsPerGen: 300,
      kind: "por generaciones",
      initialPopulation: 500,
      population: "Genes al azar, en las zonas de nacimiento",
      mutation: "5 %",
      metabolism: false,
      map: ["2 zonas de reproducción", "1 zona de nacimiento", "1 obstáculo"],
      species: [],
    });
    expect(conditions.selection).toContain("zona de reproducción");
    expect(conditions.actions).toContain("MoveEast");
  });
});
