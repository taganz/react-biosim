# From genes to behaviour: teacher sheet

Page: `/en/aula/genes` of the simulator (Spanish: `/aula/genes`). Technical description: [classroom-genes-page.md](classroom-genes-page.md). Spanish version of this sheet: [aula-genes-ficha-docente.md](aula-genes-ficha-docente.md).

## Curriculum fit

- **Subject:** Biology and Geology, 4.º de ESO in Spain (LOMLOE), *Molecular genetics* and *Evolution* blocks; it fits any secondary course on genes and heredity.
- **Content:** what a gene is and what information it carries; genotype and phenotype; mutations and their effects (most harmful or neutral); traits that depend on several genes; the influence of environment and chance.
- **Skills:** computational thinking ("if… then…" rules), making and testing hypotheses, comparing tests.
- **Time:** one 50-minute session, in pairs, with a computer or tablet per pair.

## How the model works

- The student writes up to **three genes**. Each gene is a rule: "**if** I sense this, **then** I do this, **with this strength**". The strength goes from −4 to +4: positive, the more it senses the more it does it; negative, it holds it back; 0, it does nothing.
- Senses: **chance** (a different number at each step), **horizontal position** (0 left, 1 right), **vertical position** (0 top, 1 bottom), **age** (0 at birth, 1 at the end) and **oscillator** (goes up and down like a wave). Actions: go up, down, right, left or move at random.
- Each gene is also shown as its **code** (8 hexadecimal digits): it is the simulator's real gene. The brain is drawn below.
- **Try** releases 30 exact copies, without mutations, and counts how many end in the green zone after 80 steps. **Mutation** changes one thing of one gene at random.

## Activities and what to look for

| Activity | What the student does | What they should see | Concept |
|---|---|---|---|
| 1. One gene, one behaviour | Right challenge with "chance → go right (+4)"; then +1 and −4 | With +4 and +1 nearly all get there; with −4 they do not move | A gene carries an instruction; the strength (the "allele") changes the effect |
| 2. Two genes at once | Corner challenge | With one gene none get there; with "chance → up" and "chance → left", 25–28 of 30 | A trait may depend on **several genes** |
| 3. Mutations | Mutate genes that work, several times | Most mutations break the behaviour; some change nothing (neutral); they hardly ever improve it | Mutations are **random**; that is why nearly all are harmful or neutral |
| 4. Same genes, same behaviour? | Slow speed with the chance sense; Repeat | Identical copies take different paths, and the result varies a little | The phenotype depends on the genotype, the **environment** (where it is born) and **chance** |
| 5. Stay in the middle | Two genes that pull opposite ways; tune the strengths | "chance → right (+2)" and "horizontal position → left (+2)": 25–28 of 30; with different strengths, fewer | Genes **interact**; the balance depends on how much each one weighs |
| 6. From genotype to phenotype | Compare the list of tests | Different genomes can give the same behaviour | Genotype ≠ phenotype; different genotypes, same phenotype |

## Questions for the discussion

- What is a gene here? And in a living thing? How are they alike and how not?
- If most mutations are harmful, how can evolution produce complex behaviour? (Link it to `/aula/seleccion` and `/aula/laberinto`.)
- Why do two identical twins not behave exactly the same?
- In the middle challenge, what would happen if one gene were much stronger than the other?

## Tips

- Have them write the rule in words before touching the menus: "if I sense chance, I go right".
- The *Slow* speed lets them follow one copy.
- The *Your tests* list is for comparing without writing down; it is not saved, and neither is what they write in the activities: have them copy it into their notebook.
- A simplification worth saying: in living things a gene codes for a protein, not a rule of behaviour; behaviour comes from many genes and from the environment.
