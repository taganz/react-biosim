import CreatureSensors from "@/simulation/creature/brain/CreatureSensors";
import CreatureActions from "@/simulation/creature/brain/CreatureActions";
import { ACTION_GROUPS, SENSOR_GROUPS, toggleGroup } from "@/simulation/creature/brain/sensorActionGroups";

describe("sensor and action groups", () => {
  it("hold every sensor exactly once", () => {
    const grouped = SENSOR_GROUPS.flatMap((group) => group.items);
    expect([...grouped].sort()).toEqual(Object.keys(new CreatureSensors().data).sort());
  });

  it("hold every action exactly once", () => {
    const grouped = ACTION_GROUPS.flatMap((group) => group.items);
    expect([...grouped].sort()).toEqual(Object.keys(new CreatureActions(0).data).sort());
  });

  it("have unique ids", () => {
    for (const groups of [SENSOR_GROUPS, ACTION_GROUPS]) {
      expect(new Set(groups.map((group) => group.id)).size).toBe(groups.length);
    }
  });
});

describe("toggleGroup", () => {
  const moves = ACTION_GROUPS.find((group) => group.id === "oneCellMoves")!;

  it("adds the items of the group that are missing", () => {
    expect(toggleGroup(["MoveEast", "Attack"], moves, true))
      .toEqual(["MoveEast", "Attack", "MoveNorth", "MoveSouth", "MoveWest"]);
  });

  it("removes every item of the group", () => {
    expect(toggleGroup(["MoveEast", "Attack", "MoveNorth"], moves, false)).toEqual(["Attack"]);
  });

  it("keeps the list when the group holds every enabled item", () => {
    expect(toggleGroup(["MoveEast", "MoveNorth"], moves, false)).toEqual(["MoveEast", "MoveNorth"]);
  });
});
