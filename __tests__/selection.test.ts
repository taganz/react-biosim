// WORKING FILE

import ReproductionSelection from "@/simulation/generations/selection/ReproductionSelection";
import InsideReproductionAreaSelection from "@/simulation/generations/selection/InsideReproductionAreaSelection";
import GreatestDistanceSelection from "@/simulation/generations/selection/GreatestDistanceSelection";
import { selectionMethodFormatter } from "@/simulation/generations/selection/selectionMethodFormatter";
import GreatestMassSelection
 from "@/simulation/generations/selection/GreatestMassSelection";
import PlantMassEatenSelection from "@/simulation/generations/selection/PlantMassEatenSelection";
import AnimalMassEatenSelection from "@/simulation/generations/selection/AnimalMassEatenSelection";
import AliveSelection from "@/simulation/generations/selection/AliveSelection";
import GeneTraitSelection, { geneTraitSettings } from "@/simulation/generations/selection/GeneTraitSelection";
import { isSelectionAllowed } from "@/simulation/generations/selection/selectionMethodOptions";
import PreyCaughtSelection from "@/simulation/generations/selection/PreyCaughtSelection";
export type SavedPopulationStrategy = string;

/* https://jestjs.io/docs/expect  */

describe('selection methods', () => {

        
        //const worldControllerData = testWorldControllerData;
        //const worldGenerationsData = testWorldGenerationsData
        //const worldController = new WorldController(testWorldControllerData, testWorldGenerationsData);
        //const generations = new Generations(worldController, worldGenerationsData, worldController.grid);
        //const joe = new Creature(generations, [3, 3]);
        //const arrayOfGene = [...new Array(4)].map(() => Genome.generateRandomGene());
        //const genome = new Genome(arrayOfGene);
        

        test('selectionMethodFormatter serialize all methods ', () => {
                const iras = new InsideReproductionAreaSelection();
                const rs = new ReproductionSelection();
                const gds = new GreatestDistanceSelection();
                const gms = new GreatestMassSelection();
                expect(selectionMethodFormatter.serialize(iras)).toEqual("InsideReproductionAreaSelection");
                expect(selectionMethodFormatter.serialize(rs)).toEqual("ReproductionSelection");
                expect(selectionMethodFormatter.serialize(gds)).toEqual("GreatestDistanceSelection");
                expect(selectionMethodFormatter.serialize(gms)).toEqual("GreatestMassSelection");
        });
        test('populationStrategyFormatter deserialize all strategiess', () => {
                const iras = new InsideReproductionAreaSelection();
                const rs = new ReproductionSelection();
                const gds = new GreatestDistanceSelection();
                const gms = new GreatestMassSelection();
                expect(selectionMethodFormatter.deserialize("InsideReproductionAreaSelection")).toEqual(iras);
                expect(selectionMethodFormatter.deserialize("ReproductionSelection")).toEqual(rs);
                expect(selectionMethodFormatter.deserialize("GreatestDistanceSelection")).toEqual(gds);
                expect(selectionMethodFormatter.deserialize("GreatestMassSelection")).toEqual(gms);
        });
        describe('GreatestDistanceSelection', () => {
                const generationsWith = (creatures: { id: number, distanceCovered: number, isAlive: boolean }[], share = 0.05) => ({
                        worldController: { simData: { constants: { GREATEST_DISTANCE_SELECTION_TOP_SURVIVORS: share } } },
                        selectableCreatures: creatures,
                } as any);
                const creaturesWith = (distances: number[], alive = true) =>
                        distances.map((distanceCovered, id) => ({ id, distanceCovered, isAlive: alive }));

                test('keeps the share of living creatures that travelled furthest', () => {
                        const creatures = creaturesWith([...new Array(40)].map((_, i) => i));
                        const result = new GreatestDistanceSelection().getSurvivors(generationsWith(creatures));
                        expect(result.survivors.map((c: any) => c.distanceCovered)).toEqual([39, 38]);
                        expect(result.fitnessMaxValue).toBe(39);
                });
                test('leaves out dead creatures', () => {
                        const creatures = [...creaturesWith([5, 4]), ...creaturesWith([100], false)];
                        const result = new GreatestDistanceSelection().getSurvivors(generationsWith(creatures, 0.5));
                        expect(result.survivors.map((c: any) => c.distanceCovered)).toEqual([5]);
                        expect(result.fitnessMaxValue).toBe(5);
                });
                test('keeps at least one survivor in a small population', () => {
                        const result = new GreatestDistanceSelection().getSurvivors(generationsWith(creaturesWith([1, 3, 2])));
                        expect(result.survivors.map((c: any) => c.distanceCovered)).toEqual([3]);
                });
                test('returns no survivors and 0 with no living creatures', () => {
                        const result = new GreatestDistanceSelection().getSurvivors(generationsWith(creaturesWith([7], false)));
                        expect(result.survivors).toEqual([]);
                        expect(result.fitnessMaxValue).toBe(0);
                });
                test('breaks ties at random and keeps the list order', () => {
                        const creatures = creaturesWith(new Array(1000).fill(0));
                        const result = new GreatestDistanceSelection().getSurvivors(generationsWith(creatures));
                        const ids = result.survivors.map((c: any) => c.id);
                        expect(ids.length).toBe(50);
                        // not the first 50 of the list
                        expect(ids.some((id: number) => id >= 50)).toBe(true);
                        expect(creatures.map((c) => c.id)).toEqual([...new Array(1000).keys()]);
                });
        });
        test('GreatestMassSelection returns no survivors when there are no herbivores', () => {
                const generations = {
                        worldController: { simData: { constants: { SELECTION_TOP_SURVIVORS: 0.05 } } },
                        selectableCreatures: [...new Array(40)].map(() => ({ _genus: "plant", mass: 1 })),
                        currentGen: 2,
                } as any;
                const result = new GreatestMassSelection().getSurvivors(generations);
                expect(result.survivors).toEqual([]);
                expect(result.fitnessMaxValue).toBe(0);
        });
        test('AliveSelection keeps every living creature, wherever it is', () => {
                const creatures = [...new Array(10)].map((_, id) => ({ id, isAlive: id % 3 !== 0 }));
                const generations = { selectableCreatures: creatures, startCount: 10, currentGen: 2 } as any;
                const result = new AliveSelection().getSurvivors(generations);
                // 0, 3, 6 and 9 are dead
                expect(result.survivors.map((c: any) => c.id)).toEqual([1, 2, 4, 5, 7, 8]);
                expect(result.fitnessMaxValue).toBe(60);
                expect(selectionMethodFormatter.serialize(new AliveSelection())).toEqual("AliveSelection");
                expect(selectionMethodFormatter.deserialize("AliveSelection")).toEqual(new AliveSelection());
                expect(isSelectionAllowed("AliveSelection", true)).toBe(true);
        });
        describe('GeneTraitSelection', () => {
                const generationsWith = (creatures: object[], constants: object) => ({
                        worldController: { simData: { constants: { SELECTION_TOP_SURVIVORS: 0.2, ...constants } } },
                        selectableCreatures: creatures,
                } as any);
                const creaturesWith = (stamina: number[]) => stamina.map((value, id) => ({
                        id, isAlive: id !== 9, massAtBirth: 10 - id,
                        brain: { stamina: value, detectRadius: id, oscillatorPeriod: 63 },
                }));
                const stamina = [0.5, 0.9, 0.1, 0.7, 0.3, 0.2, 0.6, 0.4, 0.8, 1];

                test('keeps the living creatures with the highest stamina', () => {
                        const selection = new GeneTraitSelection();
                        const result = selection.getSurvivors(generationsWith(creaturesWith(stamina), { SELECTION_GENE_TRAIT: "Stamina" }));
                        // 9 has the highest, but it is dead; 20% of 10 creatures is 2
                        expect(result.survivors.map((c: any) => c.id)).toEqual([1, 8]);
                        expect(result.fitnessMaxValue).toBe(0.9);
                        expect(selection.fitnessValueName).toBe("Stamina");
                });
                test('keeps the lowest values with the lowest order', () => {
                        const selection = new GeneTraitSelection();
                        const result = selection.getSurvivors(generationsWith(creaturesWith(stamina),
                                { SELECTION_GENE_TRAIT: "BirthMass", SELECTION_GENE_TRAIT_ORDER: "lowest" }));
                        // mass at birth is 10 - id; 9, the lightest, is dead
                        expect(result.survivors.map((c: any) => c.id)).toEqual([8, 7]);
                        expect(result.fitnessMaxValue).toBe(2);
                        expect(selection.controlBarFitness).toEqual({ label: "Mass at birth", unit: "" });
                        const radius = selection.getSurvivors(generationsWith(creaturesWith(stamina), { SELECTION_GENE_TRAIT: "DetectRadius" }));
                        expect(radius.survivors.map((c: any) => c.id)).toEqual([8, 7]);
                        expect(selection.fitnessValueName).toBe("Detect radius (cells)");
                });
                test('ties are broken at random, and at least one creature survives', () => {
                        const result = new GeneTraitSelection().getSurvivors(generationsWith(creaturesWith([1, 1, 1]),
                                { SELECTION_GENE_TRAIT: "OscillatorPeriod" }));
                        expect(result.survivors.length).toBe(1);
                        expect(result.fitnessMaxValue).toBe(63);
                        const none = new GeneTraitSelection().getSurvivors(generationsWith([], {}));
                        expect(none).toEqual({ survivors: [], fitnessMaxValue: 0 });
                });
                test('settings missing or invalid take the defaults', () => {
                        expect(geneTraitSettings(undefined)).toEqual({ trait: "Stamina", order: "highest" });
                        expect(geneTraitSettings({ SELECTION_GENE_TRAIT: "Nope", SELECTION_GENE_TRAIT_ORDER: "up" }))
                                .toEqual({ trait: "Stamina", order: "highest" });
                        expect(selectionMethodFormatter.deserialize("GeneTraitSelection")).toEqual(new GeneTraitSelection());
                        expect(isSelectionAllowed("GeneTraitSelection", true)).toBe(true);
                });
        });
        test('AliveSelection with no creature at the start', () => {
                const generations = { selectableCreatures: [], startCount: 0, currentGen: 2 } as any;
                const result = new AliveSelection().getSurvivors(generations);
                expect(result.survivors).toEqual([]);
                expect(result.fitnessMaxValue).toBe(0);
        });
        test('PlantMassEatenSelection keeps the living creatures that ate the most plant mass', () => {
                const eaten = [0, 5, 0, 9, 2, 7, 0, 1, 3, 4];
                const creatures = eaten.map((waterFromPlants, id) => ({ id, waterFromPlants, isAlive: id !== 3 }));
                const generations = {
                        worldController: { simData: { constants: { SELECTION_TOP_SURVIVORS: 0.2 } } },
                        selectableCreatures: creatures,
                        currentGen: 2,
                } as any;
                const result = new PlantMassEatenSelection().getSurvivors(generations);
                // 9 is dead; 20% of 10 creatures is 2
                expect(result.survivors.map((c: any) => c.id)).toEqual([5, 1]);
                expect(result.fitnessMaxValue).toBe(7);
                expect(selectionMethodFormatter.deserialize("PlantMassEatenSelection")).toEqual(new PlantMassEatenSelection());
        });
        test('PlantMassEatenSelection returns no survivors when no creature ate plants', () => {
                const generations = {
                        worldController: { simData: { constants: { SELECTION_TOP_SURVIVORS: 0.05 } } },
                        selectableCreatures: [...new Array(40)].map((_, id) => ({ id, waterFromPlants: 0, isAlive: true })),
                        currentGen: 2,
                } as any;
                const result = new PlantMassEatenSelection().getSurvivors(generations);
                expect(result.survivors).toEqual([]);
                expect(result.fitnessMaxValue).toBe(0);
        });
        test('AnimalMassEatenSelection keeps the living creatures that ate the most animal mass', () => {
                const eaten = [0, 5, 0, 9, 2, 7, 0, 1, 3, 4];
                // plant mass must not count
                const creatures = eaten.map((waterFromAnimals, id) => ({ id, waterFromAnimals, waterFromPlants: 100 - id, isAlive: id !== 3 }));
                const generations = {
                        worldController: { simData: { constants: { SELECTION_TOP_SURVIVORS: 0.2 } } },
                        selectableCreatures: creatures,
                        currentGen: 2,
                } as any;
                const result = new AnimalMassEatenSelection().getSurvivors(generations);
                expect(result.survivors.map((c: any) => c.id)).toEqual([5, 1]);
                expect(result.fitnessMaxValue).toBe(7);
                expect(selectionMethodFormatter.deserialize("AnimalMassEatenSelection")).toEqual(new AnimalMassEatenSelection());
        });
        test('AnimalMassEatenSelection returns no survivors when no creature ate animals', () => {
                const generations = {
                        worldController: { simData: { constants: { SELECTION_TOP_SURVIVORS: 0.05 } } },
                        selectableCreatures: [...new Array(40)].map((_, id) => ({ id, waterFromAnimals: 0, waterFromPlants: 3, isAlive: true })),
                        currentGen: 2,
                } as any;
                const result = new AnimalMassEatenSelection().getSurvivors(generations);
                expect(result.survivors).toEqual([]);
                expect(result.fitnessMaxValue).toBe(0);
        });
        describe('PreyCaughtSelection', () => {
                // hunters eat every creature that is not a hunter
                const hunter = (id: number, kills: number, position: [number, number], isAlive = true): any => ({
                        id, animalKillCount: kills, position, isAlive,
                        _attack: { canEat: (other: any) => other.isPrey },
                });
                const prey = (position: [number, number], isAlive = true) => ({ isPrey: true, position, isAlive });
                const generationsWith = (hunters: any[], preys: any[], share: number) => ({
                        worldController: { simData: { constants: { SELECTION_TOP_SURVIVORS: share } } },
                        selectableCreatures: hunters,
                        currentCreatures: [...hunters, ...preys],
                } as any);

                test('keeps the hunters that caught the most prey; the fitness is the prey caught by all', () => {
                        const hunters = [hunter(0, 2, [0, 0]), hunter(1, 5, [0, 0]), hunter(2, 0, [0, 0]),
                                hunter(3, 9, [0, 0], false), hunter(4, 3, [0, 0])];
                        const result = new PreyCaughtSelection().getSurvivors(generationsWith(hunters, [], 0.4));
                        // the dead hunter is not kept, but its kills count
                        expect(result.survivors.map((c: any) => c.id)).toEqual([1, 4]);
                        expect(result.fitnessMaxValue).toBe(19);
                        expect(selectionMethodFormatter.deserialize("PreyCaughtSelection")).toEqual(new PreyCaughtSelection());
                });
                test('breaks ties by the distance to the closest living prey', () => {
                        const hunters = [hunter(0, 0, [0, 0]), hunter(1, 0, [10, 10]), hunter(2, 0, [20, 0]), hunter(3, 1, [0, 30])];
                        // the dead prey next to hunter 0 does not count
                        const preys = [prey([12, 13]), prey([22, 2]), prey([1, 0], false)];
                        const result = new PreyCaughtSelection().getSurvivors(generationsWith(hunters, preys, 0.75));
                        expect(result.survivors.map((c: any) => c.id)).toEqual([3, 2, 1]);
                        expect(result.fitnessMaxValue).toBe(1);
                });
                test('keeps one hunter even when none caught anything and no prey is left', () => {
                        const hunters = [hunter(0, 0, [0, 0]), hunter(1, 0, [5, 5])];
                        const result = new PreyCaughtSelection().getSurvivors(generationsWith(hunters, [], 0.05));
                        expect(result.survivors).toHaveLength(1);
                        expect(result.fitnessMaxValue).toBe(0);
                });
        });
});




