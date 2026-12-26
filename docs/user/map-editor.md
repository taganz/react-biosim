# Map editor

The map editor is at the end of the **World** section of the **Scenario** tab (click its title to open it). It is where you draw the world: obstacles and areas.

![Map editor](images/tab_map.png)

## Object types

Choose a type in **Add object** to create a 20% × 20% object in the top-left corner.

| Object | Effect |
|---|---|
| Rectangle, Ellipse | **Obstacle.** Creatures cannot enter it or see prey and predators through it. The touch sensors detect it. |
| Rectangle Reproduction, Ellipse Reproduction | **Reproduction area** (blue). With the selection filter *Inside Reproduction Area*, creatures standing here when the generation ends survive. With the ranking *Goal Distance* it is the goal: the creatures that got closest to it, counting the steps around the obstacles, survive. With any other filter and ranking, or in a continuous run, it has no effect, and the simulation canvas does not draw it (the map editor still does). |
| Rectangle Spawn | **Spawn area** (yellow). With the *Asexual Zone* population strategy, new creatures are placed here. You can use several: generation 1 is split among them in proportion to their size, and after that each child is placed in the spawn zone of its parent. Each area has a **zone number**; areas with the same number are one zone, and a species of the Lab can be set to be born in a zone. |
| Rectangle Radiation, Ellipse Radiation | **Radiation area.** Drawn light purple. With radiation areas on the map, the mutation probabilities only apply on them, multiplied by their **Radiation** weight (0 or more; overlapping areas add up); outside them children do not mutate. Without any, the probabilities apply everywhere. See [Radiation](../model/world.md#radiation). |
| Rectangle Rain, Ellipse Rain | **Rain area.** Drawn light blue. With the `rainTypeZones` rain type it only rains on these areas, in proportion to their **Rain weight** (0 or more; overlapping areas add up). With the other rain types they do nothing. See [World](../model/world.md#water). |

## Editing

- **Select** an object by clicking it on the canvas. A white outline marks it, and its properties appear on the right. Where objects overlap, the click selects the one on top; click again on the same spot to select the one below it, and so on. Clicking an empty spot clears the selection.
- **Move** an object by dragging it on the canvas. Dragging an object that is not selected selects it first.
- **Resize** the selected object by dragging the handles at its corners and edges.
- **Type** above the fields says its shape and what it is, for example *Ellipse · Rain area*.
- **Fine-tune** it with **X**, **Y**, **Width** and **Height** on the right. Values are fractions of the world size: 0 is the top or left edge and 1 is the bottom or right edge. Next to each field, the number of cells it is in the world size of the Scenario tab. Positions snap to whole cells.
- **Spawn zone**, for a spawn area, is its zone number (1 or more), drawn in the middle of the area on the canvas and on the world. See [Spawn zones](#spawn-zones).
- **Clone** duplicates the selected object. **Delete**, or the Delete key, removes it.
- **Front** and **Back** change the drawing order: the object is drawn on top of, or below, all the others. New objects are drawn on top. Spawn areas saved without a zone number are numbered in this order. Each lineage remembers the number of its zone, so reordering spawn areas does not move it; if its zone is deleted and you press **Update simulation**, it goes to the zone of the area where its creatures stand, or the nearest one.
- The **fullscreen** button (top right) gives you a bigger canvas.

## Spawn zones

Each spawn area has a **zone number**. A new spawn area gets the lowest number no area uses, and the **Spawn zone** field changes it. Areas with the same number are one zone: its creatures are split among them in proportion to their size, so several rectangles can make a zone of any shape (the field says when the zone is shared). In the [Lab](lab.md#species-of-the-scenario), a species of the scenario can be set to be born in a zone; the rest are born in any zone.

Spawn areas of files saved before the numbers get them by drawing order (1, 2, 3…) when the map editor shows them, so they place creatures as before.

## Applying the map

The editor shows the map of the Scenario draft, drawn at the draft's world size. When you load a scenario or a file, it shows that map.

Your edits are part of the draft, like the other Scenario settings: the bar at the top of the tab says that there are changes not applied yet, and you apply them with its buttons (see [Applying changes](settings-and-stats.md#applying-changes)):

- **Update simulation** sends the map to the running simulation. The creatures and the generation count are kept, so the population has to adapt to the new world. Creatures standing where a new obstacle is placed are removed.
- **Restart** starts again from generation 1 with the new map.
- **Discard changes** throws away all the draft changes, the map included.

Two buttons above the map work on the map only:

- **Reset map** throws away your map edits and goes back to the map of the running simulation. Other draft changes are kept.
- **Clear map** removes every object.

To keep a map, apply it and then save the simulation from the [Files](files.md) tab: it saves the running simulation, not the draft.
