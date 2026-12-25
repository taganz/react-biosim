import { ActionName } from '../../creature/brain/CreatureActions';
import { SensorName } from '../../creature/brain/CreatureSensors';
import WorldController from '@/simulation/world/WorldController';
import WorldGenerationsData from '@/simulation/generations/WorldGenerationsData';
import { deserializeSelectionMethod, serializeSelectionMethod } from '@/simulation/generations/selection/SelectionMethod';
import {populationStrategyFormatter} from "@/simulation/generations/population/populationStrategyFormatter";
import SavedWorldGenerationData from "../data/SavedWorldGenerationData"
import {serializeMutationMode, deserializeMutationMode} from "@/simulation/creature/brain/MutationMode"

export function serializeWorldGenerationData(worldController: WorldController) 
            : SavedWorldGenerationData {
    const wg = worldController.generations;

    const sensors: SensorName[] = Object.entries(wg.sensors.data)
    .filter(([_, { enabled }]) => enabled)
    .map(([key]) => key as SensorName);

    const actions: ActionName[] = Object.entries(wg.actions.data)
    .filter(([_, { enabled }]) => enabled)
    .map(([key]) => key as ActionName);

    return {
    // initial values
    simulationType: wg.simulationType,
    maxAge: wg.maxAge,
    populationStrategy: populationStrategyFormatter.serialize(worldController.generations.populationStrategy),  
    selectionMethod: serializeSelectionMethod(worldController.generations.selectionMethod),
    initialPopulation: wg.initialPopulation,
    initialGenomeSize: wg.initialGenomeSize,
    maxGenomeSize: wg.maxGenomeSize,
    maxNumberNeurons: wg.maxNumberNeurons,
    mutationMode: serializeMutationMode(wg.mutationMode),
    mutationProbability: wg.mutationProbability,
    deletionRatio: wg.deletionRatio,
    geneInsertionDeletionProbability: wg.geneInsertionDeletionProbability,
    radiationHalfLife: wg.radiationHalfLife,
    weightDriftProbability: wg.weightDriftProbability,
    weightDriftStep: wg.weightDriftStep,
    speciesWeightThreshold: wg.speciesWeightThreshold,
    enabledSensors: sensors,
    enabledActions: actions,
    metabolismEnabled: wg.metabolismEnabled,
    phenotypeColorMode: wg.phenotypeColorMode,
    phenotypeMetric: wg.phenotypeMetric,
    plantGenes: [...wg.worldGenerationsData.plantGenes],
    // state values 
    lastCreatureIdCreated: wg.lastCreatureIdCreated,  
    lastCreatureCount: wg.lastCreatureCount,
    startCreatureCount: wg.startCount,
    lastSurvivorsCount: wg.lastSurvivorsCount,
    lastFitnessMaxValue: wg.lastFitnessMaxValue,
    lastSurvivalRate: wg.lastSurvivalRate,
    }
}


// reads the current format: older files go through migrateSavedSimulationData() first
export function deserializeWorldGenerationData(saved: SavedWorldGenerationData) : WorldGenerationsData {
  return {
    ...saved,
    populationStrategy: populationStrategyFormatter.deserialize(saved.populationStrategy),
    selectionMethod: deserializeSelectionMethod(saved.selectionMethod),
    mutationMode: deserializeMutationMode(saved.mutationMode),
    plantGenes: [...saved.plantGenes],
  };
}
