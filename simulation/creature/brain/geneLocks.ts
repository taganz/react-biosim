import { Gene } from "./Genome";
import { NeuronType } from "./Neuron";
import { decodeGene } from "./buildNetwork";
import { RENAMED_SENSORS } from "./CreatureSensors";

/*
Locked sensors and actions (marked in the Lab editor): a mutation never takes from a genome the last
gene that reads a locked sensor or drives a locked action. They are kept by name, so they survive any
decoding; a name the decoding does not enable is ignored. A creature has the locks of its species of
generation 1 (or of the lab species it was placed from) and passes them to its descendants
(Creature.locks). The genome is protected, not the brain built from it: a locked sensor whose gene
leads to a neuron with no way to an action is still pruned when the brain is built.
*/

export type GeneLocks = { sensors: string[]; actions: string[] };

const nameList = (value: unknown, rename: (name: string) => string = (name) => name): string[] => {
  if (!Array.isArray(value)) return [];
  const names: string[] = [];
  for (const item of value) {
    if (typeof item !== "string" || item === "") continue;
    const name = rename(item);
    if (!names.includes(name)) names.push(name);
  }
  return names;
};

/** the locks of a saved value, or null when it has none; renamed sensors get their new name */
export function readLocks(value: unknown): GeneLocks | null {
  if (!value || typeof value !== "object") return null;
  const { sensors, actions } = value as { sensors?: unknown; actions?: unknown };
  const locks = { sensors: nameList(sensors, (name) => RENAMED_SENSORS[name] ?? name), actions: nameList(actions) };
  return locks.sensors.length > 0 || locks.actions.length > 0 ? locks : null;
}

/** whether two locks (null for none) lock the same names, in any order */
export function sameLocks(a: GeneLocks | null | undefined, b: GeneLocks | null | undefined): boolean {
  const x = readLocks(a), y = readLocks(b);
  if (!x || !y) return !x && !y;
  const same = (p: string[], q: string[]) => p.length === q.length && p.every((name) => q.includes(name));
  return same(x.sensors, y.sensors) && same(x.actions, y.actions);
}

/** what Genome.clone() needs to keep the locks */
export type LockRules = {
  /** true when after has lost every gene of a locked sensor or action that before had */
  losesLock: (before: readonly Gene[], after: readonly Gene[]) => boolean;
  /** for each gene, whether deleting it keeps every locked sensor and action the genome has */
  removable: (genes: readonly Gene[]) => boolean[];
};

/**
 * The rules of some locks with a decoding (the enabled sensors and actions, in order), or undefined
 * when none of the locked names is enabled. Trait genes (isTraitGene) do not count as a use of their
 * source sensor or action: they are protected on their own.
 */
export function lockRulesFor(
  locks: GeneLocks | null | undefined,
  decoding: { sensors: readonly string[]; actions: readonly string[]; maxNeurons: number },
  isTraitGene?: (gene: Gene) => boolean
): LockRules | undefined {
  if (!locks) return undefined;
  const sensorIds = locks.sensors.map((name) => decoding.sensors.indexOf(name)).filter((id) => id >= 0);
  const actionIds = locks.actions.map((name) => decoding.actions.indexOf(name)).filter((id) => id >= 0);
  if (sensorIds.length === 0 && actionIds.length === 0) return undefined;
  const counts = {
    sensorCount: Math.max(1, decoding.sensors.length),
    actionCount: Math.max(1, decoding.actions.length),
    maxNeurons: Math.max(1, decoding.maxNeurons),
  };
  // the locked items (sensor ids, then action ids offset by the sensor count) a gene uses
  const lockedOf = (gene: Gene): number[] => {
    if (isTraitGene?.(gene)) return [];
    const connection = decodeGene(gene, counts);
    const result: number[] = [];
    if (connection.sourceType === NeuronType.SENSOR && sensorIds.includes(connection.sourceId)) result.push(connection.sourceId);
    if (connection.sinkType === NeuronType.ACTION && actionIds.includes(connection.sinkId)) result.push(counts.sensorCount + connection.sinkId);
    return result;
  };
  const uses = (genes: readonly Gene[]) => {
    const count = new Map<number, number>();
    const perGene = genes.map(lockedOf);
    for (const items of perGene) for (const item of items) count.set(item, (count.get(item) ?? 0) + 1);
    return { count, perGene };
  };
  return {
    losesLock: (before, after) => {
      const had = uses(before).count;
      const has = uses(after).count;
      for (const item of had.keys()) if (!has.has(item)) return true;
      return false;
    },
    removable: (genes) => {
      const { count, perGene } = uses(genes);
      return perGene.map((items) => items.every((item) => (count.get(item) ?? 0) > 1));
    },
  };
}
