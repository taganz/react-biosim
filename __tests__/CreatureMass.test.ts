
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
        simulationData.worldControllerData.MASS_BASAL_CONSUMPTION_PER_BRAIN_SIZE = 0.001;
        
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
        
        expect(mass.mass).toBe(3 - mass._basalConsumption );
        expect(mass._worldWater.totalWater).toBe(250);
        expect(mass._worldWater.waterInCreatures).toBe(5 - mass._basalConsumption );
        expect(mass._worldWater.waterInCloud).toBe(195 + mass._basalConsumption);
        expect(mass._worldWater.waterInCells).toBe(50);
    });
    test('basalConsumption - in plants the first Photosynthesis and the first Reproduction gene cost PRIMARY, the rest PER_BRAIN_SIZE', ()=> {
        const data = worldController.simData.worldControllerData;
        data.MASS_BASAL_CONSUMPTION_PER_BRAIN_SIZE = 0.04;
        data.MASS_BASAL_CONSUMPTION_PER_BRAIN_PRIMARY = 0.01;
        const geneTo = (action: ActionName) => Genome.connectionToGene({
            sourceType: NeuronType.SENSOR, sourceId: 0,
            sinkType: NeuronType.ACTION, sinkId: generations.enabledActions.indexOf(action), weight: 1 });
        const photosynthesis = geneTo("Photosynthesis");
        const reproduction = geneTo("Reproduction");
        const other = geneTo("Attack");

        expect(CreatureMass.basalConsumption(generations, [photosynthesis, reproduction], "plant")).toBeCloseTo(0.02);
        expect(CreatureMass.basalConsumption(generations, [photosynthesis, other, reproduction], "plant")).toBeCloseTo(0.06);
        // a second Photosynthesis gene is not primary
        expect(CreatureMass.basalConsumption(generations, [photosynthesis, photosynthesis], "plant")).toBeCloseTo(0.05);
        expect(CreatureMass.basalConsumption(generations, [other, other], "plant")).toBeCloseTo(0.08);
        // in the other genera only Reproduction is primary
        expect(CreatureMass.basalConsumption(generations, [photosynthesis, other, reproduction], "animal_small_still")).toBeCloseTo(0.09);
        expect(CreatureMass.basalConsumption(generations, [other, reproduction], "animal_small_still")).toBeCloseTo(0.05);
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

