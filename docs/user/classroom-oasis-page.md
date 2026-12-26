# Classroom page about deserts and oases (/aula/oasis)

`/aula/oasis`, *Desierto y oasis: ¿dónde hay vida?*, is a page for secondary-school students, in Spanish, with an English version at `/en/aula/oasis` and a Catalan one at `/ca/aula/oasis`. The food chain of `/aula/ecosistema` lives in a desert where it only rains on the oases. Plants grow only there, and the animals stay near them. The student compares one large oasis, the same area broken into four small ones, and one small one, and can bring a drought that shrinks the oases in the middle of a run.

It fits the *Ecología y sostenibilidad* block of Biología y Geología in 1.º and 3.º de ESO (LOMLOE): abiotic factors (water) as limiting factors, the distribution of living things, habitat size and fragmentation, desertification. It is a continuous page like [/aula/ecosistema](classroom-page.md) and [/aula/poblaciones](classroom-growth-page.md): same layout, same food chain. Teacher sheets: [aula-oasis-ficha-docente.md](aula-oasis-ficha-docente.md), in English [aula-oasis-teacher-sheet.md](aula-oasis-teacher-sheet.md).

## What the student sees

| Part | What it does |
|---|---|
| **1. Prepara la prueba** | Two settings: *Oasis* (Uno grande, Cuatro pequeños, Uno pequeño) and *Quién vive* (Solo plantas, Plantas y herbívoros, Las tres). Before a run the world is a **preview** that follows the settings; **Empezar** runs it, **Pausa** / **Seguir** pause it, **Preparar otra prueba** ends it. **☀️ Sequía**, once per run while it lasts, shrinks every oasis to half its width. |
| **The world** | The water of the empty cells in light blue, so the oases are blue and the desert grey, as cells dry up they turn grey. Plants green, herbivores dark blue, carnivores red. Below it, how many of each kind are alive, and the day. With four oases, a line says in how many of them each kind is left (*plantas: 3 de 4*). |
| **2. Observa** | The day (*Día 640 de 2.000*), the speed, and a chart per kind on a fixed axis of 2,000 days. The day of the drought is a dashed vertical line. The previous run stays in grey, dashed, with its settings written under the chart. A run stops by itself at day 2,000. |
| **Messages** | When the drought came, when a kind dies out, when every living thing has died (the world is then hidden behind a message), and when the run is over. |
| **Actividades** | Five activities with a box to write in, which is never saved: where plants grow, animals follow their food, a small oasis, an oasis broken into four, the drought. |

Every run is different: the seed is new each time.

## The scenario

The page uses the base of `/aula/ecosistema`, [public/aula/escenario.sim](../../public/aula/escenario.sim), or the built-in one of `/aula/ecosistema` when it is missing (the page then says it is not tuned for this activity). [`applyOasisOptions()`](../../simulation/aula/oasisScenario.ts) turns it into a run:

| What | Value |
|---|---|
| Map | Replaced: no rock, and for each oasis a round rain area (`EllipseRainArea`) and a square spawn area inside it (zone 1). The large oasis is 56 % of the world wide, in the middle (a quarter of the world); the small ones are half as wide (a quarter of its area), in the middle of each quarter of the world (four) or of the world (one). `rainTypeZones`: the rain of the world falls on the oases only. |
| Species of generation 1 | The kinds that live, half of their counts in the base (`OASIS_TUNING.start`) times the area of the oases over that of the large one (a quarter with *Uno pequeño*, so that they fit in it), all born in zone 1, inside the oases: 944 plants, 38 herbivores and 19 carnivores with the large oasis or the four, 236, 9 and 5 with the small one |
| Plant upkeep | `ACTION_COSTS.Photosynthesis` 0.02 (`OASIS_TUNING.plantUpkeep`). Only plants have the gene, so animals pay nothing. See below. |
| Seed distance | `REPRODUCTION_OFFSPRING_MAX_DISTANCE_PERCENT` 2 instead of 7 (`OASIS_TUNING.seedDistance`). See below. |
| Drought | The map of [`oasisMap(oases, true)`](../../simulation/aula/oasisScenario.ts): every oasis `OASIS_TUNING.drought` (0.5) as wide, applied with a hot change that keeps the creatures and the water of the cells ([`applyDrought()`](../../simulation/aula/oasisScenario.ts)). It stops raining outside the smaller oases, and their cells dry up as plants drink and water evaporates. |
| Everything else | As on `/aula/ecosistema`: the base's water and settings, a new seed every run, trophic level colours |

### Seeds in the desert

Children are born as far from their parent as they can, up to the seed distance, so the plants at the edge of an oasis keep throwing seeds into the desert. A seed takes its mass from its parent, not from its cell, so it is born even on a dry cell; there it cannot grow. The base has no upkeep (no basal consumption, no costs), so those plants never died: with a seed distance of 7 the large oasis had a ring of about 1,700 stunted plants around its 2,500, and they fed the herbivores in the desert.

Two changes fix it. A seed distance of 2 leaves a ring two cells wide (about 450 plants), close enough to the edge to read as its border. And a cost on Photosynthesis, which only plants have, makes a plant on a dry cell lose mass until it dies. The cost is paid only in the steps its brain runs (the plant of the base has a Stamina gene), so it has to be high enough for the drought to show in a few hundred days, and low enough for plants to outgrow the grazing: at 0.04 the plants of the large oasis fell to a few hundred under the herbivores, and at 0.005 the plants outside a drought oasis lived on for most of the run.

### Measured values

The three species, 2,000 days, seeds 1 to 6 ([experiments/oasis-tune.ts](../../experiments/oasis-tune.ts)):

| Oasis | What happens |
|---|---|
| Uno grande | All three hold on in 6 of 6 runs: plants mostly 1,300–2,900, herbivores 10–200, carnivores 20–60. Now and then the herbivores multiply and bring the plants down to a few hundred for a while |
| Cuatro pequeños | Each oasis has its own ups and downs. By day 2,000, 1 to 3 of the 4 oases still have plants, and an oasis that lost them never gets them back: seeds cannot cross the 20 cells of desert between them. Herbivores and carnivores wander between oases and die out in some. Carnivores were down to 0–1 in 2 of 6 runs |
| Uno pequeño | About a quarter as many of each. The herbivores ate every plant in 5 of 6 runs, between day 750 and day 2,000; then they starve, and the carnivores after them (by day 2,000, 1 to 7 carnivores were left, and in 2 runs no herbivore) |
| Uno grande with a drought on day 800 | The plants fall from about 1,900 to about 850 (what the smaller oasis holds) in 400–600 days; the herbivores fall to a handful, and the carnivores, slowly, from about 35 to 4–15 by day 2,000. None died out in 6 runs |

With *Plantas y herbívoros* the herbivores eat every plant by day 500 and starve by day 1,500–2,000, as on `/aula/poblaciones`. With *Solo plantas* the large oasis fills in about 500 days: about 2,930 plants, 2,470 inside and the rest on its edge.

### Trying settings from the command line

```bash
npx tsx experiments/oasis-tune.ts oases=four life=all steps=2000 every=250 seed=2
npx tsx experiments/oasis-tune.ts oases=large drought=800 every=100
npx tsx experiments/oasis-tune.ts upkeep=0.04 seed_d=7 d=0.5 start=0.3
sh experiments/oasis-batch.sh "1 2 3 4" oases=small life=all steps=2000 every=250
npx tsx experiments/oasis-where.ts oases=large life=plants upkeep=0.02 seed_d=2
```

`oasis-tune.ts` prints the plants, herbivores and carnivores every `every` days (with four oases, also each oasis), `drought=` brings the drought on that day, and `upkeep`, `seed_d` (seed distance), `d` (diameter of the large oasis) and `start` (the share of the base's counts) replace the values of `OASIS_TUNING`. `oasis-batch.sh` runs it for several seeds in parallel. `oasis-where.ts` counts the living things inside and outside the oases, their mean mass and the wet cells. If you change `public/aula/escenario.sim` for `/aula/ecosistema`, run them again: this page depends on the same file.

## The code

| File | What |
|---|---|
| [simulation/aula/oasisScenario.ts](../../simulation/aula/oasisScenario.ts) | The options, the map of the oases, the drought and the count by oasis |
| [simulation/aula/AulaWorld.ts](../../simulation/aula/AulaWorld.ts) | The engine of the continuous classroom pages; this page gives it its scenario (`AulaScenario`): a last day, and the water shown in light blue. `changeWorld()` applies the drought without starting a new run |
| [simulation/world/WorldCanvas.ts](../../simulation/world/WorldCanvas.ts) | `showWater` and `waterColor`, the colour of a full cell |
| [components/aula/OasisApp.tsx](../../components/aula/OasisApp.tsx) | The page, its texts in both languages, the activities |
| [components/aula/AulaChart.tsx](../../components/aula/AulaChart.tsx) | The charts, with the previous run and the line of the drought (`events`) |
| [app/aula/oasis/page.tsx](../../app/aula/oasis/page.tsx), [app/en/aula/oasis/page.tsx](../../app/en/aula/oasis/page.tsx), [app/ca/aula/oasis/page.tsx](../../app/ca/aula/oasis/page.tsx) | The routes |
