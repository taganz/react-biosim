import { SimulationData } from "@/simulation/SimulationData";
import CreatureBrain from "@/simulation/creature/brain/CreatureBrain";
import { birthVariation } from "@/simulation/creature/birthVariation";
import { RAIN_SINE_PERIOD_DEFAULT } from "@/simulation/water/RainType";

/** what is wrong with the water settings, with the numbers its text needs */
export type WaterIssueCode = "notEnoughWater" | "mayNotStart" | "firstRainAboveLeft" | "firstRainAboveCapacity" | "noRainAreas"
    | "sinePeriodNotPositive" | "sinePeriodTooShort";
export interface WaterIssue {
    code: WaterIssueCode;
    vars: Record<string, string | number>;
}

/** the text of each issue, in English; the interface has it in its other languages (components/i18n/waterText.ts) */
export const WATER_ISSUE_TEXT: Record<WaterIssueCode, string> = {
    notEnoughWater: "The first generation needs at least {need} water ({population} creatures × the smallest mass at birth), "
        + "but the world has {total} ({size}² cells × Total water per cell). "
        + "Raise Total water (per cell), or lower the initial population or the masses at birth.",
    mayNotStart: "The first generation can need up to {need} water ({population} creatures × the largest mass at birth), "
        + "but the world has {total}. If most creatures are of the heavier genera, the run will not start.",
    firstRainAboveLeft: "Initial water per cell is more than what the first generation leaves: the cells will start with at most {left} each.",
    firstRainAboveCapacity: "Initial water per cell is above Cell water capacity: the cells will start with at most {capacity}.",
    noRainAreas: "Rain type is rainTypeZones, but the map has no rain area with a weight above 0: the cells start without water and it will never rain. "
        + "Add a Rectangle Rain or Ellipse Rain object to the map.",
    sinePeriodNotPositive: "Rain type is rainTypeSine, but the rain period is not above 0: it rains the same every step.",
    sinePeriodTooShort: "Rain type is rainTypeSine, but its period is only {steps} steps "
        + "(the rain period × Steps per generation): the wave is too short to follow. Choose a longer period.",
};

export const waterIssueText = (issue: WaterIssue, template = WATER_ISSUE_TEXT[issue.code]) =>
    template.replace(/\{(\w+)\}/g, (match, name: string) => (name in issue.vars ? String(issue.vars[name]) : match));

export interface WaterSettingsCheck {
    /** the run cannot start with these settings */
    errors: string[];
    /** the run starts, but the water does not behave as the settings say */
    warnings: string[];
    /** the same, with their code and numbers, for the interface to write them in its language */
    errorIssues: WaterIssue[];
    warningIssues: WaterIssue[];
}

const format = (value: number) => Number.isInteger(value) ? String(value) : value.toFixed(2);

/**
 * Checks the water settings against the world size and the first generation, which takes its mass
 * from the total water before the first rain. Which genera the first generation has depends on the
 * population strategy, so the check uses the smallest mass at birth for errors and the largest for warnings.
 */
export function checkWaterSettings(sim: SimulationData): WaterSettingsCheck {
    const errorIssues: WaterIssue[] = [];
    const warningIssues: WaterIssue[] = [];
    const { size, MASS_AT_BIRTH_PLANT, MASS_AT_BIRTH_ATTACK_PLANT } = sim.worldControllerData;
    const { waterTotalPerCell, waterFirstRainPerCell, waterCellCapacity } = sim.waterData;
    const population = sim.worldGenerationsData.initialPopulation;
    const cells = size * size;
    const total = cells * waterTotalPerCell;
    const masses = [MASS_AT_BIRTH_PLANT, MASS_AT_BIRTH_ATTACK_PLANT];
    const minimumNeed = population * Math.min(...masses);
    // with the BirthMass action, a random genome can be born with up to MASS_AT_BIRTH_GENE_RANGE times as much
    const birthMassRange = sim.worldGenerationsData.enabledActions.includes("BirthMass")
        ? CreatureBrain.birthMassRange(sim.worldControllerData) : 1;
    // and each creature is born with up to 1 + BIRTH_VARIATION times its birth mass
    const maximumNeed = population * Math.max(...masses) * birthMassRange * (1 + birthVariation(sim.worldControllerData));

    if (minimumNeed > total) {
        errorIssues.push({ code: "notEnoughWater", vars: { need: format(minimumNeed), population, total: format(total), size } });
    } else if (maximumNeed > total) {
        warningIssues.push({ code: "mayNotStart", vars: { need: format(maximumNeed), population, total: format(total) } });
    }
    if (errorIssues.length === 0) {
        const leftForCells = Math.max(0, total - minimumNeed);
        if (waterFirstRainPerCell * cells > leftForCells) {
            warningIssues.push({ code: "firstRainAboveLeft", vars: { left: format(leftForCells / cells) } });
        }
    }
    // with rainTypeZones the cells get more or less than that, by the weight of their rain areas
    if (sim.waterData.rainType !== "rainTypeZones" && waterFirstRainPerCell > waterCellCapacity) {
        warningIssues.push({ code: "firstRainAboveCapacity", vars: { capacity: format(waterCellCapacity) } });
    }
    if (sim.waterData.rainType === "rainTypeZones"
        && !sim.worldObjects.some((obj) => obj.areaType === 1 && ((obj as { rain?: number }).rain ?? 0) > 0)) {
        warningIssues.push({ code: "noRainAreas", vars: {} });
    }
    if (sim.waterData.rainType === "rainTypeSine") {
        const period = sim.waterData.rainSinePeriod ?? RAIN_SINE_PERIOD_DEFAULT;
        const periodSteps = period * sim.worldControllerData.stepsPerGen;
        if (!(period > 0)) {
            warningIssues.push({ code: "sinePeriodNotPositive", vars: {} });
        } else if (periodSteps < 4) {
            warningIssues.push({ code: "sinePeriodTooShort", vars: { steps: format(periodSteps) } });
        }
    }
    return {
        errors: errorIssues.map((issue) => waterIssueText(issue)),
        warnings: warningIssues.map((issue) => waterIssueText(issue)),
        errorIssues,
        warningIssues,
    };
}
