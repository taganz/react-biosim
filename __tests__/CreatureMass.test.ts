
//import {describe, expect, test} from '@jest/globals';
import {Grid} from '../simulation/world/grid/Grid';
import Creature from "@/simulation/creature/Creature";
import WorldController from "@/simulation/world/WorldController";
import { SimulationData } from "@/simulation/SimulationData";
import { TEST_SIMULATION_DATA } from "./support/testSimulationData";
import CreatureMass from "@/simulation/creature/CreatureMass";
import WorldWater from "@/simulation/water/WorldWater";
import WorldGenerations from "@/simulation/generations/WorldGenerations";
import Genome from "@/simulation/creature/brain/Genome";
import CreatureGenus from "@/simulation/creature/CreatureGenus";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { ActionName } from "@/simulation/creature/brain/CreatureActions";

/* https://jestjs.io/docs/expect  */
/* per fer toThrow cal posar tot en funcio expect( () => {...} ).toThrow() */

describe('CreaturePhenotype', () => {
    
    let worldController : WorldController;
    let joe : Creature;
    let grid : Grid;
    let mass : CreatureMass;
    let worldWater : WorldWater;
    let generations : WorldGenerations;
    let joePlant : Creature;
    let joeAttacker : Creature;
    let mockWaterWorld : WorldWater;
       
    
    beforeEach(() => {
        const simulationData : SimulationData = TEST_SIMULATION_DATA;
        simulationData.worldObjects = [];
        simulationData.worldControllerData.size = 5;
        simulationData.worldGenerationsData.initialPopulation = 3;
        simulationData.worldGenerationsData.metabolismEnabled = true;
        simulationData.worldControllerData.MASS_BASAL_CONSUMPTION_PER_MASS = 0.01;
        
        simulationData.waterData.waterFirstRainPerCell = 2;     
        simulationData.waterData.waterCellCapacity = 1000;
        simulationData.waterData.waterTotalPerCell = 10;       // total water 250
        simulationData.waterData.waterRainMaxPerCell = 0;
        simulationData.waterData.waterEvaporationPerCellPerGeneration = 0;
                
        simulationData.worldControllerData.MASS_AT_BIRTH_PLANT = 2;
        simulationData.worldControllerData.MASS_AT_BIRTH_ATTACK_PLANT = 3;
        worldController = new WorldController(simulationData);
        grid = worldController.generations.grid;
        generations = worldController.generations;
        worldWater = worldController.worldWater;

        //console.log(worldWater.waterData);

        // create creatures --> will take water from cloud to waterInCreatures
        let genomePlant = new Genome([CreatureGenus.mainGeneForGenus(generations, "plant")]);
        joePlant = worldController.generations.newCreature([1, 0], true, genomePlant);
        let genomeAttacker = new Genome([CreatureGenus.mainGeneForGenus(generations, "animal")]);
        joeAttacker = worldController.generations.newCreature([3, 0], true, genomeAttacker);
       
      });
    afterEach(() => {
    });

    test('worldWater initial values ', () => {
        expect(worldWater.totalWater).toBe(250);
        expect(worldWater.waterInCells).toBe(50);   // first rain 2 * 25 = 50
        expect(worldWater.waterInCreatures).toBe(5);    // 2 creatures
        expect(worldWater.waterInCloud).toBe(195);  // 250 - 5 - 50
    });

    test('constructor: massAtBirth == mass', () => {
        mass = joeAttacker._mass;
        expect(mass.mass).toBe(3);
        expect(mass.mass).toBe(3);
    });

    test('consume - send mass from mass to waterInCloud', ()=> {
        mass = joeAttacker._mass;
        mass.consume(1);
        
        expect(mass.mass).toBe(3 - 1);
        expect(mass._worldWater.totalWater).toBe(250);
        expect(mass._worldWater.waterInCreatures).toBe(5 - 1);
        expect(mass._worldWater.waterInCloud).toBe(195 + 1);
        expect(mass._worldWater.waterInCells).toBe(50);
    });
    test('basalMetabolism - send mass from mass to waterInCloud', ()=> {
        mass = joeAttacker._mass;
        
        mass.basalMetabolism();
        
        // 1% of its mass of 3
        expect(mass.mass).toBeCloseTo(3 - 0.03);
        expect(mass._worldWater.totalWater).toBeCloseTo(250);
        expect(mass._worldWater.waterInCreatures).toBeCloseTo(5 - 0.03);
        expect(mass._worldWater.waterInCloud).toBeCloseTo(195 + 0.03);
        expect(mass.totalBasal).toBeCloseTo(0.03);
        expect(mass._worldWater.waterInCells).toBe(50);
    });
    test('basalConsumption - a share of the mass it has now, whatever its genes', ()=> {
        mass = joeAttacker._mass;
        expect(mass.basalConsumption).toBeCloseTo(0.03);
        mass.consume(1);
        expect(mass.basalConsumption).toBeCloseTo(0.02);
        expect(joePlant._mass.basalConsumption).toBeCloseTo(0.02);
    });
    test('basalConsumption - with MASS_BASAL_EXPONENT, rate × mass ^ exponent', ()=> {
        const data = worldController.simData.worldControllerData;
        data.MASS_BASAL_EXPONENT = 0.75;
        const animal = generations.newCreature([4, 4], false,
            new Genome([CreatureGenus.mainGeneForGenus(generations, "animal")]))._mass;
        animal.setStartMass(15);
        // Kleiber's law: mass 15 pays about half of 1% of 15
        expect(animal.basalConsumption).toBeCloseTo(0.01 * Math.pow(15, 0.75));
        expect(animal.basalConsumption).toBeCloseTo(0.076, 3);
        // mass 1 pays the same with any exponent
        animal.setStartMass(1);
        expect(animal.basalConsumption).toBeCloseTo(0.01);
        // a creature born before the change keeps the exponent it was born with
        expect(joeAttacker._mass._basalExponent).toBe(1);
        expect(joeAttacker._mass.basalConsumption).toBeCloseTo(0.03);
        delete data.MASS_BASAL_EXPONENT;
    });
    test('basalExponent - missing or not a number is 1, kept between 0 and 2', ()=> {
        expect(CreatureMass.basalExponent(undefined)).toBe(1);
        expect(CreatureMass.basalExponent(NaN)).toBe(1);
        expect(CreatureMass.basalExponent(-1)).toBe(0);
        expect(CreatureMass.basalExponent(3)).toBe(2);
        expect(CreatureMass.basalExponent(0.75)).toBe(0.75);
    });
    test('minMultiple - missing or not a number is 0.1, kept between 0 and 1', ()=> {
        expect(CreatureMass.minMultiple(undefined)).toBe(0.1);
        expect(CreatureMass.minMultiple(NaN)).toBe(0.1);
        expect(CreatureMass.minMultiple(-1)).toBe(0);
        expect(CreatureMass.minMultiple(2)).toBe(1);
        expect(CreatureMass.minMultiple(0.2)).toBe(0.2);
    });
    test('isAlive - below MASS_MIN_MULTIPLE_MASS_AT_BIRTH × birth mass a creature starves', ()=> {
        mass = joeAttacker._mass;
        expect(mass._minMass).toBeCloseTo(0.1 * mass.massAtBirth);
        mass.setStartMass(0.31);
        expect(joeAttacker.isAlive).toBe(true);
        mass.setStartMass(0.29);
        expect(joeAttacker.isAlive).toBe(false);
    });
    test('a starving creature dies out of mass, and its mass goes back to its cell', ()=> {
        const total = worldWater.totalWater;
        mass = joeAttacker._mass;
        // the water of the mass it loses goes to the cloud; what is left of it stays in creatures
        worldWater.dissipateWater(mass.mass - 0.302);
        mass._mass = 0.302;
        // 1% basal takes it from 0.302 to about 0.299, below its minimum of 0.3
        joeAttacker.computeStep();
        expect(joeAttacker.isAlive).toBe(false);
        expect(joeAttacker.deathCause).toBe("basalConsumption");
        expect(mass.massAtDeath).toBeCloseTo(0.299, 3);
        expect(mass.mass).toBe(0);
        expect(worldWater.totalWater).toBeCloseTo(total);
    });
    test('starveIfOutOfMass - kills a creature left below its minimum outside its step', ()=> {
        mass = joePlant._mass;
        joePlant.starveIfOutOfMass();
        expect(joePlant.deathCause).toBeNull();
        mass._mass = 0.1;
        joePlant.starveIfOutOfMass();
        expect(joePlant.deathCause).toBe("basalConsumption");
        expect(mass.massAtDeath).toBeCloseTo(0.1);
    });
    test('with MASS_MIN_MULTIPLE_MASS_AT_BIRTH 0 a creature dies only without mass', ()=> {
        const data = worldController.simData.worldControllerData;
        data.MASS_MIN_MULTIPLE_MASS_AT_BIRTH = 0;
        const animal = generations.newCreature([4, 4], false,
            new Genome([CreatureGenus.mainGeneForGenus(generations, "animal")]));
        animal._mass.setStartMass(0.001);
        expect(animal.isAlive).toBe(true);
        delete data.MASS_MIN_MULTIPLE_MASS_AT_BIRTH;
    });
    test('basalRate - missing or not a number is 0, kept between 0 and 1', ()=> {
        expect(CreatureMass.basalRate(undefined)).toBe(0);
        expect(CreatureMass.basalRate(NaN)).toBe(0);
        expect(CreatureMass.basalRate(-1)).toBe(0);
        expect(CreatureMass.basalRate(2)).toBe(1);
        expect(CreatureMass.basalRate(0.02)).toBe(0.02);
    });
    test('eat - move the prey mass to the attacker, the water stays in creatures', ()=> {
        mass = joeAttacker._mass;
        
        const eaten = mass.eat(joePlant._mass);
        
        expect(eaten).toBe(2);
        expect(mass.mass).toBe(3 + 2);
        expect(joePlant.mass).toBe(0);
        expect(mass._worldWater.totalWater).toBe(250);
        expect(mass._worldWater.waterInCreatures).toBe(5);
        expect(mass._worldWater.waterInCloud).toBe(195);
        expect(mass._worldWater.waterInCells).toBe(50);
    });
    test('eat - up to the maximum mass, the rest stays in the prey', ()=> {
        mass = joeAttacker._mass;
        mass._mass = mass._maxMass - 0.5;
        
        const eaten = mass.eat(joePlant._mass);
        
        expect(eaten).toBe(0.5);
        expect(mass.mass).toBe(mass._maxMass);
        expect(joePlant.mass).toBe(2 - 0.5);
    });
    test('addFromGrid - add mass from waterInGrid - enough mass in cell', ()=> {
        mass = joeAttacker._mass;
        const WATER_WANTED = 1;
        const cell = grid.cell(joeAttacker.position[0], joeAttacker.position[1]);
        const waterInCell = cell.water;
        expect(waterInCell).toBeGreaterThan(WATER_WANTED)
        const waterGot = mass.addFromGrid(cell, WATER_WANTED);
        
        expect(waterGot).toBe(waterGot);
        expect(cell.water).toBe(waterInCell - WATER_WANTED);
        expect(mass.mass).toBe(3 + waterGot);
        expect(mass._worldWater.totalWater).toBe(250);
        expect(mass._worldWater.waterInCreatures).toBe(5 + waterGot);
        expect(mass._worldWater.waterInCloud).toBe(195);
        expect(mass._worldWater.waterInCells).toBe(50 - waterGot);
    });
    test('addFromGrid - add mass from waterInGrid - NOT enough mass in cell: get only available water', ()=> {
        mass = joeAttacker._mass;
        const WATER_WANTED = 10;
        const cell = grid.cell(joeAttacker.position[0], joeAttacker.position[1]);
        const waterInCell = cell.water;
        expect(waterInCell).toBeLessThan(WATER_WANTED)
        const waterGot = mass.addFromGrid(cell, WATER_WANTED);
        
        expect(waterGot).toBe(waterInCell);
        expect(cell.water).toBe(0);
        expect(mass.mass).toBe(3 + waterGot);
        expect(mass._worldWater.totalWater).toBe(250);
        expect(mass._worldWater.waterInCreatures).toBe(5 + waterGot);
        expect(mass._worldWater.waterInCloud).toBe(195);
        expect(mass._worldWater.waterInCells).toBe(50 - waterGot);
    });
    test('consume - reduce mass and send to cloud', ()=> {
        mass = joeAttacker._mass;
        
        mass.consume(1);
        
        expect(mass.mass).toBe(3 - 1);
        expect(mass._worldWater.totalWater).toBe(250);
        expect(mass._worldWater.waterInCreatures).toBe(5 - 1);
        expect(mass._worldWater.waterInCloud).toBe(195 + 1);
        expect(mass._worldWater.waterInCells).toBe(50);
    });    
    test('consumeMassFraction - reduce mass and send to cloud', ()=> {
        mass = joeAttacker._mass;
        
        mass.consumeMassFraction(0.5);
        
        expect(mass.mass).toBe(3 - 1.5);
        expect(mass._worldWater.totalWater).toBe(250);
        expect(mass._worldWater.waterInCreatures).toBe(5 - 1.5);
        expect(mass._worldWater.waterInCloud).toBe(195 + 1.5);
        expect(mass._worldWater.waterInCells).toBe(50);
    });    
    test('die - reduce mass to zero and send to cell', ()=> {
        mass = joeAttacker._mass;
        
        mass.die();
        
        expect(mass.mass).toBe(3 - 3);
        expect(mass._worldWater.totalWater).toBe(250);
        expect(mass._worldWater.waterInCreatures).toBe(5 - 3);
        expect(mass._worldWater.waterInCloud).toBe(195);
        expect(mass._worldWater.waterInCells).toBe(50 + 3);
    });    

})

