# World

Source: [simulation/world/](../../simulation/world/) and [simulation/water/](../../simulation/water/).

## Grid

The world is a square grid of **World size × World size** cells ([Grid.ts](../../simulation/world/grid/Grid.ts)). Coordinates start at the top-left corner: `x` grows to the right and `y` grows downwards.

Each cell holds:

| Field | Meaning |
|---|---|
| `plant` | The plant in the cell, if any. `unknown` creatures take this place too. |
| `animal` | The animal in the cell, if any. **A cell holds at most one plant and one animal**: an animal can stand on a plant, never on another animal, and a plant can grow under an animal, never on another plant. |
| `objects` | The map objects that cover the cell. |
| `isSolid` | `true` if an obstacle covers the cell. Creatures cannot enter it. |
| `water`, `waterCapacity` | Water stored in the cell, and the most it can hold. |

A cell is **empty** when it has no creature and is not solid. Generation 1, the children of a new generation and the creatures of a loaded generation are placed only in empty cells, one per cell. A creature **has room** in a cell that is not solid and whose place for its kind is free: that is what moving and the Reproduction action need, so during a generation animals walk over plants and are born on them, and plants grow under animals. The population can never exceed twice the number of cells.

Distances between cells (used by the prey sensors) are measured in steps on a chessboard: `max(|dx|, |dy|)`. A diagonal step counts as 1.

## Objects and areas

The map is a list of objects ([WorldObject.ts](../../simulation/world/objects/WorldObject.ts)). Positions and sizes are fractions of the world size, so a map scales with the world. When the grid is built, each object is turned into the set of cells it covers.

| Object | Area type | Solid | Effect |
|---|---|---|---|
| Rectangle, Ellipse | — | yes | Obstacle. Blocks movement and the sight of the prey, predator and Threat searches (see [Detection radius](../reference/sensors-and-actions.md#detection-radius)). The touch sensors detect it. |
| Reproduction area (rectangle or ellipse) | 0 | no | Used by the *Inside Reproduction Area* selection method, and as the goal of *Goal Distance*. |
| Rain area (rectangle or ellipse) | 1 | no | Where it rains with the `rainTypeZones` rain type (see [Water](#water)), in proportion to its **Rain weight** (`rain`, 1 by default). It has no effect on creatures. Files saved before November 2026 have health areas instead, which load as rain areas with their health value as weight. |
| Radiation area (rectangle or ellipse) | 3 | no | Where the mutation probabilities apply, multiplied by its **Radiation** weight (`radiation`, 1 by default). See [Radiation](#radiation). |
| Spawn area (rectangle) | 2 | no | Used by the *Asexual Zone* and *Lab Species* population strategies. Each has a zone number (areas with the same number are one zone). With several, generation 1 is split among them by size, a species with a zone goes to that zone, and children are placed in their parent's zone. |

The world's edges block movement like an obstacle, and the touch sensors read them as solid.

## Water

Water only matters when **metabolism** is enabled. It is the raw material of mass: plants turn water into mass with **Photosynthesis**, and the mass flows on to animals when they eat.

The total amount of water is fixed and is split between three stores ([WorldWater.ts](../../simulation/water/WorldWater.ts)):

```
             rain, first rain
   cloud  ─────────────────────▶  cells
     ▲  ◀───────────────────────    │
     │        evaporation           │ photosynthesis
     │                              ▼
     └──────────────────────────  creatures
         spent mass (dissipation)    │
                                     │ death: mass back to the cell,
                                     ▼ or to the cloud if the cell is full
```

- **Total water** is `World size² × Total water (per cell)`. It all starts in the cloud.
- **First rain:** at the start of a run, each cell receives **Initial water per cell**, as far as the cloud allows. With the `rainTypeZones` rain type, that total (**Initial water per cell** × cells) is shared among the cells of the rain areas by their weights, as the rain is (see below), and the other cells start dry. A resumed run (a loaded file, or **Update simulation**) gets back the water each cell had instead; only files saved before October 2026 get a new first rain.
- **Creatures of generation 1** take their birth mass from the cloud.
- **Photosynthesis** moves water from the creature's cell into the creature.
- **Spending mass** (moving, metabolism, reproducing…) sends that water back to the cloud.
- **Assimilation losses**, when [`ASSIMILATION_EFFICIENCY`](creatures.md#assimilation-efficiency) is below 1, go to the cloud too: the part of the water taken by photosynthesis, or of the prey eaten, that does not become mass.
- **Death** returns the creature's remaining mass to its cell, up to the cell's capacity. The rest goes to the cloud.
- **Rain** falls at the start of every step, before the creatures act, in every kind of run. Each step adds `1 ÷ steps per generation` of **Rain max per cell** to the cells, following the **Rain type** pattern, so a whole generation gets at most **Rain max per cell** on each cell. When the cloud has less than that step's rain on every cell, the rain is scaled down to the water the cloud has, keeping its pattern, and counts as a rain that fell short; only an empty cloud does not rain. (Before version 0.7.0, generational runs rained once between generations.)
  - `rainTypeUniform`: the same amount everywhere.
  - `rainTypeUniformNE`: the full amount in the top-right quarter and half elsewhere.
  - `rainTypeSinSin`: most in the centre, falling to zero at the edges.
  - `rainTypeZones`: only on the cells covered by rain areas. The water of a uniform rain (**Rain max per cell** × cells) is shared among those cells in proportion to the weight of the areas covering each one; the weights of overlapping areas add up, and a weight below 0 counts as 0. So a cell can get more than **Rain max per cell**; what does not fit under its capacity stays in the cloud. Without a rain area with a weight above 0 it never rains and the cells start without water, and the Scenario tab and the headless runner warn about it.
  - `rainTypeSine`: the same amount everywhere, but changing over time as a sine wave. The rain of each step is multiplied by `1 + sin(2π t / P)`, where `t` is the step of the run counted from 0 (`(generation − 1) × steps per generation + step − 1`) and `P` is **Rain period** × steps per generation. So it goes from nothing to twice the uniform rain, starting at the average and rising, and over a whole period it adds up to the same water as `rainTypeUniform`. The step counts across generations, so a period of several generations is a slow cycle of wet and dry generations, and a fraction of a generation gives several wet and dry spells within each one. The first rain is uniform.
- **Evaporation**, at the end of every generation, takes up to **Evaporation** units from each cell back to the cloud. It is the first thing `endGeneration()` in `WorldController` does.
- In generational runs with the classic selection methods, all water is **reset** at the end of every generation, followed by a new first rain. Continuous runs, and the Reproduction selection method, carry water over between generations.

In runs with metabolism, the **Water** evolution chart of the *Simulation* tab shows the water in the cloud, the cells, the plants and the animals over time. Their sum should stay constant. **Show water**, in the same tab, paints the water of each empty cell on the world, as a percentage of the cell's capacity.

## Radiation

Every cell has a radiation level ([GridRadiation.ts](../../simulation/radiation/GridRadiation.ts)). It multiplies the **Mutation probability** and the **Insertion/Deletion probability** of the children born from a parent standing in that cell (see [Mutation](brain.md#mutation)). The probabilities are capped at 1.

- **Normal level.** Without radiation areas on the map it is 1 in every cell, so the probabilities are the ones of the Scenario tab. With radiation areas it is the sum of the **Radiation** weights of the areas covering the cell (a weight below 0 counts as 0), and 0 outside them: creatures born there do not mutate.
- **Pulses.** With **Click on the world to send a pulse** in the *Simulation* tab (section *Radiation*), a click raises the radiation of the cells within **Pulse radius** of the clicked cell. The clicked cell gets **Pulse intensity** more, and the extra falls linearly with the distance to `intensity / (radius + 1)` at the edge. Pulses add up. Radiation areas do not change a pulse.
- **Decay.** Every step, the radiation above the normal level of each cell is multiplied by `0.5 ^ (1 / half-life)`, so it halves every **Radiation half-life** steps (Scenario tab, *Mutations*). Below 0.001 above the normal level the cell is back at it.
- The **Radiation** sensor reads the radiation `r` of the creature's cell as `r / (1 + r)`.

A pulse is the user's click, so a run with pulses does not repeat with the same seed. The extra radiation is saved with a running simulation (`cellRadiation`) and kept by **Update simulation**; a restart, a setup or a generation start begins without it. **Show radiation in cells** paints each cell purple, more opaque the higher its radiation.
