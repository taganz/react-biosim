# How many fit? Population growth: teacher sheet

Page: `/en/aula/poblaciones` of the simulator (in Spanish: `/aula/poblaciones`). Technical description: [classroom-growth-page.md](classroom-growth-page.md). Spanish version of this sheet: [aula-poblaciones-ficha-docente.md](aula-poblaciones-ficha-docente.md).

## Curriculum fit

- **Subject:** Biology and Geology, 1st and 3rd year of lower secondary (1.º and 3.º ESO in Spain, LOMLOE). Basic knowledge of the *Ecology and sustainability* block.
- **Content:** population growth (J or exponential curve, S or logistic curve); limiting factors; carrying capacity (K); abiotic factors (water); populations that overshoot their carrying capacity.
- **Skills:** forming hypotheses and testing them, reading charts, taking data and making a table, telling a model from reality.
- **Length:** one 50-minute session, in pairs, with a computer or a tablet per pair. At *Fast* speed each test takes less than a minute.

## How the model works

- Each green square is a **plant**. It takes the water of its cell and, once grown, has offspring in a nearby cell. Plants live 1,000 days.
- In the simulator living things are **made of water**, and the total water of the world does not change: rain only gives back to the cells the water that evaporates or that living things release when they die. So the population stops growing when nearly all the water is inside plants, **even with free cells left**. The limiting factor is water, not space.
- The **Rain** option changes the total water of the world. More water, more plants fit: K goes up with the rain.
- **Herbivores** (blue) move at random and eat the plants next to them. There are no carnivores here.
- A test lasts 2,000 days with only plants and 3,000 with herbivores. The grey line on the chart is the previous test.

Approximate values of K (only plants): little rain, 3,000–3,500; normal, 5,000–5,700; a lot, 6,000–7,000. Every test comes out a little different.

## Activities and what to look for

| Activity | What the student does | What they should see | Concept |
|---|---|---|---|
| 1. Does it grow for ever? | Only plants, Normal rain, Few | At first the population grows faster and faster (more plants, more offspring); then it slows down and levels off around day 700 | **J curve** and **S curve** |
| 2. The carrying capacity | Marks K on the chart | K ≈ 5,000–5,700. There are empty cells: what runs out is water | **Carrying capacity**, **limiting factor** |
| 3. Rain, a limiting factor | Repeats with Little and A lot of rain and makes a table | K goes up with the rain (≈ 3,200, 5,400, 6,900). With more rain they also grow faster at first | An **abiotic factor** as a limiting factor |
| 4. Does the number at the start matter? | Normal rain, Many | They get there sooner, overshoot K a little and come down around day 1,000 to a K like that of the test with few | K depends on the **environment**, not on the starting population |
| 5. When a population overshoots | Plants and herbivores, Normal rain, Few | The herbivores grow while there are plants, eat them all and then starve. They do not settle at a K | **Overshoot** of the carrying capacity and collapse |

In activity 5, with Little rain and Few at the start, the 4 herbivores usually die before there are enough plants for them, and then the plants grow alone. That is a good example too: a population that is too small can disappear even if the environment ends up being good.

## Questions for the class discussion

- Why does the population grow faster and faster at first? Why does it slow down later?
- There are empty cells in the world. Why do they not fill up?
- What other limiting factors do you know in nature (light, nutrients, space, food, predators)?
- Why do the herbivores not settle at a K, like the plants? What is missing in this ecosystem that `/aula/ecosistema` has? (The carnivores.)
- The real case of the reindeer of St. Matthew Island (Alaska): 29 reindeer brought in 1944, about 6,000 in 1963 and 42 in 1966, after using up the island's lichens. How is it like activity 5?
- How is the model different from reality? (For example: plants only need water, there are no seasons and the herbivores do not look for food.)

## Tips

- Ask them to write their prediction **before** pressing *Start*. The page has a box in each activity, but **saves nothing**: they should copy it into their notebook.
- To mark K, it is best with the test over or paused: click the chart at the height where the curve goes flat. The number can be corrected in the box below.
- The grey line compares two tests without writing numbers down, for example Normal and A lot of rain.
- This page uses the same scenario as `/aula/ecosistema` (`public/aula/escenario.sim`). If you change it, check this page too.
