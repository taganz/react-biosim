# Classroom page about speciation (/aula/especies)

*¿Cómo nace una especie?*: a page for secondary-school students, in Spanish, with an English version at `/en/aula/especies` and a Catalan one at `/ca/aula/especies`. It is built like the [classroom pages about evolution](classroom-evolution-pages.md) (same layout, controls and engine, by generations). It fits the *Evolución* block of Biología y Geología in 4.º de ESO (LOMLOE). Teacher sheets: [aula-especies-ficha-docente.md](aula-especies-ficha-docente.md), in English [aula-especies-teacher-sheet.md](aula-especies-teacher-sheet.md).

## What the student sees

All the creatures start as **one species**, with the same four genes: they wander at random and go neither up nor down. At the end of each generation those in a green safe zone have children, which inherit their genes with some mutations. Two options:

| Option | Values | What it does |
|---|---|---|
| *Barrera* | *Con montaña*, *Sin montaña* | With the mountain, two brown columns down the middle that nobody crosses, and each half is a spawn zone, so the children are born on their parents' side. Without it the children are born anywhere (gene flow) |
| *Ambientes* | *Distintos (arriba y abajo)*, *Iguales (arriba los dos)* | Where the safe strip of each half is: at the top on the left, and at the bottom or the top on the right |

The creatures are coloured by their genes, so a lineage that changes changes colour. The chart has two lines: the share that reaches a safe zone, and the **genes in common** between the two halves. The messages say when the halves share less than half of their genes and when they share hardly any. A run lasts 60 generations.

## The scenario

Built in [simulation/aula/speciationScenario.ts](../../simulation/aula/speciationScenario.ts) from the startup settings with overrides: a 64 × 64 world, 400 creatures, 80 steps per generation, no metabolism, the *Lab Species* strategy with one species of four genes (Random → RandomMove, Oscillator → MoveEast and → MoveWest, Age → RandomMove), point mutations 0.03 and insertions or deletions 0.01, at most 6 genes, selection *Inside Reproduction Area*. The safe strips are 12 cells high.

Genes in common: all the genes of the creatures on each side are counted, and for each gene the smaller of its shares on the left and on the right is added up. 100 % when both sides carry the same genes in the same shares, 0 when they have none in common.

What it gives, from [experiments/speciation-tune.ts](../../experiments/speciation-tune.ts) (8 seeds with the mountain, 3 without), after 60 generations:

| | Different environments | Same environments |
|---|---|---|
| Mountain | Genes in common usually 0 by generation 10–20; in some runs they fall slowly, to 15–40 %. 80–90 % reach a zone | Fall more slowly, to 0–17 %. 85–93 % reach a zone |
| No mountain | Stay at 80–95 %; only 55–75 % reach a zone | Stay at 80–96 %; 86–94 % reach a zone |

```bash
npx tsx experiments/speciation-tune.ts barrier=mountain environments=different generations=60 seeds=1-8
```

## Code

| File | Role |
|---|---|
| [app/aula/especies/page.tsx](../../app/aula/especies/page.tsx), [app/en/aula/especies/page.tsx](../../app/en/aula/especies/page.tsx), [app/ca/aula/especies/page.tsx](../../app/ca/aula/especies/page.tsx) | The routes |
| [components/aula/SpeciationApp.tsx](../../components/aula/SpeciationApp.tsx) | The config of the page for [EvolutionApp](../../components/aula/EvolutionApp.tsx), in Spanish and English |
| [simulation/aula/speciationScenario.ts](../../simulation/aula/speciationScenario.ts) | The scenario and the measure |
| [__tests__/speciationScenario.test.ts](../../__tests__/speciationScenario.test.ts) | The overrides are valid; with seed 1 the halves split with the mountain and stay alike without it |
