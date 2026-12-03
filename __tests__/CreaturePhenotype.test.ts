import CreaturePhenothype, { GENUS_SHADES, MOBILITY_SHADES, MOBILITY_UNKNOWN_COLOR } from "@/simulation/creature/CreaturePhenothype";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { genusOfBrain } from "@/simulation/creature/genus";
import { ActionName } from "@/simulation/creature/brain/CreatureActions";
import Genome from "@/simulation/creature/brain/Genome";

const hueOf = (color: string): number => {
    const match = color.match(/^hsl\((\d+), \d+%, \d+%\)$/);
    if (!match) throw new Error(`not an hsl colour: ${color}`);
    return Number(match[1]);
};

// well spread hashes, plus the limits of the 32 bit range
const sampleHashes = (): number[] => {
    const hashes = [0, 0xFFFFFFFF];
    for (let gene = 0; gene < 5000; gene++) hashes.push(new Genome([gene]).getHash());
    return hashes;
};

describe('CreaturePhenotype', () => {
    test('green plants mode gives plants only green hues', () => {
        for (const hash of sampleHashes()) {
            const hue = hueOf(CreaturePhenothype.greenPlantsColorAssign("plant", hash));
            expect(hue).toBeGreaterThanOrEqual(95);
            expect(hue).toBeLessThanOrEqual(140);
        }
    });

    test.each(["animal_small_mobile", "animal_large_still", "unknown"] as const)(
        'green plants mode never gives green hues to %s',
        (genus) => {
            for (const hash of sampleHashes()) {
                const hue = hueOf(CreaturePhenothype.greenPlantsColorAssign(genus, hash));
                expect(hue).toBeGreaterThanOrEqual(0);
                expect(hue).toBeLessThan(360);
                expect(hue >= 70 && hue <= 170).toBe(false);
            }
        }
    );

    test('green plants mode uses both sides of the excluded hues', () => {
        const hues = sampleHashes().map((hash) => hueOf(CreaturePhenothype.greenPlantsColorAssign("animal_small_still", hash)));
        expect(hues.some((hue) => hue < 70)).toBe(true);
        expect(hues.some((hue) => hue > 170)).toBe(true);
    });

    test('genomes that differ in one gene get different colours', () => {
        const base = [0x12345678, 0x0ABCDEF0, 0x7FFFFFFF];
        const colors = new Set<string>();
        for (let i = 0; i < 100; i++) {
            const genome = new Genome([...base, base[0] + i]);
            colors.add(CreaturePhenothype.greenPlantsColorAssign("animal_small_still", genome.getHash()));
        }
        expect(colors.size).toBeGreaterThan(90);
    });

    test('the same genome always gets the same hash', () => {
        expect(new Genome([1, 2, 3]).getHash()).toBe(new Genome([1, 2, 3]).getHash());
        expect(new Genome([1, 2, 3]).getHash()).not.toBe(new Genome([3, 2, 1]).getHash());
    });
})

// the genus of an animal (it has Attack, id 2) whose final connections end in these sinks
const animalGenus = (enabledActions: ActionName[], sinks: [NeuronType, number][]) => genusOfBrain(
    [[NeuronType.ACTION, 2] as [NeuronType, number], ...sinks].map(([sinkType, sinkId]) => ({ sourceType: NeuronType.SENSOR, sourceId: 0, sinkType, sinkId, weight: 1 })),
    enabledActions, (id) => enabledActions[id] === "Attack" ? "animal" : enabledActions[id] === "Photosynthesis" ? "plant" : null, 1, {});

describe('genus phenotype mode', () => {
    const speciesIds = Array.from({ length: 500 }, (_, i) => (0x9E3779B9 * (i + 1) >>> 0).toString(16).padStart(16, "0"));
    const genera = Object.keys(GENUS_SHADES) as (keyof typeof GENUS_SHADES)[];

    test.each(genera)('%s gets a shade in its own hue range', (genus) => {
        const { hueMin, hueMax } = GENUS_SHADES[genus];
        for (const id of speciesIds) {
            const hue = hueOf(CreaturePhenothype.genusColorAssign(genus, id));
            expect(hue).toBeLessThan(360);
            // distance from the start of the range, going round 360
            expect((hue - hueMin + 360) % 360).toBeLessThanOrEqual(hueMax - hueMin);
        }
    });

    test('the hue ranges of the genera do not overlap', () => {
        const owners = new Map<number, string>();
        for (const genus of genera) {
            const { hueMin, hueMax } = GENUS_SHADES[genus];
            for (let h = hueMin; h <= hueMax; h++) {
                expect(owners.get(h % 360)).toBeUndefined();
                owners.set(h % 360, genus);
            }
        }
    });

    test('unknown creatures are grey, and getColor uses the mode', () => {
        expect(CreaturePhenothype.genusColorAssign("unknown", speciesIds[0])).toBe(MOBILITY_UNKNOWN_COLOR);
        const brain = { genome: new Genome([0]) } as never;
        expect(CreaturePhenothype.getColor("genus", "animal_large_mobile", brain, speciesIds[0]))
            .toBe(CreaturePhenothype.genusColorAssign("animal_large_mobile", speciesIds[0]));
    });

    test('each species gets its own shade', () => {
        const colors = new Set(speciesIds.map((id) => CreaturePhenothype.genusColorAssign("animal_large_still", id)));
        expect(colors.size).toBeGreaterThan(450);
    });
});

describe('mobility phenotype mode', () => {
    const actions: ActionName[] = ["MoveNorth", "Photosynthesis", "Attack", "MoveToPrey", "FleeOrChase"];

    const speciesIds = Array.from({ length: 500 }, (_, i) => (0x9E3779B9 * (i + 1) >>> 0).toString(16).padStart(16, "0"));

    test.each([
        ["plant", "plant"],
        ["animal_small_still", "staticAnimal"],
        ["animal_large_still", "staticAnimal"],
        ["animal_small_mobile", "mobileAnimal"],
        ["animal_large_mobile", "mobileAnimal"],
    ] as const)('%s gets a shade in the %s hue range', (genus, category) => {
        const { hueMin, hueMax } = MOBILITY_SHADES[category];
        for (const id of speciesIds) {
            const hue = hueOf(CreaturePhenothype.mobilityColorAssign(genus, id));
            expect(hue).toBeGreaterThanOrEqual(hueMin);
            expect(hue).toBeLessThanOrEqual(hueMax);
        }
    });

    test('unknown creatures are grey', () => {
        expect(CreaturePhenothype.mobilityColorAssign("unknown", "0123456789abcdef")).toBe(MOBILITY_UNKNOWN_COLOR);
    });

    test('each species gets its own shade, always the same one', () => {
        const colors = new Set(speciesIds.map((id) => CreaturePhenothype.mobilityColorAssign("animal_small_mobile", id)));
        expect(colors.size).toBeGreaterThan(450);
        expect(CreaturePhenothype.mobilityColorAssign("plant", speciesIds[0]))
            .toBe(CreaturePhenothype.mobilityColorAssign("plant", speciesIds[0]));
    });

    test('an animal is mobile when a final connection leads to a movement action', () => {
        expect(animalGenus(actions, [])).toBe("animal_small_still");
        expect(animalGenus(actions, [[NeuronType.ACTION, 0]])).toBe("animal_small_mobile");
        expect(animalGenus(actions, [[NeuronType.ACTION, 3]])).toBe("animal_small_mobile");
        expect(animalGenus(actions, [[NeuronType.ACTION, 4]])).toBe("animal_small_mobile");
        // a connection into neuron 0 is not MoveNorth
        expect(animalGenus(actions, [[NeuronType.NEURON, 0]])).toBe("animal_small_still");
    });

    test('trophicLevel mode: plants green, small animals blue, large animals red', () => {
        expect(CreaturePhenothype.trophicLevelColorAssign("plant", 0)).toBe("rgb(0, 255, 0)");
        expect(CreaturePhenothype.trophicLevelColorAssign("animal_small_mobile", 0)).toBe("rgb(0, 0, 255)");
        expect(CreaturePhenothype.trophicLevelColorAssign("animal_large_still", 0)).toBe("rgb(255, 0, 0)");
    });
});
