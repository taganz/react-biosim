# Classroom page about competition (/aula/competencia)

*¿Pueden vivir juntas? La competencia*: a page for secondary-school students, in Spanish, with an English version at `/en/aula/competencia` and a Catalan one at `/ca/aula/competencia`. It is built like the [classroom pages about evolution](classroom-evolution-pages.md) (same layout, controls and engine, by generations). It fits the *Ecología* block of Biología y Geología in ESO (LOMLOE). Teacher sheets: [aula-competencia-ficha-docente.md](aula-competencia-ficha-docente.md), in English [aula-competencia-teacher-sheet.md](aula-competencia-teacher-sheet.md).

## What the student sees

Two species, **blue** and **orange**, half each, which never mutate. At the end of each generation those on the green food have children. Only one creature fits in a cell, and the food has room for fewer creatures than there are, so the two species compete for it. Two options:

| Option | Values | What it does |
|---|---|---|
| *Qué comen* | *Lo mismo*, *Cosas distintas* | One food strip on the left that both seek, or one on each side: the blue ones go left and the orange ones right (two niches) |
| *Quién es más rápida* | *Las azules*, *Ninguna: igual de rápidas* | The orange ones are slower, or just as fast. The faster ones reach the food first and take its cells |

The chart has the two species in one panel (the share of the population of each, 0–100 %), with the previous run in grey. The boxes under the world give the generation and the share of each species. The messages say when a species disappears and, at the end, whether both are still there. A run lasts 40 generations.

## The scenario

Built in [simulation/aula/competitionScenario.ts](../../simulation/aula/competitionScenario.ts) from the startup settings with overrides (`COMPETITION_TUNING`): a 40 × 40 world, 200 creatures, 50 steps per generation, no metabolism, the *Lab Species* strategy with two species (`mutates: false`), selection *Inside Reproduction Area*. Each food strip is 2 columns wide (80 cells). Each species has three genes from the Random sensor: one that moves it (west at weight 3.9 for the blue ones; west or east, at 3.9 or 1.2, for the orange ones), one RandomMove gene at weight 1 that spreads them along the strip, and a marker gene, a tiny pull north (blue) or south (orange), which tells them apart. The page colours the creatures by species (`colorOf`).

What it gives, from [experiments/competition-tune.ts](../../experiments/competition-tune.ts) (12 seeds each), over 40 generations:

| | Blue ones faster | Just as fast |
|---|---|---|
| Same food | The orange ones disappear between generations 11 and 29, nearly always 12–20 | The shares wander by chance; at the end anything, and now and then one disappears |
| Different food | Both stay; the orange ones settle between 5 and 30 % | Both stay near 50 % |

```bash
npx tsx experiments/competition-tune.ts food=same speed=blue generations=40 seeds=1-12 quiet=1
```

## Code

| File | Role |
|---|---|
| [app/aula/competencia/page.tsx](../../app/aula/competencia/page.tsx), [app/en/aula/competencia/page.tsx](../../app/en/aula/competencia/page.tsx), [app/ca/aula/competencia/page.tsx](../../app/ca/aula/competencia/page.tsx) | The routes |
| [components/aula/CompetitionApp.tsx](../../components/aula/CompetitionApp.tsx) | The config of the page for [EvolutionApp](../../components/aula/EvolutionApp.tsx), in Spanish and English |
| [simulation/aula/competitionScenario.ts](../../simulation/aula/competitionScenario.ts) | The scenario, the species, their colour and the measure |
| [__tests__/competitionScenario.test.ts](../../__tests__/competitionScenario.test.ts) | The overrides are valid; generation 1 is half and half; with seed 1 the orange ones disappear with the same food and stay with different food |
