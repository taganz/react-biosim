# Changelog

The version of the app is the `version` of `package.json`. It is written in the files the app saves (`appVersion` in `.sim` files and in species files), so a file tells which version made it, and importing species from an older version warns that their brains may behave differently.

When to raise it:

- **Minor** (0.1.0 → 0.2.0): a change to what a genome does, so the same species would behave differently. For example: the range or meaning of a sensor, what an action does or what it costs, energy, mass, metabolism, reproduction or death, or how genes are decoded into a network.
- **Patch** (0.1.0 → 0.1.1): fixes and interface changes that leave every brain as it was. Not every patch needs an entry here.
- **Major**: only if files of older versions stop making sense.

Raise it with `npm version minor --no-git-tag-version` (or `patch`), and add an entry at the top of this page in the same commit. A test (`__tests__/appVersion.test.ts`) checks that the first entry is the version of `package.json`.

Each entry lists what changes for brains and species first, then the rest.

## 0.2.2

No change to what genomes do.

- **Animal Mass Eaten selection.** A new selection method keeps the living creatures that gained the most mass eating other animals, as many as 5% of all creatures. It is the predator counterpart of *Plant Mass Eaten*.

## 0.2.1

No change to what genomes do.

- **Numbered spawn zones.** Every spawn area has a zone number (`zone`, saved with the area); areas with the same number are one zone. Areas of older files take numbers by drawing order, so they place creatures as before.
- **A zone for each species of the scenario.** An entry of `POPULATION_DEFAULT_SPECIES` can have a `zone`: its creatures of generation 1 (Default Species) and its fixed copies are born in that zone. Without one they share all the areas, as before.
- **Lineages remember the zone number**, not the position of the area, so reordering spawn areas no longer moves them. The `spawnZone` column of the log is now that number, from 1.
- **Map editor:** a spawn area has a **Spawn zone** field, and its number is drawn on the area, in the editor and on the world.
- **Lab:** a marked species has a **Spawn zone** list, with warnings for a zone the map does not have and for a zone with more creatures than cells. In a continuous run the **Fixed species** mark is hidden, and kept.

## 0.2.0

- **A starving creature dies.** Below `MASS_MIN_MULTIPLE_MASS_AT_BIRTH × birth mass` (new setting, 0.1; files saved without it take 0.1) a creature dies out of mass (`basalConsumption`), and a bite that leaves its prey below that minimum kills it (`attacked`). Since the basal consumption became a share of the mass it never took the last of it, so an animal that did not eat lost mass until it was too light to move and stayed on its cell until it died of age. Plants and animals that used to linger at a few percent of their birth mass now die and free their cell; set the minimum to 0 for the old behaviour.
- **The speed sensors are centred on 0.** `HorizontalSpeed` and `VerticalSpeed` give −1, 0 and +1 for the last move, instead of biosim4's 0, 0.5 and 1, where a creature standing still read 0.5, a hidden bias. Genomes that read them behave differently (see [Changes to the biosim4 model](model/README.md#changes-to-the-biosim4-model)).

## 0.1.0

The first numbered version. Files saved before it have no `appVersion`, and species files start recording it with this version. Older files are treated as 0.1.0 or earlier.
