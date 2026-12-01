import Creature from "../Creature";
import CreatureSensors from "./CreatureSensors";
import CreatureActions from "./CreatureActions";
import Genome from "./Genome";
import { Network } from "./Network";
import Connection from "./Connection";
import { NeuronType } from "./Neuron";
import { ClassifiedCreature, DetectedCreature } from "@/simulation/world/grid/GridDetect";
import { buildNetworkFromGenes, initialNeuronOutput } from "./buildNetwork";

export { initialNeuronOutput };

// the stamina settings of files saved without them
export const STAMINA_MISSING_VALUES = { STAMINA_DEFAULT: 1, STAMINA_MIN: 0.05, STAMINA_MUTATION_STEP: 0.05 };
// the BirthMass settings of files saved without them
export const BIRTH_MASS_MISSING_VALUES = { MASS_AT_BIRTH_GENE_RANGE: 4, MASS_AT_BIRTH_MUTATION_STEP: 0.1 };

type BirthMassSettings = { MASS_AT_BIRTH_GENE_RANGE?: number, MASS_AT_BIRTH_MUTATION_STEP?: number };

export default class CreatureBrain {
    creature : Creature;
    sensors: CreatureSensors;   // shortcut to generations.sensors
    actions: CreatureActions;   // shortcut to generations.actions
    brain!: Network;
    genome: Genome;
    _networkInputCount: number;
    _networkOutputCount: number;
    _maxNumberNeurons: number;
    // whether a final connection reads a prey sensor: without one the prey search is skipped
    usesPreySensors: boolean = false;
    // whether the brain needs the closest prey: it reads a prey sensor or is connected to MoveToPrey
    usesPreySearch: boolean = false;
    // the closest prey found at the start of the last thought (null: none, or no search)
    sensedPrey: DetectedCreature | null = null;
    // whether the brain needs the closest prey or predator: it reads Threat or is connected to FleeOrChase
    usesThreatSearch: boolean = false;
    // the closest prey or predator found at the start of the last thought (null: none, or no search)
    sensedThreat: ClassifiedCreature | null = null;
    // whether a final connection reads the Random sensor: without one it draws no number
    usesRandomSensor: boolean = false;
    // the enabled ids of the sensors that the final connections read: only these are computed
    sensorIds: number[] = [];
    // share of the steps in which the brain runs, from STAMINA_MIN to 1. Always 1 without the
    // Stamina action; otherwise the weight of the first Stamina gene, or STAMINA_DEFAULT
    stamina: number = 1;
    // the genes that drive the Stamina action: their positions in the genome, the first one gives the stamina
    staminaGeneIndexes: number[] = [];
    // what the massAtBirth of its genus is multiplied by. Always 1 without the BirthMass action;
    // otherwise given by the weight of the first BirthMass gene, or 1 without one
    birthMassFactor: number = 1;
    // the genes that drive the BirthMass action: their positions in the genome, the first one counts
    birthMassGeneIndexes: number[] = [];
    // mass spent in each step the brain runs: the costs of the sensors it reads and the actions it is connected to
    thinkCost: number = 0;

    constructor(creature: Creature, genome: Genome) {

        this.creature = creature;
    
        // Sensors and actions
        this.sensors = this.creature.generations.sensors;
        this.actions = this.creature.generations.actions;

        this.genome = genome;

        // console.log(this.genome.toDecimalString());
        // console.log(this.genome.toBitString())

        // Total number of available sensors and actions in this simulation
        this._networkInputCount = this.sensors.neuronsCount;
        this._networkOutputCount = this.actions.neuronsCount;
        this._maxNumberNeurons = this.creature.generations.maxNumberNeurons;
        
        this.createBrainFromGenome();

    }

    step() : void  {

        // each network keeps its own sensor values: the UI shows those of the selected creature
        const inputs = this.brain.inputs;
        // one search for the prey sensors and MoveToPrey, before any action changes the grid
        // and one for Threat and FleeOrChase
        if (this.usesPreySearch) this.sensedPrey = CreatureSensors.searchPrey(this.creature);
        if (this.usesThreatSearch) this.sensedThreat = CreatureSensors.searchThreat(this.creature);
        this.sensors.writeOutputs(this.creature, this.sensorIds, inputs,
            this.usesPreySearch ? this.sensedPrey : undefined,
            this.usesThreatSearch ? this.sensedThreat : undefined);
        const outputs = this.brain.feedForward(inputs);
        this.actions.executeActions(this.creature, outputs);

    }
    
    private createBrainFromGenome() {
        // trait genes (Stamina, BirthMass) are not connections: the first one of each gives its value
        const traitIds = this.actions.traitIds();
        const built = buildNetworkFromGenes(this.genome.genes, {
            sensorCount: this._networkInputCount,
            actionCount: this._networkOutputCount,
            maxNeurons: this._maxNumberNeurons,
        }, traitIds);
        this.brain = built.network;
        this.staminaGeneIndexes = built.traits.Stamina.geneIndexes;
        this.birthMassGeneIndexes = built.traits.BirthMass.geneIndexes;
        const finalConnections = built.network.connections;
        this.usesPreySensors = this.sensors.readsPreySensors(finalConnections);
        const moveToPreyId = this.actions.data.MoveToPrey.enabled ? this.actions.actionNameToId("MoveToPrey") : -1;
        this.usesPreySearch = this.usesPreySensors || finalConnections.some((connection) =>
            connection.sinkType === NeuronType.ACTION && connection.sinkId === moveToPreyId);
        const fleeOrChaseId = this.actions.data.FleeOrChase.enabled ? this.actions.actionNameToId("FleeOrChase") : -1;
        this.usesThreatSearch = this.sensors.readsThreatSensor(finalConnections) || finalConnections.some((connection) =>
            connection.sinkType === NeuronType.ACTION && connection.sinkId === fleeOrChaseId);
        this.usesRandomSensor = this.sensors.readsRandomSensor(finalConnections);
        this.sensorIds = this.sensors.readSensorIds(finalConnections);
        this.thinkCost = this.computeThinkCost(finalConnections);
        const data = this.creature.generations.worldController.simData.worldControllerData;
        if (traitIds.Stamina >= 0) {
            this.stamina = CreatureBrain.staminaFromWeight(built.traits.Stamina.weight, data);
        }
        if (traitIds.BirthMass >= 0) {
            this.birthMassFactor = CreatureBrain.birthMassFactorFromWeight(built.traits.BirthMass.weight, data);
        }
    }

    // each sensor read and each action connected counts once, however many connections it has
    private computeThinkCost(connections: Connection[]): number {
        const data = this.creature.generations.worldController.simData.worldControllerData;
        const sensorCosts = data.SENSOR_COSTS;
        const actionCosts = data.ACTION_COSTS;
        let cost = 0;
        for (const id of this.sensorIds) {
            cost += sensorCosts?.[this.sensors.enabledSensors[id]] ?? 0;
        }
        const actionIds = new Set<number>();
        for (const connection of connections) {
            if (connection.sinkType === NeuronType.ACTION) actionIds.add(connection.sinkId);
        }
        for (const id of actionIds) {
            cost += actionCosts?.[this.actions.enabledActions[id]] ?? 0;
        }
        return cost;
    }

    // weight -4..4 to stamina 0..1, kept between STAMINA_MIN and 1; no weight: STAMINA_DEFAULT
    static staminaFromWeight(weight: number | null,
            data: { STAMINA_DEFAULT?: number, STAMINA_MIN?: number }): number {
        const value = weight === null ? data.STAMINA_DEFAULT ?? STAMINA_MISSING_VALUES.STAMINA_DEFAULT : (weight + 4) / 8;
        const min = Math.min(1, Math.max(0.001, data.STAMINA_MIN ?? STAMINA_MISSING_VALUES.STAMINA_MIN));
        return Math.min(1, Math.max(min, value));
    }

    // MASS_AT_BIRTH_GENE_RANGE, at least 1 (1: the gene changes nothing)
    static birthMassRange(data: BirthMassSettings): number {
        const range = data.MASS_AT_BIRTH_GENE_RANGE ?? BIRTH_MASS_MISSING_VALUES.MASS_AT_BIRTH_GENE_RANGE;
        return Number.isFinite(range) ? Math.max(1, range) : BIRTH_MASS_MISSING_VALUES.MASS_AT_BIRTH_GENE_RANGE;
    }

    // weight -4..4 to a factor from 1 / MASS_AT_BIRTH_GENE_RANGE to MASS_AT_BIRTH_GENE_RANGE, on a log
    // scale: weight 0 is 1, the massAtBirth of the genus. No weight (no gene): 1
    static birthMassFactorFromWeight(weight: number | null, data: BirthMassSettings): number {
        if (weight === null) return 1;
        return Math.pow(CreatureBrain.birthMassRange(data), weight / 4);
    }

    // the largest change of weight in a mutation of the BirthMass gene: the one that multiplies
    // or divides the factor by 1 + MASS_AT_BIRTH_MUTATION_STEP
    static birthMassWeightStep(data: BirthMassSettings): number {
        const range = CreatureBrain.birthMassRange(data);
        const step = Math.max(0, data.MASS_AT_BIRTH_MUTATION_STEP ?? BIRTH_MASS_MISSING_VALUES.MASS_AT_BIRTH_MUTATION_STEP);
        if (range <= 1 || !Number.isFinite(step)) return 0;
        return 4 * Math.log(1 + step) / Math.log(range);
    }

}