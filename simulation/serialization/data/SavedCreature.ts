import { GridPosition } from "@/simulation/world/grid/Grid";

export default interface SavedCreature {
  position: GridPosition;
  lastPosition: GridPosition;
  lastMovement: [number, number];
  mass: number,
  massAtBirth : number,
  /** steps lived; older files do not have it */
  age?: number
  /** its own Maximum age over the parameter (see Creature.maxAgeFactor); older files do not have it */
  maxAgeFactor?: number
  /** with stamina below 1: the charge towards the next thought and the urge to move of the
   *  last one (inertia). Older files do not have them */
  thinkCharge?: number
  urgeToMove?: [number, number]
  /** a copy of a fixed species (Creature.fixedCopy); missing for any other creature */
  fixedCopy?: true
  /** false for a creature that does not mutate (Creature.mutates); missing for any other creature */
  mutates?: false
  /** the sensors and actions its lineage keeps (Creature.locks); missing without any */
  locks?: { sensors: string[]; actions: string[] }
  /** its own genes, when they are not the genes of its species (weight drift below the Species
   *  weight threshold); missing for any other creature */
  genes?: number[]
}
