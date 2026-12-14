# Creatures

Source: [simulation/creature/](../../simulation/creature/), mainly [Creature.ts](../../simulation/creature/Creature.ts).

A creature has:

- a **position** (one cell);
- a **genome** and the **brain** built from it (see [Brain and genome](brain.md));
- a **genus** derived from the genome, and the **trophic level** it belongs to;
- **mass** (only changes with metabolism) and **health**;
- an **id**, its birth step and its age, plus counters used by the selection methods (`distanceCovered`, `goalDistanceAtBirth`, `goalDistanceMin`);
- a **life history**, used only to show it in the Population tab (see [Life history](#life-history)).

## Birth

A creature is created by the population strategy, or by another creature through the **Reproduction** action.

- **Generation 1:** usually a random genome of **Initial genome size** genes. Some strategies build genomes for a given trophic level instead.
- **Later generations:** a copy of the parent's genome, which may mutate (see [Mutation](brain.md#mutation)).
- The **genus** is worked out from the new genome, so a mutation can turn an animal into a plant or the other way round, a still animal into a mobile one, or a small animal into a large one.
- **Birth mass** depends on the kind of creature: `MASS_AT_BIRTH_PLANT` for plants and for `unknown`, `MASS_AT_BIRTH_ATTACK_PLANT` for animals of any size. With the BirthMass action enabled, the creature's BirthMass gene multiplies it (see [BirthMass](../reference/sensors-and-actions.md#birthmass)). Then each creature draws its own factor between 1 − `BIRTH_VARIATION` and 1 + `BIRTH_VARIATION` (±20%), independently of the one of its maximum age, so two creatures of the same species are rarely born with the same mass. Everything this page measures in birth masses uses the creature's own. With metabolism on, generation-1 creatures take that mass from the cloud's water.
- **Health** starts at 100.

## One step

At every step, each living creature runs `computeStep()`, in this order:

1. **Age.** If its age is above its own maximum age, it dies of old age. Each creature draws it at birth: **Maximum age** ± up to `BIRTH_VARIATION` (20%), all values equally likely, so creatures born together do not die in the same step. In generational runs the limit is the smaller of **Maximum age** and *Steps per generation* + 1, so it only applies when **Maximum age** is shorter than the generation: otherwise creatures are replaced first.
2. **Basal metabolism.** It spends `MASS_BASAL_CONSUMPTION_PER_MASS × mass ^ MASS_BASAL_EXPONENT`, with the mass it has, in every step, whether its brain runs or not: the upkeep of its body, so heavier creatures pay more. With the exponent at 1 it is a share of the mass (1% with 0.01); below 1 (0.75 is Kleiber's law) heavier creatures pay less per unit of mass. The genes do not change it. Then, in the steps its brain runs (every step, unless the Stamina action is enabled) it also pays the thinking cost: the cost of each sensor its brain reads and each action it is connected to (`SENSOR_COSTS`, `ACTION_COSTS`; 0 for those without one) and `THINK_COST_PER_CONNECTION` for each connection of its network.
3. **Think and act.** It makes the searches its brain needs (prey, threat, predator) and pays `SEARCH_COST_PER_CELL` for each cell they read, then reads its sensors, runs its network and executes the actions (see [Brain and genome](brain.md)). A creature that the searches leave below its minimum mass dies before acting. Movement actions only add to an *urge to move*. Photosynthesis, Reproduction and Attack happen straight away. With the Stamina action enabled, the brain runs only in a share of the steps equal to the creature's stamina; in the other steps the creature keeps the urge to move of its last thought and does no other action (see [Stamina](../reference/sensors-and-actions.md#stamina)).
4. **Move.** The urge to move is resolved (see [Movement](#movement)).
5. **Distance index.** The `distanceCovered` counter is updated (see [Distance index](#distance-index)), and, with Goal Distance selection, the least distance to the goal (see [Progress to the goal](#progress-to-the-goal)).

A creature that runs out of mass at any point dies, and the rest of its step is skipped. Running out of mass means falling below its minimum mass, `MASS_MIN_MULTIPLE_MASS_AT_BIRTH × birth mass` (10%): the basal consumption is a share of the mass, so it never takes the last of it, and without a minimum a creature that does not eat would linger, too light to move, until it died of age. A creature left below its minimum outside its own step (by its move, or a bite that does not kill it outright) dies when the world takes it out at the end of the step.

The creatures of a generation are processed **one after another**, not all at once. A creature that moves early in the step frees its old cell, or takes a new one, before the next creature acts. Dead creatures are removed from the grid straight away.

## Movement

The movement actions (MoveNorth, MoveSouth, MoveEast, MoveWest, RandomMove, MoveForward) each add a vector to the creature's urge to move. At the end of the step:

```
moveX = tanh(urgeX)          probability of moving one cell in x = |moveX|
moveY = tanh(urgeY)          probability of moving one cell in y = |moveY|
```

- Each axis is decided separately, so a creature can move diagonally.
- The move only happens if the target cell is inside the world and has room for the creature: not an obstacle, and no creature of its kind in it. An animal walks over plants (the two share the cell) but is blocked by another animal; a plant or `unknown` creature that moves is blocked by plants and passes under animals. A diagonal move is also blocked when both cells beside the diagonal are blocked in the same way, so creatures cannot slip between two blocked cells.
- With metabolism on, every attempt costs `MOVE_COST_PER_MASS × birth mass`, also when the target cell is blocked. A creature needs more than `MOVE_MULTIPLE_MASS_AT_BIRTH` plus that cost, times its birth mass, to move, so moving never leaves it without mass; it can leave it below its minimum mass, and then it starves. A creature that is too light does not try and loses nothing.
- A move that fails, because it is blocked or the creature is too light, sets the last movement to (0, 0). MoveForward repeats the last movement, so it stops pushing into a wall or a neighbour instead of trying the same move for ever.

A strong urge (an action output close to 1) makes movement almost certain. A weak one makes it occasional, which is where much of the randomness in early generations comes from.

## Distance index

`distanceCovered` is the fitness used by **Greatest Distance** selection. It does not count every cell travelled. It rewards **long straight runs**:

- When the creature keeps moving in the same direction, a run counter grows, and stops growing at 120. Once the run is longer than 35 steps, each further step adds 1 to `distanceCovered`, also after the counter has reached 120.
- Changing direction resets the run counter.
- Standing still does not take points away: a creature stopped at a wall keeps what it has scored.

The 35 and 120 thresholds are constants in `Creature.ts` and are not in the settings.

## Progress to the goal

The fitness of **Goal Distance** selection. The goal is the reproduction areas of the map. The distance of a cell to the goal is the least number of steps a creature needs to get there along free cells, moving as it really moves: to the 8 neighbours, and diagonally only when one of the two cells beside the diagonal is free. Only obstacles count, not other creatures. In a maze it is the length of the way through the corridors, not the straight line.

- The distances of every cell are computed once for each map, with a breadth-first search from the goal (`simulation/world/grid/goalDistance.ts`), the first time a creature needs them.
- At birth a creature records the distance of its cell (`goalDistanceAtBirth`). After each move it keeps the least distance it has reached (`goalDistanceMin`).
- Its progress is `goalDistanceAtBirth − goalDistanceMin`: how many steps closer to the goal it has been. Moving away does not lower it. A creature that reached the goal has a progress equal to its distance at birth.
- Both values are empty (`null`) with other selection methods, on a map without a reproduction area, and for creatures born in cells cut off from the goal; their progress is 0.

## Mass and metabolism

When **metabolism** is off (the default in the classic scenarios), mass never changes and none of this section applies.

When it is on, mass is the creature's energy:

| Gains mass | Loses mass |
|---|---|
| **Photosynthesis:** takes `PHOTOSYNTHESIS_WATER_UPTAKE_PER_STEP × action output` of water from its cell, or less if it would go over its maximum mass. It gains the [assimilation efficiency](#assimilation-efficiency) of that water. | Basal metabolism, a share of its mass, every step; thinking (sensors, actions, connections, searches), in the steps its brain runs |
| **Attack:** a bite takes from the prey what the attacker lacks to reach its maximum mass, and gains the assimilation efficiency of it. The prey keeps the rest, and dies only if it is left below its minimum mass. | Moving, attacking, reproducing (see [parameters](../reference/parameters.md#metabolism-constants-worldcontrollerdata)), and the bites of predators |

- Mass is capped at `MASS_MAX_MULTIPLE_MASS_AT_BIRT × birth mass`.
- A creature below its minimum mass, `MASS_MIN_MULTIPLE_MASS_AT_BIRTH × birth mass` (10%), starves and dies.
- All mass is water, so it is conserved (see [World → Water](world.md#water)). A child's birth mass comes from its parent; in generational runs, the mass of each new generation comes from the cloud.

### Mass balance

`CreatureMass` adds up every flow of a creature's mass since it was born, and `creatureMassBalance()` puts them together:

```
mass at start + photosynthesis + eaten from plants + eaten from animals
  − basal − thinking − moving − attacking − reproduction cost − given to children − bitten by predators
  = its mass now, or the mass it had when it died
```

| Flow | From → to |
|---|---|
| Mass at start (`startMass`) | Parent or cloud → creature |
| Photosynthesis, eaten from plants and from animals | Cell or prey → creature, after the [assimilation efficiency](#assimilation-efficiency) |
| Basal, thinking, moving, attacking, reproduction cost (`totalBasal` … `totalReproductionCost`) | Creature → cloud |
| Given to children (`totalGivenToChildren`) | Creature → its children |
| Bitten by predators (`takenByPredator`) | Creature → its predators (what they assimilate) and the cloud (the rest) |
| Mass at death (`massAtDeath`) | Creature → its cell |

One flow stays outside the sum, because it never goes through the creature's mass:

- **`totalNotAssimilated`**: what it took from its cell or its prey but sent to the cloud, the share above its assimilation efficiency. What it took is this plus what it gained.

`massAtDeath` is the mass when it died: for a creature that starved, the little it had left, below its minimum mass; 0 if a bite took all of it. The test `MassBalance.test.ts` checks that the balance of every creature ends at its real mass.

### Assimilation efficiency

Not everything a creature takes becomes its own mass. `ASSIMILATION_EFFICIENCY` gives, for each trophic level (plant, small animal, large animal), the share that does, separately for the two ways of gaining mass:

- **`photosynthesis`**: of the water taken from the cell;
- **`prey`**: of the prey's mass, in an attack. Only animals have it, since plants never eat.

The rest goes to the cloud, like the mass spent on metabolism: it is the energy lost between trophic levels. It does not go to the cell, which would water the plants right next to the creature that ate.

- With 1 (the startup value, and the value of any trophic level or source missing from a file) everything becomes mass, as before the setting existed.
- With 0 the creature takes nothing: an animal with photosynthesis 0 cannot photosynthesise, and an attacker with prey 0 does not harm its prey (it only pays the cost of the attack).
- Values are kept between 0 and 1.
- **Uptake and efficiency are separate for photosynthesis.** The uptake stays as it was (`PHOTOSYNTHESIS_WATER_UPTAKE_PER_STEP` per step), and the efficiency is applied to what is taken. So a plant with efficiency 0.5 takes the same water from its cell but grows half as fast. Growth depends only on uptake × efficiency, but the two are not interchangeable: the uptake sets how fast a plant drains its cell, and a low efficiency sends more water to the cloud, as transpiration does in real plants.
- **The maximum mass applies after the efficiency.** A creature takes only as much as fits below its maximum mass once assimilated: room / efficiency, where the room is its maximum mass minus its mass. An animal with prey efficiency 0.5 and room for 1 bites 2 of the prey: it gains 1, 1 goes to the cloud, and the prey keeps the rest.
- Creatures of genus `unknown` have neither photosynthesis nor attack genes, so they have no row.
- Files saved before animals had a size (format 5) had one row for animals (`attack_plant`): it loads as the row of both small and large animals.

### Reproduction

The **Reproduction** action creates a child during the generation, at most `REPRODUCTION_OFFSPRING_MAX_DISTANCE_PERCENT` (4 %) of the world size from the parent. The percentage is rounded to whole cells and is at least 1 cell: 4 cells in the default world of 100, 1 cell in a world of 30.

- The parent needs more than `REPRODUCTION_MULTIPLE_MASS_AT_BIRTH × birth mass`. With metabolism on, it also needs `REPRODUCTION_COST_PER_MASS_DO × birth mass` on top. Without that mass the action does nothing: it is not an attempt and costs nothing.
- The child goes to a free cell **as far from the parent as possible**. Free means free for the parent's kind (see [World](world.md)): an animal's child can be born on a plant, a plant's child under an animal. If a mutation changed the child's kind and its place in that cell is taken, it is not born, as with no free cell. The distance counts steps to any of the 8 neighbours, so the cells at distance *d* form the square ring of side 2*d* + 1 around the parent. The child is born in a free cell of the farthest ring that has one, chosen at random within that ring; if that ring is full, the next one inward is tried, down to the 8 cells around. Obstacles between the parent and the cell do not matter, and cells outside the world do not count. When the distance comes to 1 cell (for example with the setting at 0), the child is born in one of the 8 cells around, as before.
- If no cell within that distance is free, the child is not born. A parent never kills a neighbour to make room: crowded areas limit reproduction.
- A successful reproduction costs `REPRODUCTION_COST_PER_MASS_DO × birth mass`, plus the birth mass handed to the child.
- An attempt with no free cell costs `REPRODUCTION_COST_PER_MASS_TRY × birth mass`.

> **Known issue.** With metabolism off, mass never changes, so it can never exceed `REPRODUCTION_MULTIPLE_MASS_AT_BIRTH` (3) × birth mass. The Reproduction action therefore never succeeds unless metabolism is on.

### Attack

**Attack** fires when its output is above `ACTION_ATTACK_OFFSET` (0.6) and a creature the attacker can eat is in its own cell or in one of the 4 neighbouring cells (N, E, S, W): alive, of a trophic level in the attacker's **diet** (see below), and with at most `1 / ATTACK_MIN_PREY_MASS_FACTOR` (half) of the attacker's mass. The plant under an animal comes first: a small animal standing on a plant it can eat bites that one. Otherwise, if several neighbours can be eaten, one is chosen at random; neighbours that cannot be eaten are skipped, and with none the action does nothing. Plants never eat. The attack:

1. **bites** the target: it takes from it what it lacks to reach its maximum mass, room / efficiency, where the room is its maximum mass minus its mass and the efficiency its [assimilation efficiency](#assimilation-efficiency) for prey, or the whole prey if that is less. It gains the efficiency of what it takes, so it ends at its maximum mass unless the prey had less; the rest goes to the cloud;
2. the target keeps what was not taken, and dies (`attacked`) only if it is left below its minimum mass. A creature at its maximum mass takes nothing;
3. then costs `ATTACK_COST_PER_MASS × birth mass`, whether it bit or not. It is paid after eating, so a creature at its maximum mass ends a little below it. There is no minimum mass to attack: a creature lighter than that cost, after its bite, dies of `basalConsumption` (out of mass).

Without metabolism mass never changes, so the first bite kills the target.

The diet depends only on the [trophic level](#genus-and-trophic-level) ([DIET in genus.ts](../../simulation/creature/genus.ts)):

| Trophic level | Eats |
|---|---|
| plant | nothing |
| small animal | plants and `unknown` creatures |
| large animal | small animals |
| `unknown` | nothing |

So no creature eats another of its own trophic level, and large animals never eat plants. Mobility plays no part. The prey sensors and the MoveToPrey action follow the same rules, so they see exactly what the creature can eat. The Threat sensor and the FleeOrChase action see those, and the creatures that can eat it (see [Threat and FleeOrChase](../reference/sensors-and-actions.md#threat-and-fleeorchase)).

Files saved before format 5 could have `ATTACK_SAME_GENUS`, which let animals eat other species of animals. It no longer exists: animals eat other animals only when they are large.

## Genus and trophic level

The genus is worked out once, at birth, from the genome ([genus.ts](../../simulation/creature/genus.ts)). Three things decide it:

- **Kind.** A creature whose brain is connected to **Attack** is an animal; otherwise, one connected to **Photosynthesis** is a plant; otherwise it is `unknown`. A creature connected to both is an animal.
- **Size** (animals only). An animal is **large** when its BirthMass gene multiplies its birth mass by at least `ANIMAL_LARGE_BIRTH_FACTOR` (2), and **small** otherwise. Without the BirthMass action every animal is small (see [BirthMass](../reference/sensors-and-actions.md#birthmass)).
- **Mobility** (animals only). An animal is **mobile** when its brain is connected to a movement action (MoveNorth, MoveSouth, MoveEast, MoveWest, RandomMove, MoveForward, MoveToPrey or FleeOrChase), and **still** otherwise.

Only the final connections count: a gene that the brain prunes does not make a creature an animal or mobile.

| Genus | Trophic level | Common name |
|---|---|---|
| `plant` | `plant` | plant |
| `animal_small_still` | `animal_small` | small still animal |
| `animal_small_mobile` | `animal_small` | small mobile animal |
| `animal_large_still` | `animal_large` | large still animal |
| `animal_large_mobile` | `animal_large` | large mobile animal |
| `unknown` | `unknown` | — |

The **trophic level** decides what a creature eats (see the diet under [Attack](#attack)), and the settings that have a value for each level use it (`ASSIMILATION_EFFICIENCY`). Mobility only shows in the colours, the labels and the logs.

The size is genetic, so every member of a species has the same genus. A mutation of the BirthMass gene can move a child to the other size, and so to the other trophic level, just as a mutation can turn an animal into a plant.

There used to be other genera: the carnivore (`attack_animal`), with its own action, AttackAnimal, and before format 5 one genus for all animals (`attack_plant`). Files saved with them load: carnivores as animals, and the animal settings as those of small animals (see [Save format](../development/serialization.md#compatibility)).

## Species

A **species** is a lineage: a genome and the species it came from ([speciesId.ts](../../simulation/creature/speciesId.ts)). A child born with exactly its parent's genome keeps its parent's species; a child with another genome starts a new species whose id is computed from its genes and its parent's species; a creature without a parent starts a root species. Every creature carries `speciesId` and `speciesParentId`, and the engine keeps the species seen in the current generation in a [SpeciesRegistry](../../simulation/generations/SpeciesRegistry.ts) for the log. The Population tab groups the creatures by `speciesId` at the start of every generation. See [The log files](../reference/log-file.md#species). A species' colour is computed from the values of its genes, so close relatives often have similar colours.

## Death

A creature dies when:

- its mass falls below its minimum, `MASS_MIN_MULTIPLE_MASS_AT_BIRTH × birth mass` (metabolism only): it starves;
- its health reaches 0. Nothing lowers health at present;
- a bite leaves it below its minimum mass;
- it is older than its own maximum age, **Maximum age** ± `BIRTH_VARIATION` (in generational runs, only when it is shorter than the generation).

When it dies, its remaining mass goes back to its cell as water, and it is removed from the grid. In the classic model creatures do not die during a generation: they simply fail to be selected at the end.

## Life history

Each creature keeps these values. Nothing in the simulation reads them; they are shown in the [Population tab](../user/population-and-brains.md#selected-creature).

| Field | Meaning |
|---|---|
| `parentId`, `parentBirthGen` | The creature its genome was copied from, and the generation that parent was born in. Both are set by `newCreature()` when it gets a parent: through the Reproduction action, or by the population strategy at the start of a generation. They are `null` for random genomes of generation 1. Most selection methods restart the ids at 1 every generation, so the id alone does not identify the parent. |
| `birthGen` | The generation it was born in. `stepBirth` is the step within that generation. |
| `childrenCount` | How many creatures got their genome from it. |
| `attackCount` | Attack actions executed. |
| `plantBiteCount`, `animalBiteCount` | Bites that took mass from a prey, split by the prey's genus like the mass eaten: plants, and the other genera (small animals for a large animal, `unknown` for a small one). |
| `plantKillCount`, `animalKillCount` | Of those bites, the ones that left the prey below its minimum mass, so killed it. `killCount` is their sum. |
| `waterFromPhotosynthesis` | Total mass gained by Photosynthesis: the water taken from its cell times the [assimilation efficiency](#assimilation-efficiency). |
| `waterFromPlants`, `waterFromAnimals` | Total mass gained from its bites, split by the prey's genus: plants, and the other genera (small animals, or `unknown`). Each bite gains what fitted below its maximum mass. |
| `deathCause`, `deathStep`, `deathGen` | Set the first time `die()` runs: `old`, `basalConsumption` (out of mass, also by the cost of an attack), `attacked`, `health`, `replaced` (another creature was [placed on its cell](../user/lab.md#placing-creatures-on-the-world)). Creatures replaced at the end of a generation never die, so these stay `null`. |
| `killedBySpecies` | For `attacked`, the species of the attacker. |

**Update simulation** keeps these values, also when it applies a new map. Save files do not store them, so creatures loaded from a file start with an empty history.
