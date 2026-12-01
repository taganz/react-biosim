import CreaturePhenothype, { MOBILITY_SHADES, MOBILITY_UNKNOWN_COLOR } from "@/simulation/creature/CreaturePhenothype";
import CreatureBrain from "@/simulation/creature/brain/CreatureBrain";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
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

    test.each(["attack_plant", "unknown"] as const)(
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
        const hues = sampleHashes().map((hash) => hueOf(CreaturePhenothype.greenPlantsColorAssign("attack_plant", hash)));
        expect(hues.some((hue) => hue < 70)).toBe(true);
        expect(hues.some((hue) => hue > 170)).toBe(true);
    });

    test('genomes that differ in one gene get different colours', () => {
        const base = [0x12345678, 0x0ABCDEF0, 0x7FFFFFFF];
        const colors = new Set<string>();
        for (let i = 0; i < 100; i++) {
            const genome = new Genome([...base, base[0] + i]);
            colors.add(CreaturePhenothype.greenPlantsColorAssign("attack_plant", genome.getHash()));
        }
        expect(colors.size).toBeGreaterThan(90);
    });

    test('the same genome always gets the same hash', () => {
        expect(new Genome([1, 2, 3]).getHash()).toBe(new Genome([1, 2, 3]).getHash());
        expect(new Genome([1, 2, 3]).getHash()).not.toBe(new Genome([3, 2, 1]).getHash());
    });
})

// a brain with only what canMove() reads: the enabled actions and the final connections
const fakeBrain = (enabledActions: string[], sinks: [NeuronType, number][]): CreatureBrain => ({
    actions: { enabledActions },
    brain: { connections: sinks.map(([sinkType, sinkId]) => ({ sourceType: NeuronType.SENSOR, sourceId: 0, sinkType, sinkId, weight: 1 })) },
} as unknown as CreatureBrain);

describe('mobility phenotype mode', () => {
    const actions = ["MoveNorth", "Photosynthesis", "Attack", "MoveToPrey", "FleeOrChase"];

    const speciesIds = Array.from({ length: 500 }, (_, i) => (0x9E3779B9 * (i + 1) >>> 0).toString(16).padStart(16, "0"));

    test.each([
        ["plant", true, "plant"],
        ["attack_plant", false, "staticAnimal"],
        ["attack_plant", true, "mobileAnimal"],
    ] as const)('%s (can move: %s) gets a shade in the %s hue range', (genus, canMove, category) => {
        const { hueMin, hueMax } = MOBILITY_SHADES[category];
        for (const id of speciesIds) {
            const hue = hueOf(CreaturePhenothype.mobilityColorAssign(genus, canMove, id));
            expect(hue).toBeGreaterThanOrEqual(hueMin);
            expect(hue).toBeLessThanOrEqual(hueMax);
        }
    });

    test('unknown creatures are grey', () => {
        expect(CreaturePhenothype.mobilityColorAssign("unknown", true, "0123456789abcdef")).toBe(MOBILITY_UNKNOWN_COLOR);
    });

    test('each species gets its own shade, always the same one', () => {
        const colors = new Set(speciesIds.map((id) => CreaturePhenothype.mobilityColorAssign("attack_plant", true, id)));
        expect(colors.size).toBeGreaterThan(450);
        expect(CreaturePhenothype.mobilityColorAssign("plant", false, speciesIds[0]))
            .toBe(CreaturePhenothype.mobilityColorAssign("plant", false, speciesIds[0]));
    });

    test('a creature can move when a final connection leads to a movement action', () => {
        expect(CreaturePhenothype.canMove(fakeBrain(actions, [[NeuronType.ACTION, 2]]))).toBe(false);
        expect(CreaturePhenothype.canMove(fakeBrain(actions, [[NeuronType.ACTION, 2], [NeuronType.ACTION, 0]]))).toBe(true);
        expect(CreaturePhenothype.canMove(fakeBrain(actions, [[NeuronType.ACTION, 3]]))).toBe(true);
        expect(CreaturePhenothype.canMove(fakeBrain(actions, [[NeuronType.ACTION, 4]]))).toBe(true);
        // a connection into neuron 0 is not MoveNorth
        expect(CreaturePhenothype.canMove(fakeBrain(actions, [[NeuronType.NEURON, 0]]))).toBe(false);
    });
});
