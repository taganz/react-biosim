import  {SensorName}  from "@/simulation/creature/brain/CreatureSensors";
import  {ActionName} from "@/simulation/creature/brain/CreatureActions";
import SelectionMethod from "@/simulation/generations/selection/SelectionMethod";
import PopulationStrategy from "@/simulation/generations/population/PopulationStrategy";
import { MutationMode } from "@/simulation/creature/brain/MutationMode";
import {PhenoTypeColorMode} from "@/simulation/creature/PhenoTypeColorMode";
import type { PhenotypeMetric } from "@/simulation/creature/phenotypeMetrics";
import { SimulationType } from "./SimulationType";

export default interface WorldGenerationsData {
    // initial values
    simulationType: SimulationType;
    /** continuous runs only: a creature older than this, in steps, dies */
    maxAge: number;
    /** builds generation 1; in generational runs also the next generations */
    populationStrategy: PopulationStrategy;
    /** generational runs only */
    selectionMethod: SelectionMethod;
    initialPopulation: number;
    initialGenomeSize: number;
    maxGenomeSize: number;
    maxNumberNeurons: number;
    mutationMode: MutationMode;
    mutationProbability: number;
    deletionRatio: number;
    geneInsertionDeletionProbability: number;
    /** steps for the radiation a pulse adds to fall to half; older files have none (see RADIATION_HALF_LIFE_DEFAULT) */
    radiationHalfLife?: number;
    /** chance that a child has the weight of one gene moved a small step; older files have none (0) */
    weightDriftProbability?: number;
    /** the largest step of a weight drift, in weight units (-4..4); older files have none (0.25) */
    weightDriftStep?: number;
    /** a child that differs from the reference genome of its parent's species only in weights, each
     *  by less than this, keeps the species; 0 (older files) makes any change a new species */
    speciesWeightThreshold?: number;
    enabledSensors: SensorName[];
    enabledActions: ActionName[];
    metabolismEnabled: boolean;
    phenotypeColorMode: PhenoTypeColorMode;    //TODO aixo hauria d'estar en controller
    /** what the "fitness" phenotype mode shows; older files have none (PHENOTYPE_METRIC_DEFAULT) */
    phenotypeMetric?: PhenotypeMetric;
    plantGenes : number[],                     // plant genes to add to initial random genes

    // state values 
    lastCreatureIdCreated: number;
    lastCreatureCount: number;
    /** the creatures, without fixed copies, the current generation started with; older files do not have it */
    startCreatureCount?: number;
    lastSurvivorsCount: number;
    lastFitnessMaxValue: number;
    lastSurvivalRate: number;
}