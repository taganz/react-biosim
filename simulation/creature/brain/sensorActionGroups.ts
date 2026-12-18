import { SensorName } from "./CreatureSensors";
import { ActionName } from "./CreatureActions";

// Groups of sensors and actions that are usually enabled together, for the Scenario tab.
// Only the interface uses them: genes still address sensors and actions by their position in the
// enabled list, which follows the tables of CreatureSensors and CreatureActions, not these groups.
// Every sensor and every action is in exactly one group (checked by __tests__/sensorActionGroups.test.ts).
export type ItemGroup<Name extends string> = {
  id: string;
  title: string;
  description: string;
  items: Name[];
};

export const SENSOR_GROUPS: ItemGroup<SensorName>[] = [
  {
    id: "position",
    title: "Position",
    description: "Where the creature is in the world.",
    items: ["HorizontalPosition", "VerticalPosition"],
  },
  {
    id: "borders",
    title: "Distance to the borders",
    description: "How far the nearest edges of the world are.",
    items: ["HorizontalBorderDistance", "VerticalBorderDistance", "BorderDistance"],
  },
  {
    id: "touch",
    title: "Touch (neighbouring cells)",
    description: "Whether the cell on each side is blocked.",
    items: ["TouchNorth", "TouchEast", "TouchSouth", "TouchWest"],
  },
  {
    id: "lastMove",
    title: "Last move",
    description: "The direction of the creature's last move.",
    items: ["HorizontalSpeed", "VerticalSpeed"],
  },
  {
    id: "internal",
    title: "Time and internal state",
    description: "Clocks, noise and the creature's own mass.",
    items: ["Age", "Oscillator", "Random", "Mass"],
  },
  {
    id: "surroundings",
    title: "Surroundings",
    description: "Crowding and radiation around the creature.",
    items: ["PopulationDensity", "Radiation"],
  },
  {
    id: "prey",
    title: "Prey",
    description: "The closest prey: how near it is and on which side.",
    items: ["PreyDistance", "PreyProximity", "PreyNorth", "PreyEast", "PreySouth", "PreyWest"],
  },
  {
    id: "predators",
    title: "Predators",
    description: "The closest predator: how near it is and on which side.",
    items: ["PredatorProximity", "PredatorNorth", "PredatorEast", "PredatorSouth", "PredatorWest"],
  },
  {
    id: "threat",
    title: "Threat",
    description: "The closest predator or prey in one value. Pairs with the FleeOrChase action.",
    items: ["Threat"],
  },
];

export const ACTION_GROUPS: ItemGroup<ActionName>[] = [
  {
    id: "oneCellMoves",
    title: "One-cell moves",
    description: "An urge to move one cell north, south, east or west.",
    items: ["MoveNorth", "MoveSouth", "MoveEast", "MoveWest"],
  },
  {
    id: "otherMoves",
    title: "Other moves",
    description: "A random move, or repeating the last one.",
    items: ["RandomMove", "MoveForward"],
  },
  {
    id: "guidedMoves",
    title: "Hunting and fleeing",
    description: "Moves guided by the prey and Threat sensors.",
    items: ["MoveToPrey", "FleeOrChase"],
  },
  {
    id: "feeding",
    title: "Feeding",
    description: "Photosynthesis for plants, Attack for animals.",
    items: ["Photosynthesis", "Attack"],
  },
  {
    id: "reproduction",
    title: "Reproduction",
    description: "The only way creatures are born in continuous runs.",
    items: ["Reproduction"],
  },
  {
    id: "traits",
    title: "Trait genes",
    description: "Not connections: the first gene that drives each one sets a trait of the creature. They have no cost.",
    items: ["Stamina", "BirthMass", "DetectRadius", "OscillatorPeriod"],
  },
];

// The enabled list after ticking or unticking every item of a group. At least one item must stay
// enabled: unticking a group that holds every enabled item leaves the list as it is.
export function toggleGroup<Name extends string>(enabled: Name[], group: ItemGroup<Name>, checked: boolean): Name[] {
  if (checked) {
    return [...enabled, ...group.items.filter((item) => !enabled.includes(item))];
  }
  const remaining = enabled.filter((item) => !group.items.includes(item));
  return remaining.length > 0 ? remaining : enabled;
}
