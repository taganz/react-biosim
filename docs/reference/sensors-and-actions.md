# Sensors, actions and genes reference

A creature's brain is a small neural network. **Sensors** are its inputs, **actions** are its outputs, and internal **neurons** sit in between. Each **gene** in the genome is one connection between two of them.

Sensors and actions are switched on and off in **Scenario → Sensors / Actions**. Source code: [CreatureSensors.ts](../../simulation/creature/brain/CreatureSensors.ts) and [CreatureActions.ts](../../simulation/creature/brain/CreatureActions.ts).

## Genus

Every creature belongs to a **genus**, worked out at birth from the actions its brain is connected to and from its BirthMass gene ([genus.ts](../../simulation/creature/genus.ts)). The genus belongs to a **trophic level**, which decides what the creature eats (see [Creatures → Genus and trophic level](../model/creatures.md#genus-and-trophic-level)):

| Genus | Trophic level | Rule | Colour in `trophicLevel` mode | Colour in `mobility` mode |
|---|---|---|---|---|
| `animal_small_still`, `animal_small_mobile` | `animal_small` | connected to **Attack**, with a BirthMass factor below `ANIMAL_LARGE_BIRTH_FACTOR` (always without BirthMass) | blue | orange (still) or blue (mobile) |
| `animal_large_still`, `animal_large_mobile` | `animal_large` | connected to **Attack**, with a BirthMass factor of at least `ANIMAL_LARGE_BIRTH_FACTOR` | red | orange (still) or blue (mobile) |
| `plant` | `plant` | otherwise, connected to **Photosynthesis** | green | green |
| `unknown` | `unknown` | none of the above | black | grey |

An animal is **mobile** when its brain is connected to a movement action (MoveNorth, MoveSouth, MoveEast, MoveWest, RandomMove, MoveForward, MoveToPrey or FleeOrChase), and **still** otherwise.

In `mobility` mode each species gets its own shade of green, orange or blue (hue, saturation and lightness taken from its species id), so species of the same kind can be told apart.

Each sensor and action also lists whether it is **compatible** with plants, animals or both (`compatibleGenus`), and the action that makes a plant or an animal says so (`mainGenus`). These lists use the kind (`plant`, `animal`), not the size or the mobility. They only matter for code that builds a genome for a given trophic level (`CreatureGenus.geneArrayForGenus()`, used by the tests). Random genomes can connect any sensor to any action.

## Sensors

Sensor outputs are mostly between 0 and 1. HorizontalSpeed and VerticalSpeed go from −1 to 1. Genus columns: P = plant, A = animal.

| # | Sensor | Output | P | A |
|---|---|---|---|---|
| 0 | HorizontalPosition | x position ÷ world size. 0 at the left edge, 1 at the right edge. | ✓ | ✓ |
| 1 | VerticalPosition | y position ÷ world size. 0 at the top, 1 at the bottom. | ✓ | ✓ |
| 2 | Age | Generational runs: current step ÷ steps per generation. All creatures share it: it measures time in the generation, not the age of the creature. Continuous runs: the creature's age ÷ **Maximum age**. | ✓ | ✓ |
| 3 | Oscillator | `(sin(step / (10 × factor)) + 1) / 2`, a wave with a period of about 63 steps (20π) times the factor of the creature's [OscillatorPeriod](#oscillatorperiod) gene; 1 without the action. All creatures follow the same clock, the step of the world, so creatures with the same period are in phase. | ✓ | ✓ |
| 4 | Random | A new random number in [0, 1) every step. | ✓ | ✓ |
| 5 | HorizontalSpeed | Last horizontal move: −1 = left, 0 = still, 1 = right. Unlike biosim4, which gives 0 / 0.5 / 1 (see [Changes to the biosim4 model](../model/README.md#changes-to-the-biosim4-model)). | | ✓ |
| 6 | VerticalSpeed | Last vertical move: −1 = up, 0 = still, 1 = down. Same change as HorizontalSpeed. | | ✓ |
| 7 | HorizontalBorderDistance | Distance to the nearest left or right edge: 0 at the edge, 1 at the centre. | ✓ | ✓ |
| 8 | VerticalBorderDistance | Distance to the nearest top or bottom edge: 0 at the edge, 1 at the centre. | ✓ | ✓ |
| 9 | BorderDistance | The smaller of the two border distances. | ✓ | ✓ |
| 10 | TouchNorth | 1 if the cell above blocks the creature: an obstacle, a creature of its kind (an animal for an animal, a plant or `unknown` creature for the others), or outside the world. Otherwise 0. So a plant does not touch an animal, which can walk over it. | ✓ | ✓ |
| 11 | TouchEast | The same for the cell to the right. | ✓ | ✓ |
| 12 | TouchSouth | The same for the cell below. | ✓ | ✓ |
| 13 | TouchWest | The same for the cell to the left. | ✓ | ✓ |
| 14 | PopulationDensity | Share of the 8 neighbouring cells that hold a creature (a plant, an animal or both). | ✓ | ✓ |
| 15 | Mass | The creature's mass. Not scaled to 0–1. | ✓ | ✓ |
| 16 | PreyDistance | Distance in cells to the closest prey within the [detection radius](#detection-radius) (10), with diagonal steps counting as 1: 0 for a plant on its own cell. 999999 if there is none. Not scaled to 0–1. | | ✓ |
| 17 | PreyNorth | 1 if the closest prey is above. Otherwise 0. | | ✓ |
| 18 | PreyEast | 1 if the closest prey is to the right. | | ✓ |
| 19 | PreySouth | 1 if the closest prey is below. | | ✓ |
| 20 | PreyWest | 1 if the closest prey is to the left. | | ✓ |
| 21 | PredatorProximity | How close the closest [predator](#predators) is, as PreyProximity: `(R + 1 − distance) / R`, so 1 for a neighbour and `1 / R` at the edge of the radius. 0 if there is none. Called PredatorDistance, and never computed, before save format 7. Disabled by default. | | ✓ |
| 22 | PreyProximity | How close the closest prey is: `(R + 1 − distance) / R`, with `R` the [detection radius](#detection-radius) of the prey's kind, so 1 for a neighbour (diagonals included) and `1 / R` at the edge of the radius. A prey on its own cell gives 1 too. 0 if there is none. Unlike PreyDistance it is between 0 and 1 and grows as the prey gets closer. Disabled by default. | | ✓ |
| 23 | Threat | The closest creature within the [detection radius](#detection-radius) that can eat this one (a predator) or that this one can eat (a prey), skipping those that are neither. Positive for a predator, negative for a prey; its size is the proximity, as in PreyProximity, so between −1 and 1. 0 if there is none. Disabled by default. See [Threat and FleeOrChase](#threat-and-fleeorchase). | ✓ | ✓ |
| 24 | Radiation | The [radiation](../model/world.md#radiation) `r` of the creature's cell, as `r / (1 + r)`: 0 without radiation, 0.5 at the normal level of a map without radiation areas, near 1 in a strong pulse. Disabled by default. | ✓ | ✓ |
| 25 | PredatorNorth | 1 if the closest [predator](#predators) is above. Otherwise 0. Disabled by default. | | ✓ |
| 26 | PredatorEast | 1 if the closest predator is to the right. | | ✓ |
| 27 | PredatorSouth | 1 if the closest predator is below. | | ✓ |
| 28 | PredatorWest | 1 if the closest predator is to the left. | | ✓ |

The # column is the position in the full list. Genes do not use this number: they use the position among the **enabled** sensors (see [Gene encoding](#gene-encoding)).

## Actions

Each action reads the output of its neuron once per step in which the brain runs (every step, unless the Stamina action is enabled). Unless stated otherwise, the action runs when the output is above 0.

| # | Action | Effect | P | A |
|---|---|---|---|---|
| 0 | MoveNorth | Adds an urge to move up, as strong as the output. | | ✓ |
| 1 | MoveSouth | Adds an urge to move down. | | ✓ |
| 2 | MoveEast | Adds an urge to move right. | | ✓ |
| 3 | MoveWest | Adds an urge to move left. | | ✓ |
| 4 | RandomMove | Adds an urge to move in a random direction. | | ✓ |
| 5 | MoveForward | Repeats the last move. After a move that fails (blocked, or not enough mass) there is no last move, so it does nothing until the creature moves again. | | ✓ |
| 6 | Photosynthesis | Turns water from the creature's cell into mass. | ✓ | |
| 7 | Reproduction | Creates a child in a free cell (free for the parent's kind: an animal's child can be born on a plant) as far as possible, up to `REPRODUCTION_OFFSPRING_MAX_DISTANCE_PERCENT` (4 %) of the world size away, if the creature has enough mass. With no free cell, no child is born. Needed in continuous runs, where it is the only way creatures are born. | ✓ | ✓ |
| 8 | Attack | Only when the output is above `ACTION_ATTACK_OFFSET` (0.6). Attacks a creature it can eat in its own cell (the plant under an animal, first) or in one of the 4 neighbouring cells. Files saved before format 3 had two attack actions, AttackPlant and AttackAnimal, which did the same; they load as Attack (see [Save format](../development/serialization.md#compatibility)). | | ✓ |
| 9 | Stamina | Not executed: the weight of the first gene that drives it sets the creature's stamina, how often its brain runs. Disabled by default. See [Stamina](#stamina). | ✓ | ✓ |
| 10 | MoveToPrey | Adds an urge to move towards the closest prey, the one the prey sensors see, as strong as the output on each axis that leads to it. Disabled by default. See [MoveToPrey](#movetoprey). | | ✓ |
| 11 | FleeOrChase | Runs when the output is not 0. Positive: an urge to move away from the creature the Threat sensor sees; negative: an urge towards it, like MoveToPrey. Disabled by default. See [Threat and FleeOrChase](#threat-and-fleeorchase). | | ✓ |
| 12 | BirthMass | Not executed: the weight of the first gene that drives it sets the creature's birth mass, as a multiple of the birth mass of its genus. Disabled by default. See [BirthMass](#birthmass). | ✓ | ✓ |
| 13 | DetectRadius | Not executed: the weight of the first gene that drives it sets the radius of the creature's searches, from 1 cell to `DETECT_RADIUS`. Disabled by default. See [DetectRadius](#detectradius). | ✓ | ✓ |
| 14 | OscillatorPeriod | Not executed: the weight of the first gene that drives it sets the period of the creature's Oscillator sensor, as a multiple of about 63 steps. Disabled by default. See [OscillatorPeriod](#oscillatorperiod). | ✓ | ✓ |

**Detection radius.** The prey and predator sensors, Threat, MoveToPrey and FleeOrChase detect creatures of any kind within the creature's own radius: `DETECT_RADIUS` (10 by default), or what its gene gives with the [DetectRadius](#detectradius) action. The distance counts diagonal steps as 1. The search looks first at the other creature of its own cell (a plant under an animal, at distance 0), then goes ring by ring outwards, takes the closest creature that fits and stops at the first ring with one; in a cell with a plant and an animal that both fit, it takes the animal; plants have no prey and do not search for prey, and large animals have no predator and do not search for one. **Obstacles block the sight**: a creature behind one is skipped as if it were not there, and the search goes on to the next. A creature sees another when the straight line between their cells crosses no obstacle; a line that passes exactly between two cells is blocked only if it is on both sides, and one that slips diagonally between two obstacles touching at their corners is blocked, as movement is. Sight is symmetric, apart from the radius: if one sees the other, the other sees it. Other creatures do not block it. The proximity of PreyProximity, PredatorProximity and Threat is always measured against `DETECT_RADIUS`, `(DETECT_RADIUS + 1 − distance) / DETECT_RADIUS`, not against the creature's own radius, so the same distance gives the same value to every creature and a mutation of the radius only adds or removes far detections. With metabolism, each search costs `SEARCH_COST_PER_CELL` for each cell it reads (see [Mass and metabolism](../model/creatures.md#mass-and-metabolism)). Files saved with the old separate radius for plants, `DETECT_RADIUS_PLANTS`, load with the larger of the two, so no creature detects less than before; in a scenario with a smaller plant radius, small animals now see plants further away.

**Movement.** The urges from all movement actions are added up separately for x and for y. On each axis the creature moves one cell, in the direction of the urge, with probability `|tanh(urge)|`. So it moves at most one cell per axis per step, and only if the target cell is free.

**Prey.** A prey is a creature this one can eat now, with the rules of [Attack](#actions): only animals have prey; a prey is of a trophic level in its diet (plants and `unknown` creatures for small animals, small animals for large ones) and at most `1 / ATTACK_MIN_PREY_MASS_FACTOR` of its mass. These are the same rules as the prey side of the [Threat sensor](#threat-and-fleeorchase), so a creature senses and chases exactly what it can attack. Plants and `unknown` creatures have no prey, so the prey sensors read "no prey" for them. Masses are compared at the moment of the search.

**Predators.** A predator is a creature that can eat this one now, with the rules of [Attack](#actions): the predator side of the [Threat sensor](#threat-and-fleeorchase). The five predator sensors share one search, made at the start of the thought by a brain that reads one of them, which looks at animals only (plants never eat) and takes the closest predator within the creature's own [radius](#detection-radius). Small animals are the predators of plants and the prey of large animals, and large animals have none, so without the BirthMass action animals never see a predator. Plants see the animals that can eat them, but cannot move. To flee, an animal needs genes such as PredatorNorth → MoveSouth; unlike Threat, these sensors ignore prey, so a prey closer than the predator does not hide it.

**MoveToPrey.** With one gene the creature heads for its closest prey, which with the direction sensors takes four (PreyNorth → MoveNorth and so on). The prey is the one found at the start of the thought, within the [detection radius](#detection-radius), by the same search as the prey sensors.
- Further than one cell, it urges towards the prey on both axes, or on one if the prey is in line.
- On the prey's cell (a plant under it) or next to the prey (N, E, S or W), where Attack reaches it, it adds no urge.
- With the prey in a diagonal neighbour cell, which an attack cannot reach, it urges on one axis only, to a cell beside the prey with room for it: horizontally if that cell is free, otherwise vertically, otherwise not at all.
- In the steps a creature does not think (Stamina), the urge stays, like the other movement actions.

**Threat and FleeOrChase.** One search, made at the start of the thought by a brain that reads Threat or is connected to FleeOrChase, finds the closest creature within the [detection radius](#detection-radius) that is a predator or a prey of this one, with the rules of [Attack](#actions) seen from both sides: a prey is one this creature can eat now, a predator one that can eat it now. Creatures that are neither (its own trophic level, a plant for a large animal, a prey too heavy to eat) are skipped, so they do not hide a predator further away. Among creatures at the same distance it takes the same one as the prey search.
- **Threat** is `+proximity` for a predator and `−proximity` for a prey, with proximity `(R + 1 − distance) / R`, `R` being `DETECT_RADIUS`. The radius is the observer's: a predator with a larger radius than its prey sees it before it is seen.
- **FleeOrChase** with a positive output urges away from that creature on each axis that leads to it, as strong as the output (one axis if it is in line). With a negative output it urges towards it as MoveToPrey does, as strong as −output, including the stop next to it and the diagonal case.
- So one gene Threat → FleeOrChase with a positive weight makes a creature flee predators and chase prey, and the stronger the closer they are.
- **Who is a predator.** Only animals eat. Small animals are the predators of plants and the prey of large animals; large animals have no predator, so for them Threat is never positive. Without the BirthMass action every animal is small, so animals have no predator either. Plants see the animals that can eat them, but cannot move.
- If each can eat the other, which happens only with `ATTACK_MIN_PREY_MASS_FACTOR` below 2 and similar masses, it counts as a predator.
- Masses are compared at the moment of the search, so a creature that grows can turn from prey into predator.

**Sensors a brain does not read.** A brain computes only the sensors that one of its connections reads; the others stay at 0, a value nothing reads. Which sensors a brain reads is decided once, when the brain is built. This matters for four cases: the six prey sensors share one search, the most expensive sensor, which a brain with no connection from them and none to MoveToPrey skips (MoveToPrey uses the same search); the Threat sensor and FleeOrChase share another search, skipped by a brain that uses neither; the five predator sensors share a third one; and the Random sensor draws a number only for a brain that reads it, so brains that do not read it leave the random sequence alone.

**Attack.** The target is the plant under the attacker if it can eat it, otherwise a neighbour the attacker can eat: one of a trophic level in its diet (plants and `unknown` creatures for small animals, small animals for large ones), at most half as heavy as the attacker (`ATTACK_MIN_PREY_MASS_FACTOR`, 2). Neighbours that cannot be eaten are skipped, and with none the action does nothing. The attack is a bite: it takes from the prey what the attacker lacks to reach its maximum mass (before its assimilation efficiency), and the prey dies only if it is left below its minimum mass (`MASS_MIN_MULTIPLE_MASS_AT_BIRTH`). The cost of the attack is paid after the bite. See [Creatures → Attack](../model/creatures.md#attack).

## Stamina

With the **Stamina** action enabled, each creature has a *stamina* between `STAMINA_MIN` (0.05) and 1: the share of the steps in which its brain runs. Without the action every creature has stamina 1 and thinks every step, as before.

- **Where it comes from.** Stamina is in the genome: the gene whose sink is the Stamina action gives it, from its weight (−4 to +4 becomes 0 to 1, then kept between `STAMINA_MIN` and 1). The source of that gene does not matter. It is read once, at birth.
- **Always one Stamina gene.** With the action enabled, every genome has exactly one Stamina gene. The random genes of new genomes never target Stamina; instead `WorldGenerations.newCreature()` adds one Stamina gene, with a random stamina between 0 and 1 (uniform), to any new genome without it: the genomes of generation 1 (so they have *Initial genome size* + 1 genes), genomes loaded from older files, and the children of creatures without one. Creatures restored as they were, by resuming a file or by *Update simulation*, keep their genome; without a Stamina gene they have `STAMINA_DEFAULT` (1).
- **Mutation.** When cloning picks the Stamina gene for a point mutation, whatever the mutation mode, only its weight changes: the stamina moves a random amount of at most `STAMINA_MUTATION_STEP` (0.05) up or down. Deletions never remove it, and at least one other gene stays. A point mutation that would turn another gene into a Stamina gene is dropped, and an inserted gene is drawn again until it is not one. So the stamina evolves gradually.
- **Not part of the network.** Stamina genes are left out of the brain: they read no sensor, feed no neuron and do not show in the network diagram. They are not connections, so they cost nothing to think. They count towards *Max genome size*. The Population tab shows the stamina and the gene that sets it above the diagram and in the Genome section.
- **When the brain runs.** Every step the creature adds its stamina to a charge; when the charge reaches 1 the brain runs and 1 is subtracted. A stamina of 0.25 thinks one step in four. The charge starts at a random value at birth, so creatures with the same stamina do not think in the same steps. That draw happens only for stamina below 1, so runs without the Stamina action repeat as before.
- **Inertia.** In the steps it does not think, the creature keeps the urge to move of its last thought and still moves (paying the move costs), but does no other action: no photosynthesis, reproduction or attack.
- **Cost.** The body costs every step, whether the brain runs or not: the basal consumption, a share of the creature's mass (`MASS_BASAL_CONSUMPTION_PER_MASS`). The brain costs only when it runs: in every step the brain runs, the creature pays the cost of each sensor it reads and each action it is connected to (`SENSOR_COSTS` and `ACTION_COSTS`, set below each sensor and action in the Scenario tab; 0 for those without one), `THINK_COST_PER_CONNECTION` for each connection of its network, and `SEARCH_COST_PER_CELL` for each cell its searches read. Only these are saved by a lower stamina: with all of them at 0, a lower stamina only makes the creature slower to react. Whether a high or a low stamina pays off depends on what a thought brings in: a thought that earns more than it costs (a plant's photosynthesis, for example) favours a high stamina.
- **Sensors.** A brain reads its sensors only when it runs, so they show the world at that step. The speed sensors give the move of the step before. The neurons' memory (the previous output) is the one of the previous thought, not of the previous step. The Oscillator (period about 63 steps) is sampled at least every 20 steps with the default `STAMINA_MIN`, often enough to follow it. With the [OscillatorPeriod](#oscillatorperiod) gene the period can be as short as about 16 steps, and a brain with a low stamina then sees a wave it cannot follow.
- **Old genomes.** Enabling the action changes the number of enabled actions, so every action gene of a genome saved with another list of actions points to a different action (see [Gene encoding](#gene-encoding)). Enable it for new runs.

## BirthMass

With the **BirthMass** action enabled, each creature's birth mass is in its genome instead of being the same for all plants or all animals. Without the action every creature has the birth mass of its kind (`MASS_AT_BIRTH_PLANT` or `MASS_AT_BIRTH_ATTACK_PLANT`), as before, and every animal is small. It is a gene like the [Stamina](#stamina) one and follows the same rules.

- **Where it comes from.** The gene whose sink is the BirthMass action multiplies the birth mass of its kind (plant or animal) by a factor read from its weight on a log scale: `MASS_AT_BIRTH_GENE_RANGE ^ (weight / 4)`. With the default range of 4, weight −4 gives ×0.25, weight 0 gives ×1 (the birth mass of its kind), weight 2 gives ×2 and weight 4 almost ×4. The source of the gene does not matter. It is read once, at birth; a genome without a BirthMass gene has the birth mass of its kind.
- **Size.** An animal whose factor is at least `ANIMAL_LARGE_BIRTH_FACTOR` (2, weight 2 with the default range) is a **large animal**, another trophic level: it eats small animals and never plants (see [Creatures → Attack](../model/creatures.md#attack)). Below it, the animal is small. A mutation of the gene that crosses the threshold moves the child to the other level. Random genomes, which get a random weight, start about a quarter of their animals large with the default settings.
- **Always one BirthMass gene.** With the action enabled, every genome has exactly one. The random genes of new genomes never target BirthMass; `WorldGenerations.newCreature()` adds the gene to any new genome without it. A random genome (generation 1 without `POPULATION_DEFAULT_SPECIES`) gets a random weight, so the first generation starts with a spread of birth masses. Any other genome (default species, genomes of older files, children of creatures without one) gets weight 0, so it keeps the birth mass it had. Creatures restored as they were, by resuming a file or by *Update simulation*, keep their genome and their saved birth mass.
- **Mutation.** As with Stamina: a point mutation of the BirthMass gene only moves its weight, so that the birth mass is multiplied or divided by at most `1 + MASS_AT_BIRTH_MUTATION_STEP` (×1.1). Deletions never remove it, no other gene becomes one, and inserted genes are never one.
- **Not part of the network.** BirthMass genes read no sensor, feed no neuron, are not drawn and cost nothing to think. They count towards *Max genome size*. The Population tab shows the birth mass, the factor and the gene above the diagram and in the Genome section.
- **What it changes.** Everything measured in birth mass follows the creature's own: the maximum mass (`MASS_MAX_MULTIPLE_MASS_AT_BIRT`), the mass it needs to reproduce and the cost of each attempt or birth, the cost of moving (`MOVE_COST_PER_MASS`) and of attacking (`ATTACK_COST_PER_MASS`), and the mass needed to move. A child gets its own birth mass, from its own (possibly mutated) gene, from its parent. So a large birth mass means fewer, heavier children, which start with more reserve, can store more and eat heavier prey (`ATTACK_MIN_PREY_MASS_FACTOR`), but pay more for every move and attack, and more basal consumption, which is a share of the mass; a small one means many light children.
- **Water.** With metabolism on, generation-1 creatures take their birth mass from the cloud, so with random genomes the first generation can need up to `MASS_AT_BIRTH_GENE_RANGE` times as much water. The Scenario tab warns when it may not fit.
- **Old genomes.** As with Stamina, enabling the action changes the number of enabled actions, and so what the action genes of saved genomes point to. Enable it for new runs.

## DetectRadius

With the **DetectRadius** action enabled, the radius of each creature's searches is in its genome instead of being `DETECT_RADIUS` for all. Without the action every creature searches within `DETECT_RADIUS`, as before. It is a gene like the [Stamina](#stamina) one and follows the same rules.

- **Where it comes from.** The gene whose sink is the DetectRadius action gives a radius from its weight: −4 to +4 becomes 1 to `DETECT_RADIUS`, linearly, rounded to whole cells (with `DETECT_RADIUS` 9, weight 0 gives 5). The source of the gene does not matter. A genome without a DetectRadius gene searches within `DETECT_RADIUS`. The radius is worked out from the current `DETECT_RADIUS`, so changing the setting reaches the living creatures, also those without the action.
- **What it changes.** Only how far the creature searches: the prey sensors and MoveToPrey, the predator sensors, Threat and FleeOrChase. The proximity sensors are still measured against `DETECT_RADIUS` (see [Detection radius](#detection-radius)). A creature that uses none of them is not affected by its gene, which stays free variation.
- **Why it evolves.** Without `SEARCH_COST_PER_CELL` a larger radius never costs anything, and the radius drifts up to `DETECT_RADIUS`. With it, a search costs the cells it reads: few when a match is near, up to (2R + 1)² − 1 when there is none. So seeing far pays where prey is scarce and costs where it is not, and the gene can find the balance one cell at a time.
- **Always one DetectRadius gene.** With the action enabled, every genome has exactly one. The random genes of new genomes never target DetectRadius; `WorldGenerations.newCreature()` adds the gene to any new genome without it. A random genome gets a random weight, so generation 1 starts with a spread of radii. Any other genome (default species, genomes of older files, children of creatures without one) gets the weight of `DETECT_RADIUS`, the radius it had without the gene.
- **Mutation.** As with Stamina: a point mutation of the DetectRadius gene only moves its weight, so that the radius moves at most `DETECT_RADIUS_MUTATION_STEP` (0.5) cells before rounding. Deletions never remove it, no other gene becomes one, and inserted genes are never one.
- **Not part of the network.** DetectRadius genes read no sensor, feed no neuron, are not drawn and cost nothing to think. They count towards *Max genome size*. The Population tab shows the radius and the gene in the creature panel and above the species diagram.
- **Old genomes.** As with Stamina, enabling the action changes the number of enabled actions, and so what the action genes of saved genomes point to. Enable it for new runs.

## OscillatorPeriod

With the **OscillatorPeriod** action enabled, the period of each creature's Oscillator sensor is in its genome instead of being about 63 steps for all. Without the action the Oscillator is as before. It is a gene like the [BirthMass](#birthmass) one and follows the same rules.

- **Where it comes from.** The gene whose sink is the OscillatorPeriod action gives a factor from its weight, on a log scale: −4 to +4 becomes 1 / `OSCILLATOR_PERIOD_GENE_RANGE` to `OSCILLATOR_PERIOD_GENE_RANGE`, and weight 0 is ×1. The period is 20π steps (about 63) times the factor: with the range 4, from about 16 to about 251 steps. The source of the gene does not matter. A genome without an OscillatorPeriod gene has the factor 1.
- **What it changes.** Only the Oscillator sensor of that creature: `(sin(step / (10 × factor)) + 1) / 2`. The wave still follows the step of the world, not the age of the creature, so two creatures with the same period are in phase. A creature whose brain does not read the Oscillator is not affected by its gene, which stays free variation.
- **Why it evolves.** A rhythm that fits the world: how often a plant tries to reproduce, how long a walker goes one way before turning, a cycle that matches the length of a generation.
- **Always one OscillatorPeriod gene.** With the action enabled, every genome has exactly one. The random genes of new genomes never target OscillatorPeriod; `WorldGenerations.newCreature()` adds the gene to any new genome without it. A random genome gets a random weight, so generation 1 starts with a spread of periods. Any other genome (default species, genomes of older files, children of creatures without one) gets weight 0, the period it had without the gene.
- **Mutation.** As with BirthMass: a point mutation of the OscillatorPeriod gene only moves its weight, so that the period is multiplied or divided by at most 1 + `OSCILLATOR_PERIOD_MUTATION_STEP` (0.1). Deletions never remove it, no other gene becomes one, and inserted genes are never one.
- **Not part of the network.** OscillatorPeriod genes read no sensor, feed no neuron, are not drawn and cost nothing to think. They count towards *Max genome size*. The Population tab shows the period in the creature panel and above the species diagram, and the Lab above the diagram.
- **Old genomes.** As with Stamina, enabling the action changes the number of enabled actions, and so what the action genes of saved genomes point to. Enable it for new runs.

## Gene encoding

A gene is a 32-bit integer ([Genome.ts](../../simulation/creature/brain/Genome.ts)):

| Bits | Field | Meaning |
|---|---|---|
| 31 | source type | 1 = sensor, 0 = internal neuron |
| 24–30 | source id | 7 bits |
| 23 | sink type | 1 = action, 0 = internal neuron |
| 16–22 | sink id | 7 bits |
| 0–15 | weight | `value / 8192 − 4`, so between −4 and +4 |

Ids are reduced with a modulo when the gene is decoded:

- A sensor id is taken modulo the number of **enabled** sensors.
- An action id is taken modulo the number of **enabled** actions.
- A neuron id is taken modulo **Max neurons**.

So the same gene can mean different connections in simulations with different sensors or actions enabled.

### Changing the decoding during a run

**Update simulation** with other enabled sensors, other enabled actions or another Max neurons would rewire every brain, so the genes of the living creatures and the genomes the generation started with are rewritten first (`simulation/creature/brain/geneTranslation.ts`, called from `WorldController.resumeRun()`):

- A **sensor or action** id is replaced by the position of the same sensor or action in the new list.
- A **neuron** id is replaced by the same neuron number. When Max neurons grows, the new neurons are not used at first; mutations of the id bits reach them later.
- An id that already decodes to the same item is left as it is, so unaffected genes do not change.

Two cases cannot keep the brain:

- A gene that uses a sensor or action that is **no longer enabled** is deleted. If every gene of a genome would be deleted, it keeps its first gene unchanged.
- A neuron that is **not below a lower Max neurons** is left as it is, so it is taken modulo the new value and connects to another neuron.

The genomes kept in the draft of the Scenario tab are rewritten the same way at the moment a sensor or action is ticked or unticked, or Max neurons changes (`draftKeepingBrains()` in `simulation/creature/importSpecies.ts`): the species of generation 1 of *Lab Species* (`POPULATION_DEFAULT_SPECIES`) and `plantGenes`. Each rewrite starts from the genes the genome had before the first one, with the settings it had then, so the values in between lose nothing: typing 12 over 3 in Max neurons goes through 1 without folding any neuron, and unticking a sensor or action and ticking it again gives back its genes. A genome edited in any other way (added, or changed under *Constants*) starts again from its own genes. The species listed under *Top species in the loaded file* are rewritten from the settings of the file to those of the draft when they are added.

When the draft would do either to some living creature, the bar at the top of the Scenario tab says how many creatures get a different brain. Loading a file and **Restart** do not translate anything: a file is decoded with its own settings.

The rewritten genes have other codes, so the species keep their members but may get another colour code.

## Known issues

- **Reproduction never succeeds without metabolism.** It needs more than 3 × birth mass, and without metabolism mass never changes (see [Creatures → Reproduction](../model/creatures.md#reproduction)).
- **The genus of a creature is read from its actions and its BirthMass gene only.** Sensors never set the genus, so the "compatible genus" lists of sensors only matter when genomes are built for a given trophic level.
