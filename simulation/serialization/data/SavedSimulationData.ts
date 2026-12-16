import SavedWorldControllerData from "./SavedWorldControllerData";
import SavedWorldGenerationData from "./SavedWorldGenerationData";
import SavedWorldObject from "./SavedWorldObject";
import SavedGenerationRegistry from "./SavedGenerationRegistry";
import SavedSpecies from "./SavedSpecies";
import SavedStartGenome from "./SavedStartGenome";
import { WaterData } from "@/simulation/water/WaterData";
import type { SavedLab } from "@/simulation/lab/labSpecies";
import type { SavedViewOptions } from "../viewOptions";

/** The current file format. Older files are brought to it by migrateSavedSimulationData() */
export type SavedSimulationData = {
    /** SAVE_FORMAT_VERSION when it was saved */
    version: number;
    /** The version of the app that saved it (package.json). Files saved before 0.1.0 do not have it */
    appVersion?: string;
    constants: any;
    worldGenerationsData: SavedWorldGenerationData;
    worldControllerData: SavedWorldControllerData;
    worldObjects: SavedWorldObject[];
    waterData: WaterData;
    species?: SavedSpecies[];
    stats?: SavedGenerationRegistry;
    /** Saved at the start of a generation: its genomes. Loading starts that generation with them */
    startGenomes?: SavedStartGenome[];
    /** Water of each cell, row by row (y, then x), saved with the creatures. Older files do not have it */
    cellWater?: number[];
    cellRadiation?: number[];
    /** The species of the Lab tab, when Export → Save ticks "Include the lab species". Loading adds them to the lab */
    lab?: SavedLab;
    /** What the world canvas draws (Show objects, Show water…), saved with a setup. Loading sets them again */
    viewOptions?: SavedViewOptions;
}
