# Known issues and to-do

This is a hobby project, built for fun and to learn new technologies. Expect some rough edges.

## Known bugs

Checked against the code in December 2026. Each item links to the page that explains it. Fixed bugs are removed from this page: see the [changelog](changelog.md) and the git history.

### Simulation

| Bug | Effect | Details |
|---|---|---|
| **Reproduction never succeeds without metabolism** | It needs more than 3 × birth mass, and without metabolism mass never changes. | [Creatures](model/creatures.md#reproduction) |
| **Nothing lowers health** | The health areas, the only thing that changed it, became rain areas, so health stays at its maximum and no creature dies of it. | [Creatures](model/creatures.md) |
| **Files saved before October 2026 resume with young creatures and full cells** | They have no creature `age` and no `cellWater`. Every creature starts again at age 0 and every cell gets the first rain, so the first resumed generations of a continuous run have few deaths. Save the run again to get a file with both. | [Save format](development/serialization.md) |

### User interface

None known.

### Translations

The simulator, the gallery and the headless launcher are in English, Spanish and Catalan (see [Getting started](user/getting-started.md#language)). Some texts stay in English in every language:

- The names of sensors and actions, the names of species, and the setting names of the Constants section and of the log columns.
- Messages written by the engine: the reasons a file cannot be loaded, the problems the genome editor finds with a connection, and the warnings of the headless runner.
- The log analysis page (`/log-analysis.html`), the command-line runner, the files the app writes, and this documentation.

The classroom pages `/aula/competencia`, `/aula/especies`, `/aula/deriva` and `/aula/genes` are only in Spanish and English: in Catalan their links are left out of the classroom menu, and their language links do not offer Catalan.

The pages are drawn in English first and switch to the chosen language as soon as they load, so the English texts show for a moment. Status messages already on screen keep the language they were written in until they are replaced.

## To be completed

- Remove the Google Analytics and Clarity tags

## Ideas

- Does a metabolic cost for brain size lead to smaller networks?
- Phylogenetic tree
- Diversity graph: the number of species in each generation
