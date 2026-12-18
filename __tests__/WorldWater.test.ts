
//import {describe, expect, test} from '@jest/globals';
import { TEST_SIMULATION_DATA } from "./support/testSimulationData";
import {Grid} from '../simulation/world/grid/Grid';
import WorldWater from "@/simulation/water/WorldWater";
import { WaterData } from "@/simulation/water/WaterData";
import RectangleRainArea from "@/simulation/world/areas/rain/RectangleRainArea";
import EllipseRainArea from "@/simulation/world/areas/rain/EllipseRainArea";
import { deserializeObjects, serializeObjects } from "@/simulation/serialization/formatters/objectsSerialization";

/* https://jestjs.io/docs/expect  */

describe('WorldWater', () => {
    
    let waterData : WaterData;
    let worldWater : WorldWater;
    let grid : Grid;
    
    beforeEach(() => {
        waterData = TEST_SIMULATION_DATA.waterData;
        waterData.waterRainMaxPerCell = 1.1;
        waterData.waterFirstRainPerCell = 2.1;
        waterData.waterCellCapacity = 4.3;
        waterData.waterTotalPerCell = 2.5;
        waterData.waterEvaporationPerCellPerGeneration = 0.7;
        waterData.rainType = "rainTypeUniform";
        worldWater = new WorldWater(5, waterData);
        grid = new Grid(5, [], waterData.waterCellCapacity);
        worldWater.firstRain(grid); // all cells have 2.1
      });


    //console.log("xxx\n\n", grid.debugGetGridWater();
    test('firstRain() - test values after firstRain with enough water available', () => {
        expect(grid.cell(2,2).water).toEqual(2.1);
        expect(worldWater.waterInCreatures).toEqual(0); 
        expect(worldWater.waterInCells).toBeCloseTo(2.1*5*5, 4);
        expect(worldWater.waterInCloud).toBeCloseTo((2.5-2.1)*5*5, 4);
        expect(worldWater.totalWater).toEqual(2.5*5*5);
    });

    /*
    test('firstRain should throw error if there is not enought water', () => {
        const worldWater = new WorldWater(10);
        const grid = new Grid(5, []);
        expect(() => {worldWater.firstRain(grid, 3)}).toThrow();  // need 3 * 5 * 5 = 75 > 10   
    });
    */

    
    test('firstRain() - first rain per cell greater than cell capacity ', () => {
        waterData = TEST_SIMULATION_DATA.waterData;
        waterData.waterCellCapacity = 4.3;
        waterData.waterFirstRainPerCell = 10;
        waterData.waterTotalPerCell = 100;
        worldWater = new WorldWater(5, waterData);
        grid = new Grid(5, [], waterData.waterCellCapacity);
        expect(worldWater.waterData.waterFirstRainPerCell).toBe(10);
        expect(worldWater.waterInCells).toBe(0);
        expect(worldWater.waterInCloud).toBe(100*5*5);
        worldWater.firstRain(grid);    
        expect(grid.cell(2,2).water).toEqual(4.3);
        expect(grid.debugGetGridWater()).toBeCloseTo(4.3*5*5, 4);
        expect(worldWater.waterInCells).toBeCloseTo(4.3*5*5, 4);
        expect(worldWater.waterInCloud).toBeCloseTo((100-4.3)*5*5, 4);
        expect(worldWater.totalWater).toEqual(100*5*5);
        
    });

    test('rain() - enough water in cloud for rain', () => {
        expect(grid.cell(2,2).water).toBe(2.1);
        worldWater.waterData.waterRainMaxPerCell = 0.1;
        expect(worldWater.waterInCloud).toBeGreaterThanOrEqual(0.1*5*5);
        worldWater.rain(grid);
        expect(grid.cell(2,2).water).toBe(2.1 + 0.1);
        expect(worldWater.waterInCells).toBeCloseTo((2.1+0.1) * 5 * 5, 4);
        expect(worldWater.waterInCloud).toBeCloseTo((2.5-2.1-0.1) * 5 * 5, 4);
        const totalWater = worldWater.waterInCells + worldWater.waterInCloud + worldWater.waterInCreatures;
        expect(totalWater).toBeCloseTo(2.5 * 5 * 5, 4);
    });


    
    test('rain() - a cloud with too little water shares what it has', () => {
        // the cloud has 0.4 per cell and the rain wants 1.1
        expect(worldWater.rain(grid)).toBeCloseTo(0.4 * 5 * 5, 6);
        expect(grid.cell(2,2).water).toBeCloseTo(2.1 + 0.4, 6);
        expect(worldWater.waterInCloud).toBeCloseTo(0, 6);
        expect(worldWater.rainsMissed).toBe(1);
        expect(worldWater.totalWater).toBeCloseTo(2.5 * 5 * 5, 4);
        // an empty cloud does not rain
        expect(worldWater.rain(grid)).toBeNull();
        expect(worldWater.rainsMissed).toBe(2);
    });

    test('grid total water should match grid waterInCell', () => {
        const waterAtGridInit = grid.debugGetGridWater();
        expect(waterAtGridInit).toBeCloseTo(waterData.waterFirstRainPerCell * 5 * 5);
        expect(grid.debugGetGridWater()).toBeCloseTo(worldWater.waterInCells);
        worldWater.rain(grid);
        expect(grid.debugGetGridWater()).toBeCloseTo(worldWater.waterInCells, 9);
    });
    test('rain - should keep total water after rain uniform', () => {
        worldWater.waterData.rainType = "rainTypeUniform";
        //worldWater.rain(grid, "rainTypeUniform", 1.7);
        worldWater.rain(grid);
        worldWater.evaporation(grid);
        expect(worldWater.totalWater).toBeCloseTo(2.5*5*5, 4);
    });
    test('rain - should keep total water after rain sinsin', () => {
        worldWater.waterData.rainType = "rainTypeSinSin";
        //worldWater.rain(grid, "rainTypeSinSin", 1.5);
        worldWater.rain(grid);
        worldWater.evaporation(grid);
        expect(worldWater.totalWater).toBeCloseTo(2.5*5*5, 4);
    });
    test('evaporation - should keep total water after evaporation', () => {
        worldWater.waterData.rainType = "rainTypeUniform";
        //worldWater.rain(grid, "rainTypeUniform", 1);
        worldWater.rain(grid);
        worldWater.evaporation(grid);
        expect(worldWater.totalWater).toBeCloseTo(2.5*5*5, 4);
    });

    test('getWaterFromCell - creature gets water from cell', () => {
        expect(worldWater.waterInCells).toBeCloseTo(2.1*5*5, 4);
        expect(worldWater.waterInCloud).toBeCloseTo(0.4*5*5, 4);
        const cell0 = grid.cell(0,0);
        const cell1 = grid.cell(1,1);
        worldWater.getWaterFromCell(cell0, 1);
        worldWater.getWaterFromCell(cell1, 3);  // greater than available
        expect(cell0.water).toBe(2.1 - 1);      // get asked 1
        expect(cell1.water).toBe(2.1 - 2.1);    // gets max available 2.1
        expect(worldWater.waterInCells).toBeCloseTo(2.1*5*5 - 3.1, 4);
        expect(worldWater.waterInCreatures).toBeCloseTo(3.1, 4);
    });
    test('returnWaterToCellOrCloud - send water to cell, if not enought capacity send also to cloud', () => {
        const waterInCloud = worldWater.waterInCloud;
        const waterInCells = worldWater.waterInCells;
        const waterInCreatures = worldWater.waterInCreatures;
        expect(grid.cell(1,1).water).toBe(2.1);
        worldWater.returnWaterToCellOrCloud(grid.cell(1,1), 10);
        expect(grid.cell(1,1).water).toBe(4.3);
        expect(worldWater.waterInCreatures).toBeCloseTo(waterInCreatures - 10);
        expect(worldWater.waterInCells).toBeCloseTo(waterInCells + 4.3 - 2.1);
        expect(worldWater.waterInCloud).toBeCloseTo(waterInCloud + 10 - 4.3 + 2.1);
    });
})



describe('WorldWater - rainTypeZones', () => {
    // 10 x 10 world, 1 water per cell in the cloud and none in the cells
    function setup(objects: ReturnType<typeof deserializeObjects>, capacity = 100) {
        const waterData: WaterData = {
            ...TEST_SIMULATION_DATA.waterData,
            waterRainMaxPerCell: 0.5, waterFirstRainPerCell: 0, waterCellCapacity: capacity,
            waterTotalPerCell: 1, waterEvaporationPerCellPerGeneration: 0, rainType: "rainTypeZones",
        };
        const worldWater = new WorldWater(10, waterData);
        const grid = new Grid(10, objects, capacity);
        worldWater.firstRain(grid);
        return { worldWater, grid };
    }

    test('rains only in the zones, in proportion to their weights, the same total as a uniform rain', () => {
        // left half weight 1 (50 cells), top right quarter weight 3 (25 cells)
        const { worldWater, grid } = setup([
            new RectangleRainArea(0, 0, 0.5, 1, true, 1),
            new RectangleRainArea(0.5, 0, 0.5, 0.5, true, 3),
        ]);
        const rained = worldWater.rain(grid);
        expect(rained).toBeCloseTo(0.5 * 100, 6);
        // 50 water over 50 * 1 + 25 * 3 = 125 weight
        expect(grid.cell(2, 5).water).toBeCloseTo(50 / 125, 6);
        expect(grid.cell(7, 2).water).toBeCloseTo(3 * 50 / 125, 6);
        expect(grid.cell(7, 7).water).toBe(0);
        expect(worldWater.totalWater).toBeCloseTo(100, 6);
    });

    test('the first rain is shared among the zones like the rain', () => {
        const waterData: WaterData = {
            ...TEST_SIMULATION_DATA.waterData,
            waterFirstRainPerCell: 0.5, waterCellCapacity: 100, waterTotalPerCell: 1, rainType: "rainTypeZones",
        };
        const worldWater = new WorldWater(10, waterData);
        const grid = new Grid(10, [
            new RectangleRainArea(0, 0, 0.5, 1, true, 1),
            new RectangleRainArea(0.5, 0, 0.5, 0.5, true, 3),
        ], 100);
        expect(worldWater.firstRain(grid)).toBeCloseTo(0.5 * 100, 6);
        expect(grid.cell(2, 5).water).toBeCloseTo(50 / 125, 6);
        expect(grid.cell(7, 2).water).toBeCloseTo(3 * 50 / 125, 6);
        expect(grid.cell(7, 7).water).toBe(0);
        expect(worldWater.waterInCloud).toBeCloseTo(50, 6);
    });

    test('without rain areas the first rain leaves the cells dry', () => {
        const waterData: WaterData = {
            ...TEST_SIMULATION_DATA.waterData,
            waterFirstRainPerCell: 0.5, waterTotalPerCell: 1, rainType: "rainTypeZones",
        };
        const worldWater = new WorldWater(10, waterData);
        const grid = new Grid(10, [], 100);
        expect(worldWater.firstRain(grid)).toBe(0);
        expect(worldWater.waterInCloud).toBeCloseTo(100, 6);
    });

    test('overlapping zones add their weights', () => {
        const { worldWater, grid } = setup([
            new RectangleRainArea(0, 0, 1, 1, true, 1),
            new EllipseRainArea(0.3, 0.3, 0.4, 0.4, true, 1),
        ]);
        worldWater.rain(grid);
        expect(grid.cell(5, 5).water).toBeCloseTo(2 * grid.cell(0, 0).water, 6);
    });

    test('without rain areas it does not rain', () => {
        const { worldWater, grid } = setup([new RectangleRainArea(0, 0, 1, 1, true, 0)]);
        expect(worldWater.rain(grid)).toBe(0);
        expect(grid.debugGetGridWater()).toBe(0);
        expect(worldWater.waterInCloud).toBeCloseTo(100, 6);
    });

    test('what does not fit in a cell stays in the cloud', () => {
        // all the rain (50) on 4 cells that hold 2 each
        const { worldWater, grid } = setup([new RectangleRainArea(0, 0, 0.2, 0.2, true, 1)], 2);
        expect(worldWater.rain(grid)).toBeCloseTo(8, 6);
        expect(worldWater.waterInCloud).toBeCloseTo(92, 6);
    });

    test('older files: health areas load as rain areas with their health as weight', () => {
        const objects = deserializeObjects([
            { type: "RectangleHealthArea", data: { x: 0, y: 0, width: 0.5, height: 0.5, relative: true, health: 2 } },
            { type: "EllipseHealthArea", data: { x: 0, y: 0, width: 0.5, height: 0.5, relative: true, health: 1 } },
        ]);
        expect(objects[0]).toBeInstanceOf(RectangleRainArea);
        expect(objects[1]).toBeInstanceOf(EllipseRainArea);
        expect((objects[0] as RectangleRainArea).rain).toBe(2);
        expect(serializeObjects(objects).map((obj) => obj.type)).toEqual(["RectangleRainArea", "EllipseRainArea"]);
    });
})

describe('WorldWater - rainTypeSine', () => {
    function water(rainType: WaterData["rainType"], rainSinePeriod?: number) {
        const waterData: WaterData = {
            ...TEST_SIMULATION_DATA.waterData,
            waterRainMaxPerCell: 0.5, waterFirstRainPerCell: 0, waterCellCapacity: 1000,
            waterTotalPerCell: 100, waterEvaporationPerCellPerGeneration: 0, rainType, rainSinePeriod,
        };
        return new WorldWater(10, waterData);
    }

    test('other rain types rain the same every step', () => {
        const worldWater = water("rainTypeUniform", 0.25);
        expect(worldWater.stepRainFraction(0, 20)).toBe(1 / 20);
        expect(worldWater.stepRainFraction(7, 20)).toBe(1 / 20);
    });

    test('follows 1 + sin over a period of a fraction of a generation', () => {
        // a quarter of 20 steps: a period of 5 steps
        const worldWater = water("rainTypeSine", 0.25);
        expect(worldWater.stepRainFraction(0, 20)).toBeCloseTo(1 / 20, 12);
        expect(worldWater.stepRainFraction(5, 20)).toBeCloseTo(1 / 20, 12);
        expect(worldWater.stepRainFraction(1.25, 20)).toBeCloseTo(2 / 20, 12);
        expect(worldWater.stepRainFraction(3.75, 20)).toBeCloseTo(0, 12);
    });

    test('a period of several generations, and the same rain as a uniform one on average', () => {
        // two generations of 10 steps: a period of 20 steps
        const worldWater = water("rainTypeSine", 2);
        expect(worldWater.stepRainFraction(5, 10)).toBeCloseTo(2 / 10, 12);
        expect(worldWater.stepRainFraction(15, 10)).toBeCloseTo(0, 12);
        let total = 0;
        for (let step = 0; step < 20; step++) total += worldWater.stepRainFraction(step, 10);
        expect(total).toBeCloseTo(2, 10);
    });

    test('a missing period is one generation', () => {
        const worldWater = water("rainTypeSine");
        expect(worldWater.stepRainFraction(2.5, 10)).toBeCloseTo(2 / 10, 12);
    });

    test('rains the same on every cell', () => {
        const worldWater = water("rainTypeSine", 1);
        const grid = new Grid(10, [], 1000);
        const rained = worldWater.rain(grid, worldWater.stepRainFraction(2.5, 10));
        expect(rained).toBeCloseTo(0.5 * 0.2 * 100, 6);
        expect(grid.cell(0, 0).water).toBeCloseTo(0.1, 6);
        expect(grid.cell(9, 3).water).toBeCloseTo(0.1, 6);
    });
})
