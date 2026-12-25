//import {PHENOTYPE_COLOR_MODE} from "../simulationConstants"
import Genome from "./brain/Genome";
import { Genus, TrophicLevel, isAnimal, isLarge, isMobile, trophicLevel } from "./genus";
import { PhenoTypeColorMode } from "./PhenoTypeColorMode";

// hues reserved for plants in the "greenPlants" mode. The rest of creatures avoid
// a wider range, so that no yellow-green or blue-green can pass for a plant
const PLANT_HUE_MIN = 95;
const PLANT_HUE_MAX = 140;
const GREEN_HUE_MIN = 70;
const GREEN_HUE_MAX = 170;

// colours of the "mobility" mode. Each species gets a shade of its colour: a hue in the
// range, a saturation and a lightness, all taken from its species id
export type MobilityCategory = "plant" | "staticAnimal" | "mobileAnimal";
export const MOBILITY_SHADES: Record<MobilityCategory, { hueMin: number; hueMax: number }> = {
    plant: { hueMin: 100, hueMax: 145 },        // green
    staticAnimal: { hueMin: 18, hueMax: 42 },   // orange: an animal with no movement action
    mobileAnimal: { hueMin: 200, hueMax: 240 }, // blue: an animal connected to a movement action
};
export const MOBILITY_SATURATION = { min: 55, max: 90 };
export const MOBILITY_LIGHTNESS = { min: 30, max: 62 };
export const MOBILITY_UNKNOWN_COLOR = "#808080";

// colours of the "genus" mode, one hue range for each genus. A range may pass 360 (red),
// and the hue wraps around. Small animals keep the colours of the "mobility" mode
export const GENUS_SHADES: Record<Exclude<Genus, "unknown">, { hueMin: number; hueMax: number }> = {
    plant: { hueMin: 100, hueMax: 145 },               // green
    animal_small_still: { hueMin: 22, hueMax: 42 },    // orange
    animal_small_mobile: { hueMin: 200, hueMax: 240 }, // blue
    animal_large_still: { hueMin: 270, hueMax: 300 },  // purple
    animal_large_mobile: { hueMin: 348, hueMax: 368 }, // red
};

// colours of the "fitness" mode: the hue of each trophic level, as in the "trophicLevel" mode, and a shade
// that goes from pale (the lowest value) to dark and saturated (the highest)
export const FITNESS_HUES: Record<Exclude<TrophicLevel, "unknown">, number> = {
    plant: 122,         // green
    animal_small: 220,  // blue
    animal_large: 0,    // red
};
const FITNESS_SATURATION = { low: 85, high: 95 };
const FITNESS_LIGHTNESS = { low: 82, high: 25 };
// the shades are computed once: the canvas asks for one per creature on every redraw
const FITNESS_STEPS = 20;
const FITNESS_COLORS = Object.fromEntries(Object.entries(FITNESS_HUES).map(([level, hue]) =>
    [level, Array.from({ length: FITNESS_STEPS + 1 }, (_, i) => {
        const share = i / FITNESS_STEPS;
        const saturation = FITNESS_SATURATION.low + share * (FITNESS_SATURATION.high - FITNESS_SATURATION.low);
        const lightness = FITNESS_LIGHTNESS.low + share * (FITNESS_LIGHTNESS.high - FITNESS_LIGHTNESS.low);
        return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
    })])) as Record<Exclude<TrophicLevel, "unknown">, string[]>;

export default class CreaturePhenothype {
    
    constructor() {
    }


    // genome: the reference genome of the creature's species (see speciesGenome)
    static getColor(colorMode: PhenoTypeColorMode, genus: Genus, genome: Genome, speciesId = ""): string {
        return CreaturePhenothype.genomeColor(colorMode, genus, genome, speciesId);
    }

    // the colour of a creature with this genome, genus and species, without the creature
    // (the species lists of the Scenario tab)
    static genomeColor(colorMode: PhenoTypeColorMode, genus: Genus, genome: Genome, speciesId = ""): string {
        switch(colorMode) {
            case "genome":
                return genome.getColor();
            /*
            case "trophicLevel":
                if (genus == "plant") return "#008000";
                if (genus == "attack") return "#0000FF";
                if (genus == "attack_plant") return "#CCCC00";
                if (genus == "unknown") return "#444444";
                throw new Error("error genus");
                break;
            */
           case "trophicLevel":
                return CreaturePhenothype.trophicLevelColorAssign(genus, genome.getColorNumber());
                break;
           case "greenPlants":
                return CreaturePhenothype.greenPlantsColorAssign(genus, genome.getHash());
           case "mobility":
                return CreaturePhenothype.mobilityColorAssign(genus, speciesId);
           case "genus":
                return CreaturePhenothype.genusColorAssign(genus, speciesId);
           case "fitness":
                // without a creature there is no value to show: the middle shade of its trophic level
                return CreaturePhenothype.fitnessColor(trophicLevel(genus), 0.5);
            default:
                throw new Error("error PHENOTYPE_COLOR_MODE")
        }
    return "#808080";
    }

    // assign a shade of a different color
    static trophicLevelColorAssign(genus: Genus, genomeNumber: number): string {
        let color: string;
        const maxColorNumber = 16777215;
        const colorMain = 255-Math.abs(Math.floor((genomeNumber / maxColorNumber) * 255));
    
        if (genus == "plant") {
            color = `rgb(0, ${colorMain}, 0)`; // green
        } else if (isLarge(genus)) {
            color = `rgb(${colorMain}, 0, 0)`;  // red
        } else if (isAnimal(genus)) {
            color = `rgb(0, 0, ${colorMain})`;  // blue
        } else {
            color = 'black'; 
        }
        return color;
    }

    // plants get a shade of green, the rest any colour outside the greens
    static greenPlantsColorAssign(genus: Genus, genomeHash: number): string {
        const hueBits = genomeHash & 0xFFFF;
        const saturationBits = (genomeHash >>> 16) & 0xFF;
        const lightnessBits = genomeHash >>> 24;

        if (genus == "plant") {
            const hue = PLANT_HUE_MIN + (hueBits % (PLANT_HUE_MAX - PLANT_HUE_MIN + 1));
            const saturation = 55 + (saturationBits % 46);
            const lightness = 22 + (lightnessBits % 39);
            return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
        }

        // the free hues wrap around 360, from the end of the greens to the start
        const freeHues = 360 - (GREEN_HUE_MAX - GREEN_HUE_MIN + 1);
        const hue = (GREEN_HUE_MAX + 1 + (hueBits % freeHues)) % 360;
        const saturation = 65 + (saturationBits % 36);
        const lightness = 40 + (lightnessBits % 26);
        return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
    }


    // plants green; animals orange when they cannot move and blue when they can,
    // each species with its own shade of that colour
    static mobilityColorAssign(genus: Genus, speciesId: string): string {
        if (genus == "unknown") return MOBILITY_UNKNOWN_COLOR;
        const category: MobilityCategory = genus == "plant" ? "plant" : isMobile(genus) ? "mobileAnimal" : "staticAnimal";
        return CreaturePhenothype.speciesShade(MOBILITY_SHADES[category], speciesId);
    }

    // each genus its own colour (see GENUS_SHADES), each species its own shade of it
    static genusColorAssign(genus: Genus, speciesId: string): string {
        if (genus == "unknown") return MOBILITY_UNKNOWN_COLOR;
        return CreaturePhenothype.speciesShade(GENUS_SHADES[genus], speciesId);
    }

    // position: where the creature is in the scale of the metric, 0-1 (see PhenotypeScale)
    static fitnessColor(level: TrophicLevel, position: number): string {
        if (level === "unknown") return MOBILITY_UNKNOWN_COLOR;
        const share = Math.min(1, Math.max(0, position));
        return FITNESS_COLORS[level][Math.round(share * FITNESS_STEPS)];
    }

    // a shade in the hue range, with a saturation and a lightness, all from the species id
    static speciesShade({ hueMin, hueMax }: { hueMin: number; hueMax: number }, speciesId: string): string {
        const hash = CreaturePhenothype.speciesHash(speciesId);
        const hue = (hueMin + (hash & 0xFFFF) % (hueMax - hueMin + 1)) % 360;
        const saturation = MOBILITY_SATURATION.min + ((hash >>> 16) & 0xFF) % (MOBILITY_SATURATION.max - MOBILITY_SATURATION.min + 1);
        const lightness = MOBILITY_LIGHTNESS.min + (hash >>> 24) % (MOBILITY_LIGHTNESS.max - MOBILITY_LIGHTNESS.min + 1);
        return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
    }

    // 32 bit hash of a species id (FNV-1a), so ids that differ in any digit spread apart
    static speciesHash(speciesId: string): number {
        let hash = 0x811C9DC5;
        for (let i = 0; i < speciesId.length; i++) {
            hash ^= speciesId.charCodeAt(i);
            hash = Math.imul(hash, 0x01000193);
        }
        // mix the high bits down, as FNV leaves the top byte poorly spread for short strings
        hash ^= hash >>> 15;
        hash = Math.imul(hash, 0x2C1B3C6D);
        hash ^= hash >>> 12;
        return hash >>> 0;
    }

}
