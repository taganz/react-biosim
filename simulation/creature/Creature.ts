import type { GeneLocks } from "./brain/geneLocks";
import WorldGenerations from "../generations/WorldGenerations";
import Genome from "./brain/Genome";
import { probabilityToBool } from "../helpers/helpers";
import { random } from "../helpers/random";
import { birthVariation, birthVariationFactor } from "./birthVariation";
import {GridPosition } from "../world/grid/Grid";
import type { DetectedCreature } from "../world/grid/GridDetect";
import CreatureMass from "./CreatureMass";
import CreatureAttack, { PreyDirection } from "./CreatureAttack";
import CreatureReproduction from "./CreaturerReproduction";
import CreatureBrain from "./brain/CreatureBrain";
import { speciesOfChild } from "./speciesId";
import { speciesGenome } from "./Species";
import {Direction} from '@/simulation/world/direction';
import CreaturePhenothype from "./CreaturePhenothype";
import CreatureGenus from "./CreatureGenus";
import { Genus, TrophicLevel, eatsAnything, hasPredators, trophicLevel } from "./genus";
import WorldControllerData from "../world/WorldControllerData";
import { PhenoTypeColorMode } from "./PhenoTypeColorMode";

export const maxHealth = 100;

// the reasons passed to die()
// replaced: a creature placed by the user on its cell (WorldGenerations.placeCreature)
export type DeathCause = "old" | "basalConsumption" | "attacked" | "health" | "replaced" | "unknown";

const distanceStraightMin = 35;   // <--- ajustar, passar a parametres de la simulacio?
const distanceStraightMax = 120;   // <--- ajustar, passar a parametres de la simulacio?  - treure?

  

export default class Creature {
  generations: WorldGenerations;
  worldControllerData : WorldControllerData;

  id : number;
  stepBirth : number;  
  //massAtBirth : number;
    
  // Position
  position: GridPosition;
  lastPosition: GridPosition;
  urgeToMove: [number, number];
  lastMovement: [number, number];

 
  // Activity
  distancePartial : number = 0;
  distanceCovered : number = 0;
  stepsStopped : number = 0;
  lastDirection : Direction = null;
  stepDirection : Direction = null;
  // Goal Distance selection: the steps to the goal along free cells (see goalDistance.ts) from the
  // birth cell, and the least of them reached so far. Both null when the selection method does
  // not use them, the map has no goal, or the birth cell cannot reach it
  goalDistanceAtBirth : number | null = null;
  goalDistanceMin : number | null = null;

  // body and brain
  _mass : CreatureMass;
  _attack : CreatureAttack;
  reproduction : CreatureReproduction;
  brain : CreatureBrain;
  _genus : Genus;
  // the trophic level of its genus, kept for the attack rules
  _trophicLevel : TrophicLevel;
  _age : number = 0;
  // its own Maximum age is the parameter times this, drawn at birth between 1 - BIRTH_VARIATION and 1 + BIRTH_VARIATION,
  // so that creatures born together do not all die in the same step
  maxAgeFactor : number;
  // stamina accumulated towards the next run of the brain: it runs when this reaches 1
  thinkCharge : number = 0;

  // Life history, shown in the Population tab
  parentId : number | null = null;   // null for creatures of the first generation
  parentBirthGen : number | null = null;  // ids can restart every generation, so the id alone is ambiguous
  birthGen : number;
  // number of the spawn zone of its lineage (see spawnZones.ts), inherited from the parent; null without one
  spawnZone : number | null = null;
  // a copy of a fixed species of the scenario (see fixedSpecies.ts): left out of the survival rate and never a parent
  fixedCopy : boolean = false;
  // false for the lineage of a species of the scenario marked not to mutate: its children are exact
  // copies of it, and inherit the mark
  mutates : boolean = true;
  // the sensors and actions a mutation never takes from its genome (see geneLocks.ts), from its
  // species of the scenario or the lab species it was placed from; inherited by its children
  locks : GeneLocks | null = null;
  childrenCount : number = 0;
  attackCount : number = 0;          // every attack action, including the ones without enough mass
  // bites that took mass from a prey, and prey left without mass by its bite (killed), split like
  // the mass eaten: plants and other animals
  plantBiteCount : number = 0;
  animalBiteCount : number = 0;
  plantKillCount : number = 0;
  animalKillCount : number = 0;
  // when a predator last took mass from it (generation and step), for the marks of the world
  // view (BittenPlantMarks); not saved
  lastBittenGen : number | null = null;
  lastBittenStep : number = 0;
  // its latest attack, when (null: never), on which cell and whether it bit something, for the marks
  // of the magnifier (creatureDetails). Not saved, and nothing in the simulation reads them
  lastAttackGen : number | null = null;
  lastAttackStep : number = 0;
  lastAttackCell : GridPosition = [0, 0];
  lastAttackBit : boolean = false;
  thinkCount : number = 0;           // steps in which the brain ran
  waterFromPhotosynthesis : number = 0;
  // the mass it gained from its prey, up to its maximum mass: from plants and from other animals
  waterFromPlants : number = 0;
  waterFromAnimals : number = 0;
  deathCause : DeathCause | null = null;
  deathStep : number | null = null;
  deathGen : number | null = null;
  /** speciesId of the creature that killed it */
  killedBySpecies : string | null = null;
  // the lineage (see speciesId.ts): its species and the species that species came from
  speciesId : string;
  speciesParentId : string | null;
  /** the reference genome of its species: the genes of the creature that started it. With a
   *  Species weight threshold above 0 its own genes may differ from them in some weights */
  speciesGenes : readonly number[];
  //_worldWater : WorldWater;

  /** prey killed, plants and animals */
  get killCount() : number {
    return this.plantKillCount + this.animalKillCount;
  }
  
  private _health: number = maxHealth;

  // firstGeneration creatures get mass from waterInCloud
  // firstGeneration creatures can receive a genome to spawn a specific genus
  constructor(generations: WorldGenerations, position: GridPosition, firstGeneration: boolean, genome?: Genome) {
    
    this.generations = generations;
    this.worldControllerData = generations.worldController.simData.worldControllerData;

    this.id = generations.lastCreatureIdCreated + 1;
    this.stepBirth = generations.worldController.currentStep;
    this.birthGen = generations.worldController.currentGen;
    
    // Position
    this.position = position;
    this.lastPosition = [position[0], position[1]];
    this.urgeToMove = [0, 0];
    this.lastMovement = [0, 0];
    this.goalDistanceAtBirth = generations.goalDistanceAt(position);
    this.goalDistanceMin = this.goalDistanceAtBirth;

    if (!genome) {
      //1/6/24 remove adding plants genes if metabolism enabled, plants can be added from simulationdatadefaults
      //const randomGenesToAdd = this.generations.initialGenomeSize - (this.generations.metabolismEnabled ? this.generations.worldGenerationsData.plantGenes.length : 0);
      //const newGenome = new Genome(
      //  [...new Array(randomGenesToAdd)].map(() => Genome.generateRandomGene()));
      //if (this.generations.metabolismEnabled) {
      //  newGenome.addGenes(this.generations.worldGenerationsData.plantGenes);
      //}
      const randomGenesToAdd = this.generations.initialGenomeSize;
      const newGenome = new Genome(
        [...new Array(randomGenesToAdd)].map(() => Genome.generateRandomGene()));
      this.brain = new CreatureBrain(this, newGenome);
    }
    else {
      // genome from parent
      this.brain = new CreatureBrain(this, genome);
    }
    this._genus = CreatureGenus.getGenus(this.brain);
    this._trophicLevel = trophicLevel(this._genus);
    // a random phase, so that creatures with the same stamina do not think in the same steps.
    // Drawn only with stamina below 1
    if (this.brain.stamina < 1) this.thinkCharge = random();
    this.maxAgeFactor = birthVariationFactor(birthVariation(this.worldControllerData));
    
    //this._worldWater = this.generations.worldController.worldWater;
    this._mass = new CreatureMass(this, firstGeneration);
    this._attack = new CreatureAttack(this);
    this.reproduction = new CreatureReproduction(this);
    // a species of its own; newCreature() and restoreCreature() set the lineage of a child
    const lineage = speciesOfChild(this.brain.genome.genes, undefined);
    this.speciesId = lineage.speciesId;
    this.speciesParentId = lineage.speciesParentId;
    this.speciesGenes = this.brain.genome.genes;
  }

  get genus(): Genus {
    return this._genus;
  }
  get trophicLevel(): TrophicLevel {
    return this._trophicLevel;
  }
  // whether it takes the animal place of its cell (see GridCell): animals do, plants and unknown
  // creatures take the plant place
  get inAnimalSlot(): boolean {
    const level = this._trophicLevel;
    return level === "animal_small" || level === "animal_large";
  }
  // whether its trophic level eats other creatures (see DIET in genus.ts)
  get eatsPrey(): boolean {
    return eatsAnything(this._trophicLevel);
  }
  // whether some trophic level eats its own
  get hasPredators(): boolean {
    return hasPredators(this._trophicLevel);
  }

  // the genome and the genus do not change after birth, the colour mode can, and the species
  // is set after the constructor: the colour is computed again only when the mode or the
  // species changes (the canvas asks for it on every redraw). It comes from the reference
  // genome of the species, so all its creatures have the same colour, also with weight drift
  private _color: string | null = null;
  private _colorMode: PhenoTypeColorMode | null = null;
  private _colorSpecies: string | null = null;
  private _colorSpeciesGenes: readonly number[] | null = null;

  getColor(): string {
    const mode = this.generations.phenotypeColorMode;
    // the only mode that changes during the life of the creature, and differs within a species
    if (mode === "fitness") return CreaturePhenothype.fitnessColor(this._trophicLevel, this.fitnessPosition);
    if (this._color === null || this._colorMode !== mode || this._colorSpecies !== this.speciesId
        || this._colorSpeciesGenes !== this.speciesGenes) {
      this._color = CreaturePhenothype.getColor(mode, this._genus, speciesGenome(this), this.speciesId);
      this._colorMode = mode;
      this._colorSpecies = this.speciesId;
      this._colorSpeciesGenes = this.speciesGenes;
    }
    return this._color;
  }

  /** where it is in the scale of the "fitness" phenotype mode, from 0 to 1 */
  get fitnessPosition(): number {
    return this.generations.worldController.generationRegistry.phenotypeScale.position(this, this.generations.phenotypeMetric);
  }

  // Maximum age ± BIRTH_VARIATION. In generational runs creatures are replaced when the
  // generation ends, so the limit only applies when it is shorter than the generation
  get maxAge(): number {
    const own = Math.max(1, Math.round(this.generations.maxAge * this.maxAgeFactor));
    return this.generations.isContinuous
      ? own
      : Math.min(own, this.generations.worldController.stepsPerGen + 1);
  }

  computeStep(): void {
    
    if (!this.isAlive) return;

    if (this._age > this.maxAge) {
      this.die("old");
      return;
    }
    this._age++;

    // the brain runs in a share of the steps equal to the stamina
    let thinks = true;
    const stamina = this.brain.stamina;
    if (stamina < 1) {
      this.thinkCharge += stamina;
      if (this.thinkCharge >= 1) this.thinkCharge -= 1;
      else thinks = false;
    }

    this._mass.basalMetabolism(thinks);
    if (!this.isAlive) {
      this.die("basalConsumption");
      return;
    }

    // read sensors and activate actions that will update urgeToMove and call other creature functions.
    // In the steps it does not think, the creature keeps the urge to move of its last thought
    // (inertia) and does no other action
    if (thinks) {
      // reused: nothing else keeps a reference to it
      this.urgeToMove[0] = 0;
      this.urgeToMove[1] = 0;
      this.brain.step();
      this.thinkCount++;
      // the searches or an attack can leave it without mass (die() keeps the cause of an attack)
      if (!this.isAlive) {
        this.die("basalConsumption");
        return;
      }
    }

    // Calculate probability of movement
    const moveX = Math.tanh(this.urgeToMove[0]);
    const moveY = Math.tanh(this.urgeToMove[1]);
    const probX = probabilityToBool(Math.abs(moveX)) ? 1 : 0;
    const probY = probabilityToBool(Math.abs(moveY)) ? 1 : 0;

    this.lastPosition[0] = this.position[0];
    this.lastPosition[1] = this.position[1];

    // Move
    if (probX !== 0 || probY !== 0) {
      if (!this.move((moveX < 0 ? -1 : 1) * probX, (moveY < 0 ? -1 : 1) * probY)) {
        // blocked, or not enough mass: MoveForward must not keep pushing into a wall
        this.lastMovement[0] = 0;
        this.lastMovement[1] = 0;
      }
    }

    this.computeDistanceIndex();
    this.updateGoalDistance();

    this.lastDirection = this.stepDirection;

    //this.log("mass: ".concat(this._mass.toFixed(1)));


} 


//TODO actionInputValue ha de ser per modificar la massa que passem al fill
  reproduce(actionInputValue: number) {
    // without enough mass it is not a try: nothing is consumed
    if (!this.reproduction.hasEnoughtMassToReproduce) return;
    this.reproduction.reproduce(actionInputValue);
  }

  //TODO actionInputValue es sempre 1?
  attack(actionInputValue: number, targetDirection: PreyDirection) {
    this.attackCount++;
    // bites and kills are counted by CreatureAttack.eat, which knows the genus of the prey
    this._attack.attack(actionInputValue, targetDirection);
    // its cost can leave it without mass: out of mass, like basal consumption
    if (!this.isAlive) this.die("basalConsumption");
  }

  // MoveToPrey: an urge to move towards the closest prey found at the start of the thought, as
  // strong as the output on each axis. Next to it (N, E, S or W) it can attack, so no urge; in a
  // diagonal neighbour cell it moves on one axis only, to a free cell, horizontally if it can
  moveToPrey(actionInputValue: number) {
    this.moveTowards(this.brain.sensedPrey, actionInputValue);
  }

  // FleeOrChase: from the closest prey or predator found at the start of the thought (the one the
  // Threat sensor sees). A positive output urges away from it on each axis that leads to it, as
  // strong as the output; a negative one urges towards it like MoveToPrey, as strong as -output
  fleeOrChase(actionInputValue: number) {
    const target = this.brain.sensedThreat;
    if (!target) return;
    if (actionInputValue < 0) {
      this.moveTowards(target, -actionInputValue);
      return;
    }
    const dx = Math.sign(target.position[0] - this.position[0]);
    const dy = Math.sign(target.position[1] - this.position[1]);
    this.addUrgeToMove(-dx * actionInputValue, -dy * actionInputValue);
  }

  // an urge towards target, as strong as strength on each axis that leads to it. Next to it (N, E,
  // S or W) it can attack, so no urge; in a diagonal neighbour cell it moves on one axis only, to
  // a free cell, horizontally if it can
  private moveTowards(target: DetectedCreature | null, strength: number) {
    if (!target) return;
    const [x, y] = this.position;
    const dx = Math.sign(target.position[0] - x);
    const dy = Math.sign(target.position[1] - y);
    // on its own cell (a plant under an animal) it can attack, so no urge
    if (target.distance === 0) return;
    if (target.distance === 1) {
      if (dx === 0 || dy === 0) return;
      const grid = this.generations.grid;
      const animal = this.inAnimalSlot;
      if (grid.hasRoom(x + dx, y, animal)) this.addUrgeToMove(dx * strength, 0);
      else if (grid.hasRoom(x, y + dy, animal)) this.addUrgeToMove(0, dy * strength);
      return;
    }
    this.addUrgeToMove(dx * strength, dy * strength);
  }

  findPreyDirection(): PreyDirection {
    return this._attack.findPreyDirection();
  }

  /**
   * The fitness of Goal Distance selection: how many steps closer to the goal than its birth cell
   * it has been, at the closest. 0 when the distance is not tracked
   */
  get goalProgress(): number {
    return this.goalDistanceAtBirth === null || this.goalDistanceMin === null
      ? 0 : this.goalDistanceAtBirth - this.goalDistanceMin;
  }

  private updateGoalDistance() {
    // null when not tracked: a creature that can move reaches only cells connected to its own
    if (this.goalDistanceMin === null || this.lastPosition[0] === this.position[0] && this.lastPosition[1] === this.position[1]) return;
    const distance = this.generations.grid.goalDistanceAt(this.position[0], this.position[1]);
    if (distance !== null && distance < this.goalDistanceMin) this.goalDistanceMin = distance;
  }

  private computeDistanceIndex(){
      // Increment distance covered
      if (this.lastPosition[0] == this.position[0] && this.lastPosition[1] == this.position[1]) 
      {
        // has not moved: no points lost, a creature stuck at a wall keeps what it scored
        this.stepsStopped+= 1;
      }
      else {
        // has moved
        this.stepsStopped = 0;
        // If keeping same direction for some time, increase distance moved
        // the run counter stops at distanceStraightMax: a longer run keeps scoring
        if (this.stepDirection != null && this.lastDirection == this.stepDirection) {
          if (this.distancePartial < distanceStraightMax) this.distancePartial += 1;
          if (this.distancePartial > distanceStraightMin ) {
            this.distanceCovered += 1;
          }
        }
        else {
          // has changed direction 
          this.distancePartial = 0;
        }
    }
  }

  // returns true if the creature moved
  private move(x: number, y: number): boolean {

    // without enough mass it is not a try: nothing is consumed
    if (!this.hasEnoughMassToMove()) {
      return false;
    }
    // paid also when the target cell turns out to be blocked
    this._mass.consumeForMove(this.massAtBirth * this.worldControllerData.MOVE_COST_PER_MASS);
    
    const finalX = this.position[0] + x;
    const finalY = this.position[1] + y;

    // Check if something is blocking the path: an obstacle or a creature of its kind (an
    // animal walks over plants)
    const grid = this.generations.grid;
    const animal = this.inAnimalSlot;
    if (
      grid.isTileInsideWorld(finalX, finalY) &&
      grid.hasRoom(finalX, finalY, animal) &&
      (x === 0 ||
        y === 0 ||
        grid.hasRoom(this.position[0] + x, this.position[1], animal) ||
        grid.hasRoom(this.position[0], this.position[1] + y, animal))
    ) {
      grid.moveCreature(this, finalX, finalY);

      this.position[0] = finalX;
      this.position[1] = finalY;
      this.lastMovement[0] = x;
      this.lastMovement[1] = y;

      if (x==0 && y==0) this.stepDirection = null;
      else if (x==0 && y==1) this.stepDirection = "N";
      else if (x==1 && y==1) this.stepDirection = "NE";
      else if (x==1 && y==0) this.stepDirection = "E";
      else if (x==1 && y==-1) this.stepDirection = "SE";
      else if (x==0 && y==-1) this.stepDirection = "S";
      else if (x==-1 && y==-1) this.stepDirection = "SW";
      else if (x==-1 && y==0) this.stepDirection = "W";
      else if (x==-1 && y==1) this.stepDirection = "NW";
      else console.log("attack_plant error", x, y);
      return true;
    }
    return false;
  }

  // called by Actions
  addUrgeToMove(x: number, y: number) {
    this.urgeToMove[0] = this.urgeToMove[0] + x;
    this.urgeToMove[1] = this.urgeToMove[1] + y;
  }

  // more than the threshold plus the cost, so that moving never leaves it without mass
  hasEnoughMassToMove() : boolean {
    if (!this._mass._metabolismEnabled) {
      return true;
    }
    return this._mass.mass > this.massAtBirth *
      (this.worldControllerData.MOVE_MULTIPLE_MASS_AT_BIRTH + this.worldControllerData.MOVE_COST_PER_MASS);
  }

  get mass(): number {
    return this._mass.mass;
  }

  get massAtBirth(): number {
    return this._mass._massAtBirth;
  }

  set massAtBirth(mass: number) {
    this._mass.setMassAtBirth(mass);
  }
  
  /** colour code of the reference genome of its species (not unique: see speciesId) */
  get genomeColorCode(): string {
    return speciesGenome(this).getHexColor();
  }
  
//TODO wanted water depends on actionInputValue
 photosynthesis(actionInputValue: number) : void {
    const cell = this.generations.grid.cell(this.position[0], this.position[1]);
    const waterWanted = this.worldControllerData.PHOTOSYNTHESIS_WATER_UPTAKE_PER_STEP * actionInputValue; 
    const waterGotFromCell = this._mass.addFromGrid(cell, waterWanted);
    this.waterFromPhotosynthesis += waterGotFromCell;

 }

 /** another creature was placed on its cell by the user */
 replacedByUser() {
  this.die("replaced");
 }

 // a creature left below its minimum mass outside its own checks (its move, a birth with too
 // little mass, a file) dies out of mass when it is taken out of the world, unless it is dead
 starveIfOutOfMass() {
  if (this.deathCause === null && !this._mass.isAlive) this.die("basalConsumption");
 }

 killedByAttack(killerSpeciesId: string) {
  this.killedBySpecies = killerSpeciesId;
  this.die("attacked");
 }

  get isAlive() {
    return this._health > 0 && this._mass.isAlive;
  }

  set health(value: number) {
    const result = Math.max(0, Math.min(maxHealth, value));

    if (result <= 0 && result !== this._health) {
      this.die("health");
    }

    this._health = result;
  }

  get health() {
    return this._health;
  }


  //TODO review
  private die (cause: DeathCause = "unknown") {
    // keep the first cause if die() is reached twice
    if (this.deathCause === null) {
      this.deathCause = cause;
      this.deathStep = this.generations.worldController.currentStep;
      this.deathGen = this.generations.worldController.currentGen;
    }
    this._mass.die();
    //console.log(this.id, cause, this._age, this.generations.worldController.currentStep);
    this._health = -1;
    // --> aixo hauria de fer-ho generations...?
    //this.generations.grid.cell(this.position[0], this.position[1]).creature = null;
      
  }
}
