# Plants in strips of rain

Can plants evolve to live with less water? [public/drought-strips.sim](../public/drought-strips.sim) is a generational run with only plants, in a world of ten vertical strips that get less and less rain from left to right. Every generation the plants are born at random anywhere, and the ones still alive at the last step are the parents of the next. The expected result: the plants survive further and further into the dry strips.

The file is built from [drought-strips.json](drought-strips.json) (`npm run sim -- experiments/drought-strips.json --generations 1`, then `results/drought-strips/setup.sim` without its `seed`). [drought-strips.ts](drought-strips.ts) runs it and prints, every generation, the survival in each strip and the traits of the survivors:

```bash
npx tsx experiments/drought-strips.ts generations=60 every=3 seed=1
```

## The scenario

| What | Value | Why |
|---|---|---|
| World | 100 × 100, 300 steps per generation, metabolism on | Plants lose 1% of their mass each step (basal) and die below 10% of their birth mass, so a plant without water dies in about 230 steps |
| Population | Asexual Random, 1000 | Born in random cells, in every strip |
| Selection | Inside Reproduction Area, with one reproduction area over the whole world | The living plants at the last step survive. The Scenario tab shows this combination as not working with metabolism: here it is what is wanted (see below) |
| Actions | Photosynthesis, Stamina, BirthMass | No Attack, so no creature can be an animal; no movement or Reproduction. A genome without a Photosynthesis connection is `unknown` and starves |
| Sensors | Age, Oscillator, Random, Mass | None tells where the plant is: what evolves is how much water a plant needs, not where it is |
| Genome | 3 genes (+ Stamina and BirthMass), up to 6, 1 neuron | |
| Rain | `rainTypeZones`, ten `RectangleRainArea` strips 10% wide with weights 1, 0.43, 0.18, 0.08, 0.034, 0.015, 0.0063, 0.0027, 0.0012, 0.0005 | Each strip gets about 0.43 of the one before. The water is reset every generation, so every generation each strip gets the same: from the capacity (400) on the left to about 0.3 per cell on the right |

**Why Inside Reproduction Area.** It keeps the living creatures inside a reproduction area. The selector refuses it with metabolism because in the usual scenarios most creatures starve before the end; here starving is exactly the test, so a reproduction area over the whole world turns it into "alive at the end of the generation".

## What a plant can change

- **Birth mass** (BirthMass gene, ×0.25 to ×4): the basal consumption is a share of the mass, so a light plant needs less water to stay alive.
- **Stamina**: a brain that runs less often pays less for thinking (`THINK_COST_PER_CONNECTION`), but also photosynthesises less often.
- **Connections**: fewer connections cost less in every step the brain runs.

## Results

Seeds 1–3, 60 generations, about 8 seconds each. Survival in % of the plants born in each strip, wet on the left; *edge* is the driest strip with at least 50% survival.

Seed 1:

| Gen | Strips 1–6 | 7 | 8 | 9 | 10 | Edge | Birth mass ×| Stamina |
|---|---|---|---|---|---|---|---|---|
| 1 | 25–36 | 40 | 16 | 3 | 1 | — | 1.28 | 0.48 |
| 3 | 95–100 | 95 | 68 | 26 | 7 | 8 | 1.21 | 0.44 |
| 12 | 98–100 | 100 | 91 | 61 | 19 | 9 | 0.89 | 0.28 |
| 24 | 97–100 | 97 | 98 | 90 | 57 | 10 | 0.57 | 0.16 |
| 42 | 99–100 | 99 | 100 | 99 | 84 | 10 | 0.41 | 0.09 |
| 60 | 97–100 | 100 | 99 | 100 | 90 | 10 | 0.38 | 0.08 |

- Generation 1 survives about 30% everywhere but in the three driest strips: most random genomes have no Photosynthesis connection, or a negative one. In generation 2 the wet strips are already at about 100%.
- The edge moves from strip 8 to strip 9 by generation 10–12 and to strip 10 by generation 20–24 in the three seeds. Survival in strip 10 goes from 1–4% to 86–99% by generation 60.
- The survivors get lighter (birth mass ×1.3 → ×0.4–0.5) and think less often (stamina 0.5 → 0.06–0.09), with fewer connections: they need less water.

To keep a frontier for longer, add drier strips or lower the weights on the right; a strip with weight 0 gets no water and no plant can live there.
