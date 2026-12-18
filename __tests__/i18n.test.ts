import fs from "fs";
import path from "path";
import { browserLang, fill, isLang } from "@/components/i18n/lang";
import { demoScenarioDescription, parseDemoScenarioIndex } from "@/components/simulation/tabs/files/demoScenarios";
import { waterErrorText } from "@/components/i18n/waterText";
import { checkWaterSettings, waterIssueText } from "@/simulation/water/checkWaterSettings";
import { TEST_SIMULATION_DATA } from "./support/testSimulationData";
import { SimulationData } from "@/simulation/SimulationData";

describe("languages of the interface", () => {
  test("the browser's language picks Catalan or Spanish, and English otherwise", () => {
    expect(browserLang(["ca-ES", "es-ES"])).toBe("ca");
    expect(browserLang(["fr-FR", "es"])).toBe("es");
    expect(browserLang(["de-DE"])).toBe("en");
    expect(browserLang([])).toBe("en");
    expect(isLang("ca")).toBe(true);
    expect(isLang("fr")).toBe(false);
  });

  test("fill replaces the {places} it has values for", () => {
    expect(fill("Gene {n} of {count}", { n: 3, count: 10 })).toBe("Gene 3 of 10");
    expect(fill("{missing} stays", {})).toBe("{missing} stays");
    expect(fill("no places")).toBe("no places");
  });

  test("every demo scenario has its name in Spanish and Catalan", () => {
    const file = path.join(__dirname, "..", "public", "demo-scenarios", "scenarios.json");
    const scenarios = parseDemoScenarioIndex(JSON.parse(fs.readFileSync(file, "utf8")));
    for (const scenario of scenarios) {
      expect(scenario.translations?.es?.trim()).toBeTruthy();
      expect(scenario.translations?.ca?.trim()).toBeTruthy();
      expect(demoScenarioDescription(scenario, "en")).toBe(scenario.description);
      expect(demoScenarioDescription(scenario, "ca")).toBe(scenario.translations?.ca);
    }
    expect(() => parseDemoScenarioIndex([{ file: "a.sim", description: "A", translations: { es: 3 } }])).toThrow();
  });

  test("a water problem is written in each language with the same numbers", () => {
    const data: SimulationData = structuredClone(TEST_SIMULATION_DATA);
    data.waterData = { ...data.waterData, waterTotalPerCell: 0.0001 };
    const check = checkWaterSettings(data);
    expect(check.errorIssues).toHaveLength(check.errors.length);
    const issue = check.errorIssues[0];
    expect(waterIssueText(issue)).toBe(check.errors[0]);
    const words = waterErrorText(issue);
    expect(words.en).toBe(check.errors[0]);
    for (const text of [words.es, words.ca]) {
      expect(text).not.toBe(words.en);
      expect(text).not.toMatch(/\{\w+\}/);
    }
  });
});
