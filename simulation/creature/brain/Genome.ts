import { random } from "@/simulation/helpers/random";
import { numberToHexColor } from "../../helpers/helpers";
import {
  getRandomHexChar,
  numberToBitString,
  numberToRGBColor,
  paddingLeft,
  probabilityToBool,
} from "../../helpers/helpers";
import { MutationMode } from "./MutationMode";
import { ConnectionType } from "./Connection";
import { NeuronType } from "./Neuron";
import WorldGenerations from "@/simulation/generations/WorldGenerations";
import { decodeGene } from "./buildNetwork";
import { shiftGeneWeight } from "./geneWeight";
import type { LockRules } from "./geneLocks";

const logMutations = false;
const logBeforeAndAfter = false;
const geneBitSize = 32;

const binaryPad = [...new Array(geneBitSize)].map(() => "0").join("");
const hexadecimalPad = [...new Array(geneBitSize / 4)].map(() => "0").join("");

export const maxGenNumber = Math.pow(2, geneBitSize) - 1;

const decimalPad = maxGenNumber
  .toString()
  .split("")
  .map(() => "0")
  .join("");

export type Gene = number;

export const geneToString = (generations: WorldGenerations, gene: Gene) : string => {
  const connection : ConnectionType = Genome.geneToConnection(gene, generations);
  let str : string = "[";
  if (connection.sourceType === NeuronType.SENSOR) {
    str += generations.sensors.enabledSensors[connection.sourceId].toString();
  } else {
    str += "neuron "+connection.sourceId.toString();
  }
  str += "] ---> " + connection.weight.toFixed(2) + " ---> [";
  if (connection.sinkType === NeuronType.ACTION) {
    str += generations.actions.enabledActions[connection.sinkId].toString();
  } else {
    str += "neuron  "+connection.sinkId.toString();
  }
  str +="]";
  return str;
}

export const geneArrayToString = (generations: WorldGenerations, geneArray: Gene[]) : string => {
  let str = "";
  geneArray.map(gene => {str += geneToString(generations, gene)+"\n"});
  return str;
}


// With a trait action enabled (Stamina, BirthMass, DetectRadius, OscillatorPeriod), the genome always keeps exactly one gene
// of that trait: cloning never deletes it, mutates only its weight, and never makes another one
export type TraitGeneRules = {
  isTraitGene: (gene: Gene) => boolean;
  // the same gene with its weight moved a small random step
  mutateTraitGene: (gene: Gene) => Gene;
};

// Weight drift: with this probability a child has the weight of one of its genes moved a random
// step of at most step (uniform), without changing the connection
export type WeightDrift = {
  probability: number;
  step: number;
};

export default class Genome {
  genes: Gene[];

  constructor(genes: Gene[]) {
    this.genes = genes;
  }

  clone(
    allowMutation: boolean = false,
    mutationMode: MutationMode = MutationMode.wholeGene,
    genomeMaxLength: number = 0,
    mutationProbability: number = 0,
    geneInsertionDeletionProbability: number = 0,
    deletionRate: number = 0,
    traitRules?: TraitGeneRules,
    weightDrift?: WeightDrift,
    lockRules?: LockRules
  ): Genome {
    const newGenes = this.genes.slice();

    if (allowMutation) {
      if (probabilityToBool(mutationProbability)) {
        // Select a random gene to mutate
        const geneIndex = this.getRandomGeneIndex();
        const originalGene = this.genes[geneIndex];

        if (traitRules?.isTraitGene(originalGene)) {
          // whatever the mode, a trait gene only changes its weight a little
          newGenes[geneIndex] = traitRules.mutateTraitGene(originalGene);
        } else if (mutationMode === MutationMode.singleBit) {
          // Select a mask for a random bit in the 32 bits of the gene
          const randomBitMask = 1 << Math.round(random() * geneBitSize);
          // Swap bit in the gene
          let newGene = originalGene;
          newGene ^= randomBitMask;
          newGenes[geneIndex] = newGene;

          if (logMutations) {
            console.log("Mutation");
            if (logBeforeAndAfter) {
              console.log(
                "New:",
                paddingLeft(numberToBitString(originalGene), binaryPad)
              );
              console.log(
                "Old:",
                paddingLeft(numberToBitString(newGene), binaryPad)
              );
            }
          }
        } else if (mutationMode === MutationMode.singleHexDigit) {
          // Get an array of hex digits of the whole gene
          const hexArray = paddingLeft(
            (originalGene >>> 0).toString(16),
            hexadecimalPad
          ).split("");

          // Select a random digit and change it with a random character
          const randomBitIndex: number = Math.round(
            random() * (hexArray.length - 1)
          );
          hexArray[randomBitIndex] = getRandomHexChar();

          // Set new gene
          const newGene = parseInt(hexArray.join(""), 16);
          newGenes[geneIndex] = newGene;

          if (logMutations) {
            console.log("Mutation");
            if (logBeforeAndAfter) {
              console.log(
                "New:",
                paddingLeft(numberToBitString(originalGene), binaryPad)
              );
              console.log(
                "Old:",
                paddingLeft(numberToBitString(newGene), binaryPad)
              );
            }
          }
        } else if (mutationMode === MutationMode.wholeGene) {
          // Set new gene
          const newGene = Genome.generateRandomGene();
          newGenes[geneIndex] = newGene;

          if (logMutations) {
            console.log("Mutation");
            if (logBeforeAndAfter) {
              console.log(
                "New:",
                paddingLeft(numberToBitString(originalGene), binaryPad)
              );
              console.log(
                "Old:",
                paddingLeft(numberToBitString(newGene), binaryPad)
              );
            }
          }
        }

        // another gene does not become a trait gene: the mutation is dropped
        if (traitRules && !traitRules.isTraitGene(originalGene)
            && traitRules.isTraitGene(newGenes[geneIndex])) {
          newGenes[geneIndex] = originalGene;
        }

        // a mutation that takes the last gene of a locked sensor or action is dropped
        if (lockRules && newGenes[geneIndex] !== originalGene && lockRules.losesLock(this.genes, newGenes)) {
          newGenes[geneIndex] = originalGene;
        }
      }

      // Weight drift: the weight of one gene, not a trait gene, moves a random step. Without it no
      // random number is drawn, so seeded runs repeat as before
      if (weightDrift && weightDrift.probability > 0 && random() < weightDrift.probability) {
        const candidates: number[] = [];
        for (let i = 0; i < newGenes.length; i++) {
          if (!traitRules?.isTraitGene(newGenes[i])) candidates.push(i);
        }
        if (candidates.length > 0) {
          const geneIndex = candidates[Math.floor(random() * candidates.length)];
          newGenes[geneIndex] = shiftGeneWeight(newGenes[geneIndex], (random() * 2 - 1) * weightDrift.step);
        }
      }

      if (random() < geneInsertionDeletionProbability) {
        if (random() < deletionRate) {
          // Deletion: never the trait genes, and at least one other gene stays
          const isTrait = (gene: Gene) => traitRules?.isTraitGene(gene) ?? false;
          const deletable = traitRules ? newGenes.filter((gene) => !isTrait(gene)).length : newGenes.length;
          if (lockRules) {
            // nor the last gene of a locked sensor or action
            const removable = lockRules.removable(newGenes);
            const candidates = newGenes.map((_, index) => index).filter((index) => removable[index] && !isTrait(newGenes[index]));
            if (deletable > 1 && candidates.length > 0) {
              newGenes.splice(candidates[Math.floor(random() * candidates.length)], 1);
            }
          } else if (deletable > 1) {
            let randomIndex = Math.floor(random() * newGenes.length);
            while (isTrait(newGenes[randomIndex])) randomIndex = (randomIndex + 1) % newGenes.length;
            newGenes.splice(randomIndex, 1);
          }
        } else if (newGenes.length < genomeMaxLength) {
          // Insertion: drawn again until it is not a trait gene
          let newGene = Genome.generateRandomGene();
          while (traitRules?.isTraitGene(newGene)) newGene = Genome.generateRandomGene();
          newGenes.push(newGene);
        }
      }
    }

    return new Genome(newGenes);
  }

  addGenes(newGene: Gene[]): void {
    this.genes = this.genes.concat(newGene);

  }
  static generateRandomGene(): Gene {
    let result = 0;
    for (let i = 1; i <= geneBitSize; i++) {
      if (random() < 0.5) {
        // Random flip
        result ^= 1 << i;
      }
    }
    return result;

    // return Math.round(random() * maxGenNumber);
  }

  static addGenesToLength(genes: Gene[], length: number) : Gene[] {
    if (length <= genes.length) return genes;
    return genes.concat([...new Array(length - genes.length)].map(() => Genome.generateRandomGene()));
    
  }

  getRandomGeneIndex() {
    return Math.floor(random() * this.genes.length);
  }

  toBitString(): string {
    return this.genes
      .map((value) => paddingLeft((value >>> 0).toString(2), binaryPad))
      .join(" ");
  }

  toDecimalString(usePad: boolean = true): string {
    if (!usePad) {
      return this.genes.map((value) => value.toString()).join("");
    }

    return this.genes
      .map((value) => paddingLeft(value.toString(), decimalPad))
      .join(" ");
  }

  toHexadecimalString(): string {
    return this.genes
      .map((value) => paddingLeft((value >>> 0).toString(16), hexadecimalPad))
      .join(" ");
  }

  toString(generations: WorldGenerations): string {
    let str = "";
    this.genes.map(gene => {str+=geneToString(generations, gene)+"\n"});
    return str;
  }
  /*
  genesIndexToConnection(index: number): ConnectionType {
    // sourceType, sourceId, sinkType, sinkId, weigth
    // 1 1110001 0 0110101 0001111111100011
    return Genome.geneToConnection(this.genes[index]);
  }
  */

  static geneToConnection(gene : Gene, generations: WorldGenerations) : ConnectionType {
    return decodeGene(gene, {
      sensorCount: generations.sensors.neuronsCount,
      actionCount: generations.actions.neuronsCount,
      maxNeurons: generations.maxNumberNeurons,
    });
  }
  static connectionToGene(data: ConnectionType): Gene {
    
    // Assuming each field's range is correct
    const encoded =
      (data.sourceType & 1) << 31 |
      (data.sourceId & 127) << 24 |
      (data.sinkType & 1) << 23 |
      (data.sinkId & 127) << 16 |
      ((data.weight +4)*8192 & 65535);
  
    return encoded;
  }

  getColorNumber() {
    // We need to generate a number between 0 and 1777216 to create
    // a color from it
    let sum = 0;
    const multiplier = 16777215 / (this.genes.length * maxGenNumber);
    for (let geneIdx = 0; geneIdx < this.genes.length; geneIdx++) {
      sum += this.genes[geneIdx] * multiplier;
    }
    return sum;
  }

  // Unsigned 32 bit hash of the genes (FNV-1a, with a final mix). Unlike
  // getColorNumber(), genomes that differ in one gene get unrelated values
  getHash(): number {
    let hash = 0x811c9dc5;
    for (let geneIdx = 0; geneIdx < this.genes.length; geneIdx++) {
      hash = Math.imul(hash ^ this.genes[geneIdx], 0x01000193);
    }
    hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
    hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
    return (hash ^ (hash >>> 16)) >>> 0;
  }

  getColor(): string {
    return numberToRGBColor(this.getColorNumber());
  }

  getHexColor(): string {
    return numberToHexColor(this.getColorNumber());
  }

  compare(genome: Genome): boolean {
    if (this.genes.length != genome.genes.length) {
      return false;
    }

    for (let geneIdx = 0; geneIdx < this.genes.length; geneIdx++) {
      if (this.genes[geneIdx] != genome.genes[geneIdx]) {
        return false;
      }
    }

    return true;
  }

}
