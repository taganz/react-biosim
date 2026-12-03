
import {Grid} from '../simulation/world/grid/Grid';
import Creature from "@/simulation/creature/Creature";
import WorldController from "@/simulation/world/WorldController";
import { SimulationData } from "@/simulation/SimulationData";
import { TEST_SIMULATION_DATA } from "./support/testSimulationData";
import { detectAll, gridDistance, detectClosest, DetectedCreature } from "@/simulation/world/grid/GridDetect";
import Genome from '@/simulation/creature/brain/Genome';
import CreatureGenus, { Genus } from "@/simulation/creature/CreatureGenus";
import WorldGenerations from '@/simulation/generations/WorldGenerations';

/* https://jestjs.io/docs/expect  */
/* per fer toThrow cal posar tot en funcio expect( () => {...} ).toThrow() */

describe('gridDetect', () => {
    
    let worldController : WorldController;
    let generations : WorldGenerations;
    let joe : Creature;
    let grid : Grid;
    let genomeAttackPlant : Genome;;
    let genomePlant : Genome;;
    
    beforeEach(() => {
        const simulationData : SimulationData = TEST_SIMULATION_DATA;
        // no mutation
        simulationData.worldGenerationsData.mutationProbability = 0;
        simulationData.worldGenerationsData.deletionRatio = 0;
        simulationData.worldGenerationsData.geneInsertionDeletionProbability = 0;
        simulationData.worldObjects = [];
        simulationData.worldControllerData.size = 5;
        simulationData.worldGenerationsData.initialPopulation = 3;
        worldController = new WorldController(simulationData);
        generations = worldController.generations;
        grid = worldController.generations.grid;
        //joe = worldController.generations.newCreature([1, 1]);
        //console.log(grid.debugPrintGridCreatures());
        genomeAttackPlant = new Genome(CreatureGenus.geneArrayForGenus(generations, "animal_small", 1));
        genomePlant = new Genome(CreatureGenus.geneArrayForGenus(generations, "plant", 1));
          });

    afterEach(() => {
    });
  
    test('gridDistance: distance 0 ', () => {
        expect(gridDistance( [10, 10], [10, 10])).toBe(0);
    });
    test('gridDistance: distance 1 ', () => {
        expect(gridDistance( [0, 0], [1, 1])).toBe(1);
        expect(gridDistance( [10, 10], [9, 10])).toBe(1);
        expect(gridDistance( [10, 10], [11, 10])).toBe(1);
        expect(gridDistance( [10, 10], [11, 11])).toBe(1);
    });
    test('gridDistance: distance 2 ', () => {
        expect(gridDistance( [0, 0], [2, 2])).toBe(2);
    });
    test('gridDistance: distance 3 ', () => {
        expect(gridDistance( [10, 10], [10, 13])).toBe(3);
        expect(gridDistance( [10, 10], [13, 10])).toBe(3);
        expect(gridDistance( [10, 10], [13, 13])).toBe(3);
    });

    test('grid.detectAll(): radius 0 return empty ', () => {
        expect(detectAll(grid, [1,1], 0)).toEqual([]);
    });

    test('grid.detectAll(): radius 0 return empty ', () => {
        expect(detectAll(grid, [1,1], 0)).toEqual([]);
    });

    test('grid.detectAll(): return a neighbour inside radius ', () => {
        const ann = worldController.generations.newCreature([2, 2], true, genomePlant);
        //console.log("ann\n\n", ann.position, ann._genus);
        expect(detectAll(grid, [1,1], 2)).toEqual([{distance: 1, position: [2,2], genus: "plant"}]);
    });
    
    test('grid.detectAll(): return empty if d > radius ', () => {
        const ann = worldController.generations.newCreature([3, 3], true);
        expect(detectAll(grid, [0,0], 1)).toEqual([]);
    });
    
    test('grid.detectAll(): return array of DetectedCreatures inside radius ', () => {
        const ann = worldController.generations.newCreature([2, 2],  true,genomePlant);
        const bob = worldController.generations.newCreature([2, 3],  true,genomeAttackPlant);
        //console.log(grid.debugPrintGridCreatures());
        //expect(detectAll(grid, [1,1], 0)).toEqual([]);
        //console.log("joeAttac\n\n", bob);
        expect(detectAll(grid, [1,1], 1)).toEqual([
            {distance: 1, position: [2,2], genus: "plant"},
        ]);
        //console.log("xxxxx\n\n", detectAll(grid, [1, 1], 2));
        expect(detectAll(grid, [1,1], 2)).toEqual([
            {distance: 1, position: [2,2], genus: 'plant'},
            {distance: 2, position: [2,3], genus: 'animal_small_still'}
        ]);
    });

    test('grid.detectAll(): big radius is safe ', () => {
        const ann = worldController.generations.newCreature([2, 2], true, genomeAttackPlant);
        const bob = worldController.generations.newCreature([2, 3], true, genomeAttackPlant);
        //console.log(grid.debugPrintGridCreatures());
        expect(detectAll(grid, [1,1], 1000)).toEqual([
            {distance: 1, position: [2,2], genus: "animal_small_still"},
            {distance: 2, position: [2,3], genus: "animal_small_still"}
        ]);
    });

    test('grid.detectAll(): negative radius is safe ', () => {
        const ann = worldController.generations.newCreature([2, 2], true, genomeAttackPlant);
        const bob = worldController.generations.newCreature([2, 3], true, genomeAttackPlant);
        //console.log(grid.debugPrintGridCreatures());
        expect(detectAll(grid, [1,1], -1000)).toEqual([
            {distance: 1, position: [2,2], genus: "animal_small_still"},
            {distance: 2, position: [2,3], genus: "animal_small_still"}
        ]);
    });


    test('grid.detectAll(): origin at grid limit ', () => {
        const ann = worldController.generations.newCreature([2, 2], true, genomePlant);
        const bob = worldController.generations.newCreature([2, 3], true, genomePlant);
        expect(detectAll(grid, [0,0], 3)).toEqual([
            {distance: 2, position: [2,2], genus: "plant"},
            {distance: 3, position: [2,3], genus: "plant"}
        ]);
        expect(detectAll(grid, [4,4], 3)).toEqual([
            {distance: 2, position: [2,2], genus: "plant"},
            {distance: 2, position: [2,3], genus: "plant"}
        ]);
    });
    test('the last row and column of the world are searched', () => {
        worldController.generations.newCreature([4, 2], true, genomePlant);
        worldController.generations.newCreature([2, 4], true, genomePlant);
        worldController.generations.newCreature([4, 4], true, genomePlant);
        expect(detectAll(grid, [3, 3], 1)).toEqual([
            {distance: 1, position: [2,4], genus: "plant"},
            {distance: 1, position: [4,2], genus: "plant"},
            {distance: 1, position: [4,4], genus: "plant"},
        ]);
        expect(detectClosest(grid, [3, 2], 1)).toEqual({distance: 1, position: [4,2], genus: "plant"});
        expect(detectClosest(grid, [2, 3], 1)).toEqual({distance: 1, position: [2,4], genus: "plant"});
        expect(detectClosest(grid, [4, 3], 3, "plant")).toEqual({distance: 1, position: [4,4], genus: "plant"});
    });

    test('grid.detectAll(): big grid ', () => {
        const simulationData : SimulationData = TEST_SIMULATION_DATA;
        // no mutation
        simulationData.worldGenerationsData.mutationProbability = 0;
        simulationData.worldGenerationsData.deletionRatio = 0;
        simulationData.worldGenerationsData.geneInsertionDeletionProbability = 0;
        simulationData.worldObjects = [];
        simulationData.worldControllerData.size = 1000;
        simulationData.worldGenerationsData.initialPopulation = 3;
        worldController = new WorldController(simulationData);
        grid = worldController.generations.grid;
        //console.log("big grid size: ", grid.size);
        worldController.generations.newCreature([902, 902], true, genomePlant);
        //console.log(grid.cell(902, 902));
        expect(detectAll(grid, [900, 900], 12)).toEqual([
            {distance: 2, position: [902,902], genus: "plant"},
        ]);
    });

    test('grid.detectClosest(): returns closest creature ', () => {
        const ann = worldController.generations.newCreature([0, 0], true, genomePlant);
        const bob = worldController.generations.newCreature([1, 1], true, genomePlant);
        const cris = worldController.generations.newCreature([2, 2], true, genomePlant);
        const dani = worldController.generations.newCreature([3, 3], true, genomePlant);
        //console.log(grid.debugPrintGridCreatures());
        expect(detectClosest(grid, [0, 0], 3)).toEqual(
            {distance: 1, position: [1,1], genus: "plant"},
        );
    });
    test('grid.detectClosest(): returns closest plant 2/6/24 ', () => {
        let joeAttackPlantAt00 = worldController.generations.newCreature([0, 0], true, genomeAttackPlant);
        let joeAttackPlantAt11 = worldController.generations.newCreature([1, 1], true, genomeAttackPlant);
        let joePlantAt22 = worldController.generations.newCreature([2, 2], true, genomePlant);
        let joePlantAt33 = worldController.generations.newCreature([3, 3], true, genomePlant);
        //console.log("2/6/24\n");
        //console.log(detectAll(grid, [0,0], 3))
        //const creatures = detectAll(grid, [0,0], 3).filter(creat => creat.genus === "plant");
        //console.log(creatures);
        //const selected = creatures.reduce((closest, creature) => {
        //    // console.log("reduce creature", creature);
        //    return ((closest.distance < creature.distance ) ? creature : closest);
        //});
        //console.log(selected);
        //console.log(grid.debugPrintGridCreatures());
        expect(detectClosest(grid, [0, 0], 3, "plant")).toEqual(
            {distance: 2, position: [2,2], genus: "plant"},
        );
    });
    test('grid.detectClosest(): returns closest creature for a given genus ', () => {
        let joePlant = worldController.generations.newCreature([1, 0], true, genomePlant);
        let joeAttackPlant = worldController.generations.newCreature([2, 0], true, genomeAttackPlant);
        let joeAttackPlant2 = worldController.generations.newCreature([3, 0], true, genomeAttackPlant);
        //console.log(grid.debugPrintGridCreatures());
        //console.log("eeeeeee\n\n", joePlant.position, joeMove.position, joeAttack.position);
        //console.log("yyyyyy\n\n", detectAll(grid, [2,0], 3));
        //console.log("yyyyyy\n\n", detectClosest(grid, [2,0], 3));
        //console.log("xxxxxxx\n\n", detectClosest(grid, [2,0], 3, "animal_small_still"));
        expect(detectClosest(grid, [2, 0], 3, "plant")).toEqual(
            {distance: 1, position: [1,0], genus: "plant"},
        );
        expect(detectClosest(grid, [2, 0], 3, "animal_small_still")).toEqual(
            {distance: 1, position: [3,0], genus: "animal_small_still"},
        );
    });

    test('grid.detectClosest(): no creatures for given genus ', () => {
        let joePlant = worldController.generations.newCreature([1, 0], true, genomePlant);
        let joeAttackPlant = worldController.generations.newCreature([2, 0], true, genomeAttackPlant);
        //console.log(grid.debugPrintGridCreatures());
        //console.log("eeeeeee\n\n", joePlant.position, joeMove.position, joeAttack.position);
        //console.log("yyyyyy\n\n", detectAll(grid, [2,0], 3));
        //console.log("yyyyyy\n\n", detectClosest(grid, [2,0], 3));
        //console.log("xxxxxxx\n\n", detectClosest(grid, [2,0], 3, "animal_small_still"));
        expect(detectClosest(grid, [2, 0], 3, "animal_small_still")).toBeNull();
    });

    // the previous detectClosest: every creature around, then the last one with the minimum distance
    function detectClosestReference(origin: [number, number], radius: number, genus?: Genus): DetectedCreature | null {
        const creatures = detectAll(grid, origin, radius).filter(creat => genus === undefined || creat.genus === genus);
        if (creatures.length === 0) return null;
        return creatures.reduce((closest, creature) => (closest.distance < creature.distance) ? closest : creature);
    }

    test('grid.detectClosest(): same result as searching every creature around', () => {
        const simulationData : SimulationData = TEST_SIMULATION_DATA;
        simulationData.worldObjects = [];
        simulationData.worldControllerData.size = 30;
        simulationData.worldGenerationsData.initialPopulation = 0;
        const genomes = [genomePlant, genomeAttackPlant];
        const genera: (Genus | undefined)[] = [undefined, "plant", "animal_small_still"];

        for (const density of [0.01, 0.05, 0.3, 0.8]) {
            worldController = new WorldController(simulationData);
            grid = worldController.generations.grid;
            for (let x = 0; x < grid.size; x++) {
                for (let y = 0; y < grid.size; y++) {
                    if (Math.random() < density) {
                        worldController.generations.newCreature([x, y], true, genomes[Math.floor(Math.random() * genomes.length)]);
                    }
                }
            }
            for (let n = 0; n < 300; n++) {
                const origin: [number, number] = [Math.floor(Math.random() * grid.size), Math.floor(Math.random() * grid.size)];
                const radius = [0, 1, 3, 10, 40][n % 5];
                const genus = genera[Math.floor(n / 5) % genera.length];
                expect(detectClosest(grid, origin, radius, genus)).toEqual(detectClosestReference(origin, radius, genus));
            }
        }
    });


})


