# Classroom page about genes and behaviour (/aula/genes)

*De los genes al comportamiento*: a page for secondary-school students, in Spanish, with an English version at `/en/aula/genes` and a Catalan one at `/ca/aula/genes`. The student writes the genes of a creature and runs copies of it in a challenge. It fits the blocks *Genética molecular* and *Evolución* of Biología y Geología in 4.º de ESO (LOMLOE): gene, genotype and phenotype, mutation. Teacher sheets: [aula-genes-ficha-docente.md](aula-genes-ficha-docente.md), in English [aula-genes-teacher-sheet.md](aula-genes-teacher-sheet.md).

## What the student sees

Same header, links, colours, panels and activity boxes as the other classroom pages, but no generations: one test is one run of copies.

| Part | What it does |
|---|---|
| **El reto** | *Ir a la derecha* (born in the middle, goal a strip on the right), *Ir a la esquina* (born in the middle, goal the top-left corner) or *Quedarse en el centro* (born on both edges, goal the middle strip) |
| **1. Escribe los genes** | Three genes, each a rule *Si siento [sense] entonces [action] con fuerza [−4…+4]*, or off. Senses: *azar*, *posición horizontal*, *posición vertical*, *edad*, *oscilador*; actions: up, down, right, left, at random. Each gene that is on shows its code (8 hexadecimal digits), and the genome its whole code (*su «ADN»*) |
| **🧬 Mutación** | Changes one thing of one gene that is on, at random (its sense, its action or its strength), and marks it; with every gene off, it turns the first one on at random. **🎲 Genes al azar** gives three random genes |
| **Su cerebro** | The network of the genes ([NetworkDiagram](../../components/simulation/tabs/population/NetworkDiagram.tsx)), with the names of the page |
| **The world** | Before a test, the copies waiting where they are born (a preview, which follows every change of the genes or the challenge). **▶ Probar** runs them; the result says how many of the 30 ended in the green goal, with a hint |
| **Tus pruebas** | The last six tests, with the challenge, the genes and the result, to compare. Nothing is saved |

## The scenario

[simulation/aula/genesScenario.ts](../../simulation/aula/genesScenario.ts): a 40 × 40 world, 80 steps, 30 copies without mutations (`GenerationsWorld.startCopies`, paused for the preview), born in the spawn areas of the challenge; the score is the copies standing in its reproduction area at the last step. A rule is a real gene: a direct connection from one of the five sensors to one of the five actions (`encodeGene`), in the order of the tables, without inner neurons.

Solutions, from [experiments/genes-tune.ts](../../experiments/genes-tune.ts) (seeds 1–5):

| Challenge | Genes | In the goal, of 30 |
|---|---|---|
| Right | chance → right, any positive strength | 29–30 |
| Corner | chance → up (+4) and chance → left (+4) | 25–28; with one of them, 0 |
| Middle (a strip of 12 columns) | chance → right (+2) and horizontal position → left (+2) | 25–28; with +4/+2, about 16; +4/+4, about 10; one gene, 0 |

```bash
npx tsx experiments/genes-tune.ts challenge=middle rules="Random>MoveEast:2,HorizontalPosition>MoveWest:2"
```

## Code

| File | Role |
|---|---|
| [app/aula/genes/page.tsx](../../app/aula/genes/page.tsx), [app/en/aula/genes/page.tsx](../../app/en/aula/genes/page.tsx), [app/ca/aula/genes/page.tsx](../../app/ca/aula/genes/page.tsx) | The routes |
| [components/aula/GenesApp.tsx](../../components/aula/GenesApp.tsx) | The page, in Spanish and English |
| [simulation/aula/genesScenario.ts](../../simulation/aula/genesScenario.ts) | The challenges, the rules and their genes, the mutation and the measure |
| [__tests__/genesScenario.test.ts](../../__tests__/genesScenario.test.ts) | A rule drives the sense and action it names; a mutation changes one thing; each challenge is solved by the genes above and not by fewer |
