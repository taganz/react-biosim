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

// colours of the "mobility" mode
export const MOBILITY_COLORS = {
    plant: "#2e9e3a",       // green
    staticAnimal: "#f08c1a", // orange: an animal with no movement action
    mobileAnimal: "#2f6fdc", // blue: an animal connected to a movement action
    unknown: "#808080",
};

// the actions that move a creature
const MOVEMENT_ACTIONS: ActionName[] = [
    "MoveNorth", "MoveSouth", "MoveEast", "MoveWest", "RandomMove", "MoveForward", "MoveToPrey",
    "FleeOrChase",
];

export default class CreaturePhenothype {
    
    constructor() {
    }


    static getColor(colorMode: PhenoTypeColorMode, genus: Genus, brain: CreatureBrain): string {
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
                return CreaturePhenothype.mobilityColorAssign(genus, CreaturePhenothype.canMove(brain));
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


    // plants green; animals orange when they cannot move and blue when they can
    static mobilityColorAssign(genus: Genus, canMove: boolean): string {
        if (genus == "plant") return MOBILITY_COLORS.plant;
        if (genus == "attack_plant") return canMove ? MOBILITY_COLORS.mobileAnimal : MOBILITY_COLORS.staticAnimal;
        return MOBILITY_COLORS.unknown;
    }

    // whether a final connection of the brain leads to a movement action
    static canMove(brain: CreatureBrain): boolean {
        const enabledActions = brain.actions.enabledActions;
        return brain.brain.connections.some((connection) =>
            connection.sinkType === NeuronType.ACTION
            && MOVEMENT_ACTIONS.includes(enabledActions[connection.sinkId]));
    }

}
