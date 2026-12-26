import {Direction4} from '@/simulation/world/direction';
import {Grid} from "@/simulation/world/grid/Grid";
import Creature from "@/simulation/creature/Creature";
import WorldControllerData from '../world/WorldControllerData';
import { randomInt } from '@/simulation/helpers/random';
import { eats } from './genus';

const neighbours4X = [0, 1, -1, 0];
const neighbours4Y = [1, 0, 0, -1];
const neighbours4Direction : Direction4[] = ["S", "E", "W", "N"];
// indices of the neighbours that can be eaten, found by findPreyDirection.
// Shared, but filled and read within one call: canEat does not search for prey
const preyNeighbours = new Int8Array(8);

/** where a prey is: a neighbour (N, E, S or W), its own cell ("here", a plant under an animal), or null for none */
export type PreyDirection = Direction4 | "here";

export default class CreatureAttack {
    private creature: Creature;
    private grid: Grid;
    private worldControllerData: WorldControllerData;


    constructor(creature: Creature) {
        this.creature = creature;
        this.grid = this.creature.generations.grid;
        this.worldControllerData = this.creature.generations.worldController.simData.worldControllerData;
    }

    // a creature eats only the trophic levels of its diet (DIET in genus.ts), never one heavier
    // than mass / ATTACK_MIN_PREY_MASS_FACTOR
    canEat(prey: Creature | null) : boolean {
        if (prey == null || prey === this.creature || !prey.isAlive) return false;
        if (!eats(this.creature._trophicLevel, prey._trophicLevel)) return false;
        return prey.mass * this.worldControllerData.ATTACK_MIN_PREY_MASS_FACTOR <= this.creature.mass;
    }

    // a creature of the cell that it can eat, or null. A diet never has both plants and animals,
    // so at most one of the two creatures of a cell is a prey
    private preyAt(x: number, y: number) : Creature | null {
        if (!this.grid.isTileInsideWorld(x, y)) return null;
        const cell = this.grid.cell(x, y);
        if (this.canEat(cell.animal)) return cell.animal;
        if (this.canEat(cell.plant)) return cell.plant;
        return null;
    }

    // "here" if it can eat the other creature of its own cell (a herbivore on a plant), otherwise a
    // random neighbour (N, E, S or W) that can be eaten, every one with the same probability;
    // null if there is none
    findPreyDirection() : PreyDirection {
        if (!this.creature.eatsPrey) return null;
        const [x, y] = this.creature.position;
        if (this.preyAt(x, y)) return "here";
        let count = 0;
        for (let i = 0; i < 4; i++) {
            if (this.preyAt(x + neighbours4X[i], y + neighbours4Y[i])) preyNeighbours[count++] = i;
        }
        if (count === 0) return null;
        return neighbours4Direction[preyNeighbours[count === 1 ? 0 : randomInt(count)]];
    }

    // a bite of the prey in the direction given, then the cost of the attack, paid after eating:
    // a creature at its maximum mass takes nothing and only pays. Returns the mass gained
   attack(actionInputValue: number, targetDirection: PreyDirection) : number {
    const preyPosition = targetDirection === "here" ? this.creature.position
        : this.grid.cellOffsetDirection4(this.creature.position, targetDirection);
    if (preyPosition == null) {
        console.log("attack preyPosition null", this.creature.position, targetDirection);
        return 0;
    }
    const prey = this.preyAt(preyPosition[0], preyPosition[1]);
    const attacker = this.creature;
    const bites = attacker.plantBiteCount + attacker.animalBiteCount;
    const gained = prey ? this.eat(prey) : 0;
    const world = attacker.generations.worldController;
    attacker.lastAttackGen = world.currentGen;
    attacker.lastAttackStep = world.currentStep;
    attacker.lastAttackCell[0] = preyPosition[0];
    attacker.lastAttackCell[1] = preyPosition[1];
    attacker.lastAttackBit = attacker.plantBiteCount + attacker.animalBiteCount > bites;
    // a cost that uses up its mass kills it (Creature.attack records the death)
    this.creature._mass.consumeForAttack(this.creature.massAtBirth * this.worldControllerData.ATTACK_COST_PER_MASS);
    return gained;
   }

   // bites the prey (CreatureMass.eat), and kills it if it is left below its minimum mass; returns the mass gained
   eat(prey: Creature) : number {
        const plant = prey._genus === "plant";
        // without metabolism mass does not change: the prey dies at the first bite
        if (!this.creature._mass._metabolismEnabled) {
            this.countBite(prey, plant, true);
            prey.killedByAttack(this.creature.speciesId);
            return 0;
        }
        const gained = this.creature._mass.eat(prey._mass);
        if (gained <= 0) return 0;
        if (plant) this.creature.waterFromPlants += gained;
        else this.creature.waterFromAnimals += gained;
        const world = this.creature.generations.worldController;
        prey.lastBittenGen = world.currentGen;
        prey.lastBittenStep = world.currentStep;
        // below its minimum mass it starves: the bite killed it
        const killed = !prey._mass.isAlive;
        this.countBite(prey, plant, killed);
        if (killed) prey.killedByAttack(this.creature.speciesId);
        return gained;
   }

   // counts the bite, and keeps the cell of a plant it killed for the marks of the world view
   private countBite(prey: Creature, plant: boolean, killed: boolean) {
        if (plant) {
            this.creature.plantBiteCount++;
            if (killed) {
                this.creature.plantKillCount++;
                this.creature.generations.recordPlantKill(prey.position);
            }
        } else {
            this.creature.animalBiteCount++;
            if (killed) this.creature.animalKillCount++;
        }
   }

}
