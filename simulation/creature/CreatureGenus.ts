import { random } from "@/simulation/helpers/random";
import type CreatureBrain from "./brain/CreatureBrain";
import { NeuronType } from "./brain/Neuron";
import Genome from "./brain/Genome";
import { Gene } from "./brain/Genome";
import type WorldGenerations from "../generations/WorldGenerations";
import { ConnectionType } from "./brain/Connection";
import { getRandomItem } from "../helpers/helpers";
import { Genus, GenusKind, KnownTrophicLevel, genusOfBrain, kindOfLevel, largeBirthFactor } from "./genus";

export type { Genus, GenusKind, TrophicLevel, KnownTrophicLevel } from "./genus";

// the largest weight a gene can hold (16 bits from -4)
const MAX_WEIGHT = 4 - 1 / 8192;

// builds the genomes of the strategies that create creatures of a given trophic level, and
// works out the genus of a brain
export default class CreatureGenus {

    // a gene from a sensor compatible with the kind to an action compatible with it
    static randomGeneForGenus(generations: WorldGenerations, kind: GenusKind): Gene {
        const source = getRandomItem(generations.sensors.enabledSensorsForGenus(kind));
        const sink = getRandomItem(generations.actions.enabledActionsForGenus(kind));
        return CreatureGenus.gene(generations, source, sink);
    }

    // a gene from a sensor compatible with the kind to the action that defines it
    static mainGeneForGenus(generations: WorldGenerations, kind: GenusKind): Gene {
        const source = getRandomItem(generations.sensors.enabledSensorsForGenus(kind));
        const sink = getRandomItem(generations.actions.actionsByMainGenus(kind));
        return CreatureGenus.gene(generations, source, sink);
    }

    private static gene(generations: WorldGenerations, source: string | undefined, sink: string | undefined): Gene {
        const connection: ConnectionType = {
            sourceType: NeuronType.SENSOR,
            sourceId: generations.enabledSensors.indexOf(source as never),
            sinkType: NeuronType.ACTION,
            sinkId: generations.enabledActions.indexOf(sink as never),
            weight: -4 + 8 * random(),
        };
        return Genome.connectionToGene(connection);
    }

    static getGenus(brain: CreatureBrain): Genus {
        return genusOfBrain(brain.brain.connections, brain.actions.enabledActions,
            (id) => brain.actions.getGenusMain(id), brain.birthMassFactor,
            brain.creature.generations.worldController.simData.worldControllerData);
    }

    /**
     * A genome of the given length for a creature of this trophic level: one gene to the action
     * that defines its kind and random genes compatible with it. A large animal also gets a BirthMass
     * gene with a weight that makes it large; without the BirthMass action, or with a range that
     * cannot reach ANIMAL_LARGE_BIRTH_FACTOR, it is built as a small animal (see largeAnimalWeight).
     */
    static geneArrayForGenus(generations: WorldGenerations, level: KnownTrophicLevel, length: number): Gene[] {
        const kind = kindOfLevel(level);
        const geneArray: Gene[] = [CreatureGenus.mainGeneForGenus(generations, kind)];
        for (let i = 1; i < length; i++) {
            geneArray.push(CreatureGenus.randomGeneForGenus(generations, kind));
        }
        if (level === "animal_large") {
            const birthMassId = generations.actions.traitIds().BirthMass;
            const minWeight = CreatureGenus.largeAnimalWeight(generations.worldController.simData.worldControllerData);
            if (birthMassId >= 0 && minWeight !== null) {
                geneArray.push(Genome.connectionToGene({
                    sourceType: NeuronType.SENSOR, sourceId: 0,
                    sinkType: NeuronType.ACTION, sinkId: birthMassId,
                    weight: minWeight + (MAX_WEIGHT - minWeight) * random(),
                }));
            }
        }
        return geneArray;
    }

    /**
     * The lowest BirthMass weight that makes an animal large, or null if no weight can: the factor
     * of weight w is MASS_AT_BIRTH_GENE_RANGE ^ (w / 4), at most the range
     */
    static largeAnimalWeight(data: { MASS_AT_BIRTH_GENE_RANGE?: number, ANIMAL_LARGE_BIRTH_FACTOR?: number }): number | null {
        const threshold = largeBirthFactor(data);
        if (threshold <= 1) return 0;
        const range = data.MASS_AT_BIRTH_GENE_RANGE ?? 4;
        if (!(range > 1)) return null;
        const weight = 4 * Math.log(threshold) / Math.log(range);
        // a little above, so that the weight saved in 16 bits stays above the threshold
        return weight < MAX_WEIGHT ? Math.min(MAX_WEIGHT, weight + 1 / 8192) : null;
    }
}
