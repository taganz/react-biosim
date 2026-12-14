import Creature from "@/simulation/creature/Creature";
import WorldController from "@/simulation/world/WorldController";
import { SimulationData } from "@/simulation/SimulationData";
import { TEST_SIMULATION_DATA } from "./support/testSimulationData";
import Genome from "@/simulation/creature/brain/Genome";
import CreatureGenus, { GenusKind as Genus } from "@/simulation/creature/CreatureGenus";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { GridPosition } from "@/simulation/world/grid/Grid";
import CreatureSensors from "@/simulation/creature/brain/CreatureSensors";

// which neighbour an attack genus eats, and where a child is born
describe('attack and reproduction', () => {

    let worldController : WorldController;

    beforeEach(() => {
        jest.spyOn(console, "log").mockImplementation(() => {});
        const simulationData : SimulationData = {
            ...TEST_SIMULATION_DATA,
            worldObjects: [],
            // the child only in the 8 cells around (20 % of 5 cells), so that surround() leaves no free cell
            worldControllerData: { ...TEST_SIMULATION_DATA.worldControllerData, size: 5, REPRODUCTION_OFFSPRING_MAX_DISTANCE_PERCENT: 20 },
            worldGenerationsData: { ...TEST_SIMULATION_DATA.worldGenerationsData, initialPopulation: 0, metabolismEnabled: true },
        };
        worldController = new WorldController(simulationData);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    function spawn(genus: Genus, position: GridPosition) : Creature {
        const genome = new Genome([CreatureGenus.mainGeneForGenus(worldController.generations, genus)]);
        const creature = worldController.generations.newCreature(position, true, genome);
        expect(creature.trophicLevel).toBe(genus === "plant" ? "plant" : "animal_small");
        return creature;
    }

    // fills the 8 cells around (2, 2) with the genus given for each, null leaves the cell empty
    function surround(genusAt: (position: GridPosition) => Genus | null) {
        for (let x = 1; x <= 3; x++) {
            for (let y = 1; y <= 3; y++) {
                if (x == 2 && y == 2) continue;
                const genus = genusAt([x, y]);
                if (genus) spawn(genus, [x, y]);
            }
        }
    }

    test('a newborn animal has enough mass to attack with the default settings', () => {
        const attacker = spawn("animal", [2, 2]);
        expect(attacker.mass).toBe(attacker.massAtBirth);
        spawn("plant", [3, 2]);

        attacker.attack(1, attacker.findPreyDirection());

        expect(attacker.killCount).toBe(1);
        expect(attacker.mass).toBeGreaterThan(attacker.massAtBirth);
        // a plant is counted as food from plants
        expect(attacker.waterFromPlants).toBeGreaterThan(0);
        expect(attacker.waterFromAnimals).toBe(0);
        expect(attacker.plantKillCount).toBe(1);
        expect(attacker.animalKillCount).toBe(0);
    });

    test('there is no minimum mass to attack', () => {
        const attacker = spawn("animal", [2, 2]);
        attacker._mass._mass = attacker.massAtBirth / 2;
        const prey = spawn("plant", [3, 2]);
        prey._mass._mass = attacker.mass / 4;

        attacker.attack(1, attacker.findPreyDirection());

        expect(attacker.killCount).toBe(1);
        expect(prey.deathCause).toBe("attacked");
    });

    test('the attacker eats before paying the cost: a light one survives the bite', () => {
        worldController.simData.worldControllerData.ATTACK_COST_PER_MASS = 0.5;
        const attacker = spawn("animal", [2, 2]);
        attacker._mass._mass = 0.5;     // the attack costs 1
        const prey = spawn("plant", [3, 2]);
        prey._mass._mass = 0.2;

        attacker.attack(1, attacker.findPreyDirection());

        expect(prey.deathCause).toBe("attacked");
        expect(attacker.killCount).toBe(1);
        expect(attacker.isAlive).toBe(false);
        expect(attacker.deathCause).toBe("basalConsumption");
        expect(attacker._mass.totalAttacking).toBeCloseTo(0.7);
    });

    test('a bite takes only what the attacker lacks to reach its maximum mass', () => {
        worldController.simData.worldControllerData.ATTACK_COST_PER_MASS = 0.1;
        const attacker = spawn("animal", [2, 2]);
        const maxMass = attacker._mass._maxMass;
        attacker._mass._mass = maxMass - 0.3;
        const prey = spawn("plant", [3, 2]);
        prey._mass._mass = 1;

        attacker.attack(1, attacker.findPreyDirection());

        // efficiency 1 in the test data: it takes 0.3, eats up to its maximum and then pays the cost
        expect(prey.isAlive).toBe(true);
        expect(prey.mass).toBeCloseTo(0.7);
        expect(prey._mass.takenByPredator).toBeCloseTo(0.3);
        expect(attacker.mass).toBeCloseTo(maxMass - 0.1 * attacker.massAtBirth);
        expect(attacker.plantBiteCount).toBe(1);
        expect(attacker.killCount).toBe(0);
    });

    test('an attacker at its maximum mass takes nothing and pays the cost', () => {
        const attacker = spawn("animal", [2, 2]);
        const maxMass = attacker._mass._maxMass;
        attacker._mass._mass = maxMass;
        const prey = spawn("plant", [3, 2]);
        const preyMass = prey.mass;

        attacker.attack(1, attacker.findPreyDirection());

        expect(prey.isAlive).toBe(true);
        expect(prey.mass).toBe(preyMass);
        expect(attacker.plantBiteCount).toBe(0);
        expect(attacker.mass).toBeLessThan(maxMass);
        expect(attacker.attackCount).toBe(1);
    });

    test('without enough mass moving is not a try: no mass is lost', () => {
        const data = worldController.simData.worldControllerData;
        data.MOVE_COST_PER_MASS = 0.8;
        data.MOVE_MULTIPLE_MASS_AT_BIRTH = 2;
        const creature = spawn("animal", [2, 2]);
        expect(creature.hasEnoughMassToMove()).toBe(false);
        const before = creature.mass;

        expect((creature as any).move(1, 0)).toBe(false);

        expect(creature.mass).toBe(before);
        expect(creature.position).toEqual([2, 2]);
    });

    test('with enough mass moving pays the move cost', () => {
        const data = worldController.simData.worldControllerData;
        data.MOVE_COST_PER_MASS = 0.8;
        data.MOVE_MULTIPLE_MASS_AT_BIRTH = 0;
        const creature = spawn("animal", [2, 2]);
        const before = creature.mass;

        expect((creature as any).move(1, 0)).toBe(true);

        expect(creature.position).toEqual([3, 2]);
        expect(creature.mass).toBeCloseTo(before - creature.massAtBirth * 0.8);
    });

    test('a blocked move pays the cost too', () => {
        const data = worldController.simData.worldControllerData;
        data.MOVE_COST_PER_MASS = 0.8;
        data.MOVE_MULTIPLE_MASS_AT_BIRTH = 0;
        const creature = spawn("animal", [2, 2]);
        spawn("animal", [3, 2]);
        const before = creature.mass;

        expect((creature as any).move(1, 0)).toBe(false);

        expect(creature.position).toEqual([2, 2]);
        expect(creature.mass).toBeCloseTo(before - creature.massAtBirth * 0.8);
    });

    test('moving never leaves a creature without mass', () => {
        const data = worldController.simData.worldControllerData;
        data.MOVE_COST_PER_MASS = 0.8;
        data.MOVE_MULTIPLE_MASS_AT_BIRTH = 0;
        const creature = spawn("animal", [2, 2]);
        // above the cost alone would let it move, but the move would take all its mass
        creature._mass._mass = creature.massAtBirth * 0.7;

        expect(creature.hasEnoughMassToMove()).toBe(false);
        expect((creature as any).move(1, 0)).toBe(false);
        expect(creature.mass).toBeCloseTo(creature.massAtBirth * 0.7);
    });

    test('the attack picks a neighbour that can be eaten, not the first one found', () => {
        const attacker = spawn("animal", [2, 2]);
        spawn("animal", [2, 1]);
        spawn("animal", [2, 3]);
        spawn("animal", [1, 2]);
        spawn("plant", [3, 2]);

        for (let i = 0; i < 10; i++) {
            expect(attacker.findPreyDirection()).toBe("E");
        }
    });

    test('there is no target when no neighbour can be eaten', () => {
        const attacker = spawn("animal", [2, 2]);
        spawn("animal", [2, 1]);
        const heavyPlant = spawn("plant", [3, 2]);
        heavyPlant._mass._mass = attacker.mass;      // more than mass / ATTACK_MIN_PREY_MASS_FACTOR

        expect(attacker.findPreyDirection()).toBeNull();
    });

    // same genus as spawn(genus), but another genome and so another species
    function spawnOtherSpecies(genus: Genus, position: GridPosition) : Creature {
        const gene = CreatureGenus.mainGeneForGenus(worldController.generations, genus);
        const creature = worldController.generations.newCreature(position, true, new Genome([gene, gene]));
        expect(creature.trophicLevel).toBe(genus === "plant" ? "plant" : "animal_small");
        return creature;
    }

    test('another species of the same trophic level cannot be eaten', () => {
        const attacker = spawn("animal", [2, 2]);
        const other = spawnOtherSpecies("animal", [3, 2]);
        other._mass._mass = attacker.mass / 4;

        expect(attacker.findPreyDirection()).toBeNull();
    });

    describe('with large animals (BirthMass enabled)', () => {
        beforeEach(() => {
            const data = worldController.simData;
            worldController = new WorldController({
                ...data,
                worldGenerationsData: { ...data.worldGenerationsData, enabledActions: [...data.worldGenerationsData.enabledActions, "BirthMass"] },
            });
        });

        // an animal with a BirthMass gene of this weight: 4 is ×4 the birth mass with the default range
        function spawnAnimal(birthMassWeight: number, position: GridPosition): Creature {
            const genes = [CreatureGenus.mainGeneForGenus(worldController.generations, "animal"), Genome.connectionToGene({
                sourceType: NeuronType.SENSOR, sourceId: 0, sinkType: NeuronType.ACTION,
                sinkId: worldController.generations.actions.actionNameToId("BirthMass"), weight: birthMassWeight,
            })];
            return worldController.generations.newCreature(position, true, new Genome(genes));
        }

        test('a large animal eats a small one, and counts it as an animal', () => {
            const large = spawnAnimal(3.9, [2, 2]);
            const small = spawnAnimal(0, [3, 2]);
            expect(large.trophicLevel).toBe("animal_large");
            expect(small.trophicLevel).toBe("animal_small");

            large.attack(1, large.findPreyDirection());

            expect(small.deathCause).toBe("attacked");
            expect(large.animalKillCount).toBe(1);
            expect(large.waterFromAnimals).toBeGreaterThan(0);
            expect(large.plantKillCount).toBe(0);
        });

        test('a large animal does not eat plants', () => {
            const large = spawnAnimal(3.9, [2, 2]);
            const plant = spawn("plant", [3, 2]);
            plant._mass._mass = large.mass / 10;

            expect(large.findPreyDirection()).toBeNull();
        });

        test('a small animal does not eat a large one, however light', () => {
            const small = spawnAnimal(0, [2, 2]);
            const large = spawnAnimal(3.9, [3, 2]);
            large._mass._mass = small.mass / 10;

            expect(small.findPreyDirection()).toBeNull();
        });

        test('a large animal does not eat another large one', () => {
            const large = spawnAnimal(3.9, [2, 2]);
            const other = spawnAnimal(3, [3, 2]);
            other._mass._mass = large.mass / 10;

            expect(other.trophicLevel).toBe("animal_large");
            expect(large.findPreyDirection()).toBeNull();
        });
    });

    test('a plant never eats', () => {
        const plant = spawn("plant", [2, 2]);
        const attacker = spawn("animal", [3, 2]);
        attacker._mass._mass = 0.1;

        expect(plant.findPreyDirection()).toBeNull();
    });

    test('without enough mass reproduction is not a try: no mass is lost', () => {
        const parent = spawn("animal", [2, 2]);
        const before = parent.mass;

        parent.reproduce(1);

        expect(parent.mass).toBe(before);
    });

    test('with a larger distance the child is born in the farthest free ring', () => {
        worldController.simData.worldControllerData.REPRODUCTION_OFFSPRING_MAX_DISTANCE_PERCENT = 40;   // 2 cells
        const parent = spawn("animal", [2, 2]);
        surround(() => "plant");             // the ring at distance 1 is full of prey
        parent._mass._mass = parent._mass._maxMass;

        parent.reproduce(1);

        expect(parent.childrenCount).toBe(1);
        expect(parent.killCount).toBe(0);
        const child = worldController.generations.currentCreatures.find((c) => c.parentId === parent.id)!;
        // in a world of 5 cells, the ring at distance 2 from (2, 2) is the border
        expect(Math.max(Math.abs(child.position[0] - 2), Math.abs(child.position[1] - 2))).toBe(2);
    });

    test('with no free cell no child is born, no neighbour is eaten and the try costs mass', () => {
        const parent = spawn("animal", [2, 2]);
        surround(() => "animal");
        // a plant under the animal of (3, 3): the cell has no room for an animal
        const prey = spawn("plant", [3, 3]);
        parent._mass._mass = parent._mass._maxMass;
        const before = parent.mass;

        parent.reproduce(1);

        const consumed = parent.massAtBirth * worldController.simData.worldControllerData.REPRODUCTION_COST_PER_MASS_TRY;
        expect(parent.mass).toBeCloseTo(before - consumed);
        expect(parent.childrenCount).toBe(0);
        expect(parent.killCount).toBe(0);
        expect(prey.isAlive).toBe(true);
    });

    // a cell holds a plant and an animal (see GridCell)
    describe('shared cells', () => {
        test('an animal moves onto a plant, and another animal blocks it', () => {
            const animal = spawn("animal", [2, 2]);
            const plant = spawn("plant", [3, 2]);
            animal._mass._mass = animal._mass._maxMass;
            expect(animal["move"](1, 0)).toBe(true);
            expect(animal.position).toEqual([3, 2]);
            const cell = worldController.grid.cell(3, 2);
            expect(cell.animal).toBe(animal);
            expect(cell.plant).toBe(plant);
            expect(worldController.grid.cell(2, 2).animal).toBeNull();

            spawn("animal", [4, 2]);
            animal._mass._mass = animal._mass._maxMass;
            expect(animal["move"](1, 0)).toBe(false);
            expect(animal.position).toEqual([3, 2]);
        });

        test('a plant and an animal can be born on the same cell, two of a kind cannot', () => {
            const plant = spawn("plant", [1, 1]);
            const animal = spawn("animal", [1, 1]);
            const grid = worldController.grid;
            expect(grid.cell(1, 1).plant).toBe(plant);
            expect(grid.cell(1, 1).animal).toBe(animal);
            expect(grid.hasRoom(1, 1, true)).toBe(false);
            expect(grid.hasRoom(1, 1, false)).toBe(false);
            expect(grid.isTileEmpty(1, 1)).toBe(false);
            expect(grid.occupant(1, 1)).toBe(animal);
            expect(grid.creatureCount()).toBe(2);
        });

        test('an animal eats first the plant of its own cell', () => {
            const animal = spawn("animal", [2, 2]);
            const under = spawn("plant", [2, 2]);
            const beside = spawn("plant", [3, 2]);
            expect(animal.findPreyDirection()).toBe("here");
            const before = under.mass;
            animal.attack(1, animal.findPreyDirection());
            expect(under.mass).toBeLessThan(before);
            expect(beside.mass).toBe(beside.massAtBirth);
            expect(animal.plantBiteCount).toBe(1);
        });

        test('the prey sensors see the plant of its own cell at distance 0', () => {
            const animal = spawn("animal", [2, 2]);
            spawn("plant", [4, 4]);
            spawn("plant", [2, 2]);
            const prey = CreatureSensors.searchPrey(animal);
            expect(prey?.distance).toBe(0);
            expect(prey?.position).toEqual([2, 2]);
        });

        test('a plant does not block the touch of an animal, an animal does', () => {
            const animal = spawn("animal", [2, 2]);
            spawn("plant", [3, 2]);
            spawn("animal", [1, 2]);
            const sensors = worldController.generations.sensors;
            const ids = ["TouchEast", "TouchWest"].map((name) => sensors.enabledSensors.indexOf(name as never));
            const values: number[] = [];
            sensors.writeOutputs(animal, ids, values);
            expect(values[ids[0]]).toBe(0);
            expect(values[ids[1]]).toBe(1);
        });

        test("an animal's child can be born on a plant", () => {
            const parent = spawn("animal", [2, 2]);
            surround(([x, y]) => (x == 3 && y == 3) ? "plant" : "animal");
            parent._mass._mass = parent._mass._maxMass;
            parent.mutates = false;   // a mutation could make the child a plant
            parent.reproduce(1);
            expect(parent.childrenCount).toBe(1);
            expect(worldController.grid.cell(3, 3).animal?.parentId).toBe(parent.id);
            expect(worldController.grid.cell(3, 3).plant?.isAlive).toBe(true);
        });
    });
});
