import Creature from "./Creature";
import WorldWater from "../water/WorldWater";
import { GridCell } from "../world/grid/Grid";
import { isAnimal } from "./genus";
import { birthVariation, birthVariationFactor } from "./birthVariation";

// MASS_MIN_MULTIPLE_MASS_AT_BIRTH of files saved without it: the default, since without a minimum a
// starving creature never died (the basal consumption is a share of its mass)
export const MASS_MIN_MULTIPLE_MASS_AT_BIRTH_MISSING = 0.1;

export default class CreatureMass {
    //_massAtBirth : number;
    _mass : number = 0;
    // every step, whether it thinks or not: _basalRate × mass ^ _basalExponent
    // (MASS_BASAL_CONSUMPTION_PER_MASS and MASS_BASAL_EXPONENT)
    _basalRate : number;
    _basalExponent : number;
    // also in the steps the brain runs: its sensors, actions and connections
    _thinkCost : number;
    _metabolismEnabled : boolean;
    _massAtBirth : number; 
    _maxMass : number;
    // below this mass it starves: MASS_MIN_MULTIPLE_MASS_AT_BIRTH × birth mass
    _minMultiple : number;
    _minMass : number;
    // share of what it takes that becomes mass (ASSIMILATION_EFFICIENCY of its trophic level); the rest goes to the cloud
    _photosynthesisEfficiency : number;
    _preyEfficiency : number;
    _worldWater: WorldWater;
    _creature : Creature;
    // mass spent over the creature's life, shown in the creature panel
    totalBasal : number = 0;            // basal consumption, a share of its mass every step
    totalThinking : number = 0;         // the sensors, actions, connections and searches of the brain, in the steps it thinks
    totalMoving : number = 0;           // moving
    totalAttacking : number = 0;        // attacking (the mass eaten is Creature.waterFromPlants and waterFromAnimals)
    totalReproductionCost : number = 0; // reproduction attempts and births
    totalGivenToChildren : number = 0;  // birth mass of the children
    // taken from its cell or its prey but not assimilated: it went straight to the cloud, never
    // through its mass (what it took is this plus the mass gained)
    totalNotAssimilated : number = 0;
    // the mass it had when it died: null while it lives; below its minimum if it starved or a bite left it there
    massAtDeath : number | null = null;
    // taken from it by the bites of predators, a loss of its balance
    takenByPredator : number = 0;
    startMass : number;                // the mass it got at birth, or had when it was loaded from a file
    
    constructor(creature: Creature, firstGeneration: boolean) {

        this._creature = creature;
        this._worldWater = creature.generations.worldController.worldWater;
        // one birth mass for plants (and unknown creatures), another for animals of any size
        this._massAtBirth = isAnimal(creature._genus)
            ? creature.generations.worldController.simData.worldControllerData.MASS_AT_BIRTH_ATTACK_PLANT
            : creature.generations.worldController.simData.worldControllerData.MASS_AT_BIRTH_PLANT;
        // with the BirthMass action, the gene multiplies the massAtBirth of plants or animals
        this._massAtBirth *= creature.brain.birthMassFactor;
        // and each creature differs from it by up to ± BIRTH_VARIATION
        this._massAtBirth *= birthVariationFactor(birthVariation(creature.generations.worldController.simData.worldControllerData));

        this._mass = this._massAtBirth;
        this.startMass = this._mass;
        if (firstGeneration) {
            // if first generation, water should be obtained from cloud
            this._worldWater.getWaterFromCloud(this.massAtBirth);
        }

        const data = creature.generations.worldController.simData.worldControllerData;
        this._basalRate = CreatureMass.basalRate(data.MASS_BASAL_CONSUMPTION_PER_MASS);
        this._basalExponent = CreatureMass.basalExponent(data.MASS_BASAL_EXPONENT);
        this._thinkCost = creature.brain.thinkCost;
        this._metabolismEnabled = creature.generations.metabolismEnabled;
        this._maxMass = this._massAtBirth 
                * creature.generations.worldController.simData.worldControllerData.MASS_MAX_MULTIPLE_MASS_AT_BIRT;
        this._minMultiple = CreatureMass.minMultiple(data.MASS_MIN_MULTIPLE_MASS_AT_BIRTH);
        this._minMass = this._massAtBirth * this._minMultiple;
        const efficiency = creature._trophicLevel === "unknown" ? undefined
            : creature.generations.worldController.simData.worldControllerData.ASSIMILATION_EFFICIENCY?.[creature._trophicLevel];
        this._photosynthesisEfficiency = CreatureMass.efficiency(efficiency?.photosynthesis);
        this._preyEfficiency = CreatureMass.efficiency(efficiency?.prey);
    }

    // missing or not a number: 1, as before the setting existed; kept between 0 and 1
    static efficiency(value: number | undefined): number {
        return typeof value === "number" && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 1;
    }

    // missing or not a number: 0, no basal consumption; kept between 0 and 1
    static basalRate(value: number | undefined): number {
        return typeof value === "number" && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
    }

    // missing or not a number: MASS_MIN_MULTIPLE_MASS_AT_BIRTH_MISSING; kept between 0 and 1
    static minMultiple(value: number | undefined): number {
        return typeof value === "number" && Number.isFinite(value)
            ? Math.min(1, Math.max(0, value)) : MASS_MIN_MULTIPLE_MASS_AT_BIRTH_MISSING;
    }

    // missing or not a number: 1, proportional to mass; kept between 0 and 2
    static basalExponent(value: number | undefined): number {
        return typeof value === "number" && Number.isFinite(value) ? Math.min(2, Math.max(0, value)) : 1;
    }

    // the basal consumption of this step, from its mass now. With an exponent of 1 it is a share of
    // the mass; below 1 (0.75: Kleiber's law) heavier creatures spend less per unit of mass
    get basalConsumption(): number {
        if (this._basalRate === 0 || this._mass <= 0) return 0;
        return this._basalExponent === 1
            ? this._basalRate * this._mass
            : this._basalRate * Math.pow(this._mass, this._basalExponent);
    }

    // a creature starves below its minimum mass: a basal consumption that is a share of the mass
    // never takes the last of it. With a minimum of 0, only when it runs out of mass
    get isAlive() {
        return this._mass > this._minMass;
    }

    get mass() : number {
        return this._mass;
    }

    get massAtBirth(): number {
        return this._massAtBirth;
    }

    // a creature loaded from a file or copied keeps its birth mass, and the maximum mass that goes with it
    setMassAtBirth(mass: number) {
        this._maxMass = mass * this._creature.generations.worldController.simData.worldControllerData.MASS_MAX_MULTIPLE_MASS_AT_BIRT;
        this._minMass = mass * this._minMultiple;
        this._massAtBirth = mass;
    }


    // a share of its mass every step, and the sensors, actions and connections of the brain in
    // the steps it runs (see stamina). The basal share is taken first, then the thinking cost
    basalMetabolism(thinks: boolean = true) : number {
        const basal = this.consume(this.basalConsumption);
        this.totalBasal += basal;
        const thinking = thinks ? this.consume(this._thinkCost) : 0;
        this.totalThinking += thinking;
        return basal + thinking;
    }

    // the cost of the searches of the brain (cells read): part of thinking
    consumeForSearch(mass: number) : number {
        const consumed = this.consume(mass);
        this.totalThinking += consumed;
        return consumed;
    }

    // the cost of moving
    consumeForMove(mass: number) : number {
        const consumed = this.consume(mass);
        this.totalMoving += consumed;
        return consumed;
    }

    // the cost of attacking
    consumeForAttack(mass: number) : number {
        const consumed = this.consume(mass);
        this.totalAttacking += consumed;
        return consumed;
    }

    // the cost of a reproduction attempt or birth, as a fraction of massAtBirth
    consumeForReproduction(massFraction: number) : number {
        const consumed = this.consumeMassFraction(massFraction);
        this.totalReproductionCost += consumed;
        return consumed;
    }

    
    // a bite: takes from the prey what it lacks to reach its maximum mass, room / efficiency, so
    // that once the assimilation efficiency is applied it ends at the maximum; that share becomes mass
    // and the rest goes to the cloud. The prey keeps the rest, and dies only if it is left without
    // mass (the caller kills it). Returns the mass gained
    eat(prey: CreatureMass): number {
        if (!this._metabolismEnabled) {return 0}
        const efficiency = this._preyEfficiency;
        if (efficiency <= 0) return 0;
        const room = Math.max(0, this._maxMass - this._mass);
        const taken = Math.max(0, Math.min(prey._mass, room / efficiency));
        if (taken <= 0) return 0;
        const gained = taken * efficiency;
        // a loss of the prey's balance, like a cost
        prey.takenByPredator += taken;
        prey._mass = taken < prey._mass ? prey._mass - taken : 0;
        this._mass += gained;
        // the prey's water is already inside creatures
        if (taken > gained) {
            this._worldWater.dissipateWater(taken - gained);
            this.totalNotAssimilated += taken - gained;
        }
        return gained;
    }

    // photosynthesis: takes up to massWanted water from the cell; the assimilation efficiency of
    // its genus becomes mass and the rest goes to the cloud. Returns the mass gained
    addFromGrid(cell: GridCell, massWanted: number) {

        if (!this._metabolismEnabled) {return 0}
        const efficiency = this._photosynthesisEfficiency;
        if (efficiency <= 0) return 0;
        // never take more water than fits once assimilated, or it would be lost
        const room = Math.max(0, this._maxMass - this._mass);
        const waterGotFromCell = this._worldWater.getWaterFromCell(cell, Math.min(massWanted, room / efficiency));
        const gained = waterGotFromCell * efficiency;
        this._mass += gained;
        this._mass = this._mass < this._maxMass
                    ? this._mass
                    : this._maxMass;
        if (waterGotFromCell > gained) {
            this._worldWater.dissipateWater(waterGotFromCell - gained);
            this.totalNotAssimilated += waterGotFromCell - gained;
        }
        return gained;
    }

    consume(mass: number) : number {
        if (!this._metabolismEnabled) {return 0}
        const massConsumed = Math.min(mass, this._mass);
        this._mass -= massConsumed;
        this._mass = this._mass > 0 ? this._mass : 0;
        this._worldWater.dissipateWater(massConsumed);
        return massConsumed;
    }

   // fraction of massAtBirth! Like consume, it never takes more than the creature has
   consumeMassFraction(massFraction: number) : number {
        return this.consume(this._massAtBirth * massFraction);
    }

    // the mass of a newborn child, or of a creature loaded from a file: where its balance starts
    setStartMass(mass: number) {
        this._mass = mass;
        this.startMass = mass;
    }

    // keeps the balance of a creature recreated in a new run
    copyTotals(source: CreatureMass) {
        this.startMass = source.startMass;
        this.totalBasal = source.totalBasal;
        this.totalThinking = source.totalThinking;
        this.totalMoving = source.totalMoving;
        this.totalAttacking = source.totalAttacking;
        this.totalReproductionCost = source.totalReproductionCost;
        this.totalGivenToChildren = source.totalGivenToChildren;
        this.totalNotAssimilated = source.totalNotAssimilated;
    }

    // gives mass to a newborn child: the water stays inside creatures. Returns the mass given
    giveToChild(mass: number): number {
        if (!this._metabolismEnabled) {return mass}
        const given = Math.min(mass, this._mass);
        this._mass -= given;
        this.totalGivenToChildren += given;
        return given;
    }
    
    die() {
        if (this.massAtDeath === null) this.massAtDeath = this._mass;
        this._worldWater.returnWaterToCellOrCloud(
            this._creature.generations.worldController.grid.cell(this._creature.position[0], this._creature.position[1]),
            this._mass) 
        this._mass = 0;
        }

}