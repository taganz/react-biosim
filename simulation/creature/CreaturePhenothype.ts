//import {PHENOTYPE_COLOR_MODE} from "../simulationConstants"
import CreatureBrain from "./brain/CreatureBrain";
import {Genus} from "./CreatureGenus";
import { PhenoTypeColorMode } from "./PhenoTypeColorMode";
import { NeuronType } from "./brain/Neuron";
import { ActionName } from "./brain/CreatureActions";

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

// the actions that move a creature
const MOVEMENT_ACTIONS: ActionName[] = [
    "MoveNorth", "MoveSouth", "MoveEast", "MoveWest", "RandomMove", "MoveForward", "MoveToPrey",
    "FleeOrChase",
];

export default class CreaturePhenothype {
    
    constructor() {
    }


    static getColor(colorMode: PhenoTypeColorMode, genus: Genus, brain: CreatureBrain, speciesId = ""): string {
        switch(colorMode) {
            case "genome":
                return brain.genome.getColor();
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
                return CreaturePhenothype.trophicLevelColorAssign(genus, brain.genome.getColorNumber());
                break;
           case "greenPlants":
                return CreaturePhenothype.greenPlantsColorAssign(genus, brain.genome.getHash());
           case "mobility":
                return CreaturePhenothype.mobilityColorAssign(genus, CreaturePhenothype.canMove(brain), speciesId);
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
        } else if (genus == "attack_plant") {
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
    static mobilityColorAssign(genus: Genus, canMove: boolean, speciesId: string): string {
        if (genus == "unknown") return MOBILITY_UNKNOWN_COLOR;
        const category: MobilityCategory = genus == "plant" ? "plant" : canMove ? "mobileAnimal" : "staticAnimal";
        const { hueMin, hueMax } = MOBILITY_SHADES[category];
        const hash = CreaturePhenothype.speciesHash(speciesId);
        const hue = hueMin + (hash & 0xFFFF) % (hueMax - hueMin + 1);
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

    // whether a final connection of the brain leads to a movement action
    static canMove(brain: CreatureBrain): boolean {
        const enabledActions = brain.actions.enabledActions;
        return brain.brain.connections.some((connection) =>
            connection.sinkType === NeuronType.ACTION
            && MOVEMENT_ACTIONS.includes(enabledActions[connection.sinkId]));
    }

}
