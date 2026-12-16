# Can evolution solve a maze?: teacher sheet

Page: `/en/aula/laberinto` of the simulator (in Spanish: `/aula/laberinto`). Technical description: [classroom-evolution-pages.md](classroom-evolution-pages.md). Spanish version of this sheet: [aula-laberinto-ficha-docente.md](aula-laberinto-ficha-docente.md).

## Curriculum fit

- **Subject:** Biology and Geology, 4th year of lower secondary (4.º ESO in Spain, LOMLOE), *Evolution* block. It also works in the first year of upper secondary (1.º Bachillerato).
- **Content:** selection is cumulative: small improvements that are inherited and add up, generation after generation. The difference between chance (mutations) and selection (not random). Evolution has no goal and does not plan: it can get stuck (local optima).
- **Skills:** forming hypotheses, reading charts, weighing the role of chance by repeating a test.
- **Length:** one 50-minute session, in pairs. It can follow the page *Who survives?*.

## How the model works

- The creatures are born in the left strip (yellow). The exit is the right strip (green). The walls are dark grey.
- They move according to their genes, which are random in the first generation. They sense their position, time, whether there is something next to them and which way they last moved. They do not see the maze or remember anything.
- At the end of each generation, the 10 % that **got closest to the exit**, counting the way along the corridors, have offspring. What counts is the closest it ever got, even if it moves away afterwards.
- The children inherit the genes with small mutations. The colour of each creature comes from its genes.
- A test lasts 100 generations.

## Activities and what to look for

| Activity | What the student does | What they should observe | Concept |
|---|---|---|---|
| 1. Do they get out by chance? | Easy, Slow, generation 1 | Very few get out (0 to 10 out of 150), moving aimlessly | Mutations are random: on their own they almost never give a solution |
| 2. Evolution does not search: it selects | Carry on at Fast | More and more get out (half or more by around generation 25); the average way rises | **Cumulative selection**: what works is inherited and improved. Nobody teaches them the way |
| 3. Two walls | Medium; compare with the grey line | It takes more generations; in the end they follow a similar path (down, through, up) | A more complex behaviour needs more steps of selection |
| 4. When evolution gets stuck | Hard, two or three times | In about half the tests none get out: they stay in front of the second wall. Other times they do get out | **Local optimum** and the role of chance: evolution does not plan, and the history of each population matters |

Why they get stuck in the hard maze: the creatures that do best at first are those that go down and right, because they pass the first wall through the gap at the bottom. To pass the second one they would have to go up, that is, move away from the exit for a while. Such a big change in behaviour almost never appears all at once, and the intermediate steps do not improve the result, so selection does not favour them.

## Questions for the class discussion

- Mutations are random. So is evolution chance? Which part is not?
- Why do they never all get out, even after many generations? (Hint: they get in each other's way in the narrow gaps, and there are always mutations that make things worse.)
- If evolution "wanted" to reach the exit, would it get stuck in the hard maze?
- How is this like real evolution, and how is it not? (Here a rule sets the goal; in nature nobody sets the goal: those that fit their environment best survive and reproduce.)

## Tips

- Have students write down their prediction **before** each test. The page does not save what they write.
- In activity 3, after a few generations, set the speed to *Slow* to see the path they follow.
- With the test paused or finished, **👀 See the best one** draws the path of the creature that got closest to the exit (of those that got out, the first one) and releases 15 copies of its genes, without mutations, in a separate world. If nearly all the copies get out, the path is in its genes; if few do, the best one was lucky. It is a good starting point to talk about what is inherited and what is not.
- A "failed" test of the hard maze is a good result to discuss. If one pair gets out and another does not, compare them out loud.
