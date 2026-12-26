# Virtual ecosystem: teacher sheet

Page: `/en/aula/ecosistema` of the simulator (in Spanish: `/aula/ecosistema`). Technical description: [classroom-page.md](classroom-page.md). Spanish version of this sheet: [aula-ficha-docente.md](aula-ficha-docente.md).

> **Draft.** The scenario is not tuned yet: with the current values the herbivores use up the plants and the chain does not last long. Check the expected answers once the scenario is tuned.

## The scenario

The page loads the file `public/aula/escenario.sim`, an ordinary `.sim` file of the simulator. To change how many living things there are, their costs, the map or the rain, open it in the simulator (*Files → Load*), adjust it, save it (*Files → Save*) and replace the file. At the bottom of the page, the section *For teachers* shows which scenario is in use and its species, and lets you try another file without publishing it. Details in [classroom-page.md](classroom-page.md#the-scenario).

## Curriculum fit

- **Subject:** Biology and Geology, lower secondary (ESO in Spain, LOMLOE). Basic knowledge of the *Ecology and sustainability* block.
- **Content:** biotic and abiotic components of an ecosystem; trophic relationships (producers, primary and secondary consumers); relationships between species (predation); population dynamics; the importance of predators for the balance of the ecosystem.
- **Skills:** forming hypotheses and testing them (predict, observe, compare), reading charts, reasoning about causes and effects in complex systems.
- **Length:** one 50-minute session, in pairs, with a computer or a tablet per pair.

## How the model works

- Each square is a living thing. **Plants** (green) grow with rainwater and reproduce. **Herbivores** (blue) move at random and eat the plants next to them. **Carnivores** (red) chase the nearest herbivore and eat it.
- No living thing changes: there are no mutations and no evolution. The only thing that changes is how many there are of each.
- Living things lose mass by living and moving. If they do not eat, they die; if they eat enough, they have young. They also die of old age.
- A *day* is one step of the simulation. Every test is different, because positions and movements are random.

## Activities and what to look for

| Activity | What the student does | What they should observe | Concept |
|---|---|---|---|
| 1. An ecosystem in balance | Default options | There are more plants than herbivores, and more herbivores than carnivores | Trophic pyramid: energy is lost at each level, so each level supports fewer individuals than the one below |
| 2. What happens if we remove the carnivores? | Carnivores: None | Herbivores increase and plants decrease; sometimes the herbivores use up the plants and then die themselves | Trophic cascade (like the wolves of Yellowstone): the predator controls the prey and, indirectly, protects the plants |
| 3. Predators and prey | With carnivores, looking at the charts | Carnivores increase shortly after herbivores; when there are many carnivores, herbivores fall, and then carnivores fall | Predator-prey cycles (Lotka-Volterra), with a lag between the two populations |
| 4. Rain | Rain: Little and A lot | With more rain there are more plants and therefore more herbivores and carnivores | Limiting abiotic factor: it affects the whole chain through the producers |

## Questions for the class discussion

- Why do carnivores depend on rain, if they do not photosynthesise?
- If the carnivores die out, what happens to the plants? Is it good for the plants that there are no carnivores?
- Why are there not more carnivores than herbivores?
- How is this model different from a real ecosystem? (For example: only three species, no seasons or decomposers, no migration.)

## Tips

- Ask students to write down their prediction **before** pressing *Start*.
- If a test turns out differently than expected, have them repeat it: chance is part of the model, and comparing several repetitions is part of the scientific method.
- *Fast* speed shows many days in a short time; *Slow* shows how the carnivores hunt.
