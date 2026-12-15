import { random } from "@/simulation/helpers/random";
import { ClassifiedCreature, DetectedCreature, detectClosestClassified, lastSearch } from "@/simulation/world/grid/GridDetect";
import Creature from "../Creature";
import { Genus, GenusKind, eats, hasPredators, isAnimal } from "../genus";
import Connection from "./Connection";
import { NeuronType } from "./Neuron";

const preySensorNames: SensorName[] = [
  "PreyDistance", "PreyNorth", "PreyEast", "PreySouth", "PreyWest", "PreyProximity",
];

const predatorSensorNames: SensorName[] = [
  "PredatorProximity", "PredatorNorth", "PredatorEast", "PredatorSouth", "PredatorWest",
];

/** sensors that were renamed, by their old name: files and saved labs may still use it */
export const RENAMED_SENSORS: Readonly<Record<string, SensorName>> = {
  PredatorDistance: "PredatorProximity",
};

// The sensors in the order of the data table, for the switch of writeOutputs
const enum SensorCode {
  HorizontalPosition, VerticalPosition, Age, Oscillator, Random, HorizontalSpeed, VerticalSpeed,
  HorizontalBorderDistance, VerticalBorderDistance, BorderDistance,
  TouchNorth, TouchEast, TouchSouth, TouchWest, PopulationDensity, Mass,
  PreyDistance, PreyNorth, PreyEast, PreySouth, PreyWest, PredatorProximity,
  PreyProximity, Threat, Radiation, PredatorNorth, PredatorEast, PredatorSouth, PredatorWest,
}

// the sensors that read the closest prey, found by one search shared by all of them
function isPreyCode(code: SensorCode): boolean {
  return (code >= SensorCode.PreyDistance && code <= SensorCode.PreyWest) || code === SensorCode.PreyProximity;
}

// the sensors that read the closest predator, found by one search shared by all of them
function isPredatorCode(code: SensorCode): boolean {
  return code === SensorCode.PredatorProximity || (code >= SensorCode.PredatorNorth && code <= SensorCode.PredatorWest);
}

const adjacentTilesLookup: [number, number][] = [
  [-1, 1],
  [0, 1],
  [1, 1],
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, -1],
  [-1, 0],
];

// Touch sensors: 1.0 if the tile blocks the creature: a solid object or a creature of its kind
// (an animal walks over plants, see Grid.hasRoom).
// Tiles outside the world count as solid (the border blocks movement too).
function touchValue(creature: Creature, x: number, y: number): number {
  return creature.generations.grid.hasRoom(x, y, creature.inAnimalSlot) ? 0 : 1.0;
}

export type SensorName =
  | "HorizontalPosition"        // 0
  | "VerticalPosition"          // 1
  | "Age"                       // 2
  | "Oscillator"                // 3
  | "Random"                    // 4
  | "HorizontalSpeed"           // 5
  | "VerticalSpeed"             // 6
  | "HorizontalBorderDistance"  // 7
  | "VerticalBorderDistance"    // 8
  | "BorderDistance"            // 9
  | "TouchNorth"                // 10
  | "TouchEast"                 // 11
  | "TouchSouth"                // 12
  | "TouchWest"                 // 13
  | "PopulationDensity"         // 14
  | "Mass"                      // 15
  | "PreyDistance"              // 16
  | "PreyNorth"                 // 17
  | "PreyEast"                  // 18
  | "PreySouth"                 // 19
  | "PreyWest"                  // 20
  | "PredatorProximity"         // 21
  | "PreyProximity"             // 22
  | "Threat"                    // 23
  | "Radiation"                 // 24
  | "PredatorNorth"             // 25
  | "PredatorEast"              // 26
  | "PredatorSouth"             // 27
  | "PredatorWest";             // 28

export type Sensor = {
  name: SensorName;
  enabled: boolean;
  neuronCount: number;   //TODO to be removed. should be always 1
  compatibleGenus: GenusKind[];     
  mainGenus: GenusKind | null,    //TODO to be removed. always null in sensors 
};

//export type Sensors = Record<SensorName, Sensor>;
type Sensors = Record<SensorName, Sensor>;


export default class CreatureSensors {
  
  //TODO neuronCount should be always 1, should be removed
  data: Sensors = {
    HorizontalPosition: {
      name: "HorizontalPosition",
      enabled: true,
      neuronCount: 1,
      compatibleGenus: ["plant", "animal"],
      mainGenus: null,
    },
    VerticalPosition: {
      name: "VerticalPosition",
      enabled: true,
      neuronCount: 1,
      compatibleGenus: ["plant", "animal"],
      mainGenus: null,
    },
    Age: {
      name: "Age",
      enabled: true,
      neuronCount: 1,
      compatibleGenus: ["plant", "animal"],
      mainGenus: null,
    },
    Oscillator: {
      name: "Oscillator",
      enabled: true,
      neuronCount: 1,
      compatibleGenus: ["plant", "animal"],
      mainGenus: null,
    },
    Random: {
      name: "Random",
      enabled: true,
      neuronCount: 1,
      compatibleGenus: ["plant", "animal"],
      mainGenus: null,
    },
    HorizontalSpeed: {
      name: "HorizontalSpeed",
      enabled: true,
      neuronCount: 1,
      compatibleGenus: ["animal"],
      mainGenus: null,
    },
    VerticalSpeed: {
      name: "VerticalSpeed",
      enabled: true,
      neuronCount: 1,
      compatibleGenus: ["animal"],
      mainGenus: null,
    },
    HorizontalBorderDistance: {
      name: "HorizontalBorderDistance",
      enabled: true,
      neuronCount: 1,
      compatibleGenus: ["plant", "animal"],
      mainGenus: null,
    },
    VerticalBorderDistance: {
      name: "VerticalBorderDistance",
      enabled: true,
      neuronCount: 1,
      compatibleGenus: ["plant", "animal"],
      mainGenus: null,
    },
    BorderDistance: {
      name: "BorderDistance",
      enabled: true,
      neuronCount: 1,
      compatibleGenus: ["plant", "animal"],
      mainGenus: null,
    },
    TouchNorth: {
      name: "TouchNorth",
      enabled: false,
      neuronCount: 1,
      compatibleGenus: ["plant", "animal"],
      mainGenus: null,
    },
    TouchEast: {
      name: "TouchEast",
      enabled: false,
      neuronCount: 1,
      compatibleGenus: ["plant", "animal"],
      mainGenus: null,
    },
    TouchSouth: {
      name: "TouchSouth",
      enabled: false,
      neuronCount: 1,
      compatibleGenus: ["plant", "animal"],
      mainGenus: null,
    },
    TouchWest: {
      name: "TouchWest",
      enabled: false,
      neuronCount: 1,
      compatibleGenus: ["plant", "animal"],
      mainGenus: null,
    },
    PopulationDensity: {
      name: "PopulationDensity",
      enabled: false,
      neuronCount: 1,
      compatibleGenus: ["plant", "animal"],
      mainGenus: null,
    },
    Mass: {
      name: "Mass",
      enabled: true,
      neuronCount: 1,
      compatibleGenus: ["plant", "animal"],
      mainGenus: null,
    },
    PreyDistance: {
      name: "PreyDistance",
      enabled: true,
      neuronCount: 1,
      compatibleGenus: ["animal"],
      mainGenus: null,
    },

    PreyNorth: {
      name: "PreyNorth",
      enabled: true,
      neuronCount: 1,
      compatibleGenus: ["animal"],
      mainGenus: null,
    },

    PreyEast: {
      name: "PreyEast",
      enabled: true,
      neuronCount: 1,
      compatibleGenus: ["animal"],
      mainGenus: null,
    },

    PreySouth: {
      name: "PreySouth",
      enabled: true,
      neuronCount: 1,
      compatibleGenus: ["animal"],
      mainGenus: null,
    },

    PreyWest: {
      name: "PreyWest",
      enabled: true,
      neuronCount: 1,
      compatibleGenus: ["animal"],
      mainGenus: null,
    },

    // how close the closest predator is: 1 next to it, 0 without one (PredatorDistance until format 7)
    PredatorProximity: {
      name: "PredatorProximity",
      enabled: false,
      neuronCount: 1,
      compatibleGenus: ["animal"],
      mainGenus: null,
    },
    PreyProximity: {
      name: "PreyProximity",
      enabled: false,
      neuronCount: 1,
      compatibleGenus: ["animal"],
      mainGenus: null,
    },
    // the closest creature that can eat this one (positive) or that this one can eat (negative)
    Threat: {
      name: "Threat",
      enabled: false,
      neuronCount: 1,
      compatibleGenus: ["plant", "animal"],
      mainGenus: null,
    },
    // the radiation of the creature's cell, r / (1 + r): 0 without radiation, 0.5 at the normal level of a map without radiation areas
    Radiation: {
      name: "Radiation",
      enabled: false,
      neuronCount: 1,
      compatibleGenus: ["plant", "animal"],
      mainGenus: null,
    },
    // 1 if the closest predator is in that direction, as the prey direction sensors
    PredatorNorth: {
      name: "PredatorNorth",
      enabled: false,
      neuronCount: 1,
      compatibleGenus: ["animal"],
      mainGenus: null,
    },
    PredatorEast: {
      name: "PredatorEast",
      enabled: false,
      neuronCount: 1,
      compatibleGenus: ["animal"],
      mainGenus: null,
    },
    PredatorSouth: {
      name: "PredatorSouth",
      enabled: false,
      neuronCount: 1,
      compatibleGenus: ["animal"],
      mainGenus: null,
    },
    PredatorWest: {
      name: "PredatorWest",
      enabled: false,
      neuronCount: 1,
      compatibleGenus: ["animal"],
      mainGenus: null,
    },
  };


  neuronsCount: number = 0;
  enabledSensors : SensorName[] = [];
  // the code of each enabled sensor, by enabled id
  private enabledCodes: SensorCode[] = [];

  private getList() {
    const list: SensorName[] = [];
    for (const key of Object.keys(this.data) as SensorName[]) {
      const item = this.data[key];
      if (item.enabled) {
        list.push(item.name);
      }
    }
    return list;
  }

  loadFromList(names: SensorName[]) {
    for (const key of Object.keys(this.data) as SensorName[]) {
      this.data[key].enabled = names.includes(key);
    }

    this.updateInternalValues();
    this.enabledSensors = this.getList();
    this.updateCodes();
  }

  // the codes follow the enabled flags of the table
  private updateCodes() {
    const tableNames = Object.keys(this.data) as SensorName[];
    this.enabledCodes = [];
    tableNames.forEach((name, code) => {
      if (this.data[name].enabled) this.enabledCodes.push(code);
    });
  }

  private updateInternalValues() {
    this.neuronsCount = 0;

    for (const { enabled, neuronCount } of Object.values(this.data)) {
      if (enabled) {
        this.neuronsCount += neuronCount;
      }
    }
  }

  getGenusMain( index: number) : GenusKind | null {
    let i = 0;
    for (const key of Object.keys(this.data) as SensorName[]) {
      const item = this.data[key];
      if (item.enabled) {
        if (i++ == index) {
          return item.mainGenus;
        }
      }
    }
    throw new Error (`getGenusMain invalid index: ${index}  neuronsCount: ${this.neuronsCount}`);
  }

  // returns all genus compatibles with a sensor
  sensorsByCompatibleGenus( index: number) : GenusKind[] {
    let i = 0;
    for (const key of Object.keys(this.data) as SensorName[]) {
      const item = this.data[key];
      if (item.enabled) {
        if (i++ == index) {
          return item.compatibleGenus;
        }
      }
    }
    throw new Error (`sensorsByCompatibleGenus invalid index: ${index}  neuronsCount: ${this.neuronsCount}`);
  }

  //TODO to be removed. always null in sensors 
  sensorsByMainGenus(genus: GenusKind) : SensorName []{
    let i = 0;
    let sensorList : SensorName[] = [];
    for (const key of Object.keys(this.data) as SensorName[]) {
      const item = this.data[key];
      //console.log(key, item);
      if (item.enabled && item.mainGenus === genus) {
        sensorList.push(item.name);
        }
      }
    return sensorList;
  }

  sensorNameToId(sensorName: SensorName): number {
    return this.enabledSensors.indexOf(sensorName);
  }

  enabledSensorsForGenus(genus: GenusKind) : SensorName[] {
    return Object.values(this.data).filter(sensor =>
        sensor.compatibleGenus.includes(genus) && sensor.enabled === true
    ).map(item => {return item.name});;
  }

  // whether one of the connections reads one of the sensors named
  private readsSensors(connections: Connection[], names: SensorName[]): boolean {
    const ids = names.map((name) => this.sensorNameToId(name)).filter((id) => id >= 0);
    return connections.some((connection) =>
      connection.sourceType === NeuronType.SENSOR && ids.includes(connection.sourceId));
  }

  // whether one of the connections reads a prey sensor
  readsPreySensors(connections: Connection[]): boolean {
    return this.readsSensors(connections, preySensorNames);
  }

  // whether one of the connections reads a predator sensor
  readsPredatorSensors(connections: Connection[]): boolean {
    return this.readsSensors(connections, predatorSensorNames);
  }

  // whether one of the connections reads the Threat sensor
  readsThreatSensor(connections: Connection[]): boolean {
    return this.readsSensors(connections, ["Threat"]);
  }

  // whether one of the connections reads the Random sensor
  readsRandomSensor(connections: Connection[]): boolean {
    return this.readsSensors(connections, ["Random"]);
  }

  // the enabled ids of the sensors that the connections read, in ascending order
  readSensorIds(connections: Connection[]): number[] {
    const ids = new Set<number>();
    for (const connection of connections) {
      if (connection.sourceType === NeuronType.SENSOR) ids.add(connection.sourceId);
    }
    return Array.from(ids).sort((a, b) => a - b);
  }

  // The values of all the enabled sensors, one per enabled sensor in table order.
  // needPrey false skips the prey and predator searches and needRandom false the draw of the
  // Random sensor: those sensors are set to 0
  calculateOutputs(creature: Creature, needPrey: boolean = true, needRandom: boolean = true): number[] {
    // not used by the step: it reads the flags again, which tests change directly
    this.updateCodes();
    const ids: number[] = [];
    for (let id = 0; id < this.enabledCodes.length; id++) {
      const code = this.enabledCodes[id];
      if (!needRandom && code === SensorCode.Random) continue;
      if (!needPrey && (isPreyCode(code) || isPredatorCode(code))) continue;
      ids.push(id);
    }
    const values: number[] = Array(this.enabledCodes.length).fill(0);
    this.writeOutputs(creature, ids, values);
    return values;
  }

  // 1 if creature can eat candidate now, 0 otherwise: the prey side of classifyThreat
  static classifyPrey(creature: Creature, candidate: Creature): number {
    return creature._attack.canEat(candidate) ? 1 : 0;
  }

  // DETECT_RADIUS: the radius of every search without the DetectRadius action, and the largest
  // one with it. The proximity sensors (PreyProximity, Threat) are measured against it, so the
  // same distance gives the same value whatever radius the creature searches
  static maxDetectRadius(creature: Creature): number {
    return Math.abs(creature.generations.worldController.simData.constants.DETECT_RADIUS);
  }

  // the closest prey, or null: the search the prey sensors and the MoveToPrey action share.
  // A prey is a creature this one can eat now, with the Attack rules (the diet of its trophic
  // level and ATTACK_MIN_PREY_MASS_FACTOR), as for the Threat sensor. It searches within its own
  // radius (brain.detectRadius), only the kinds its diet has
  static searchPrey(creature: Creature): DetectedCreature | null {
    const level = creature._trophicLevel;
    const radius = creature.brain.detectRadius;
    const plantRadius = eats(level, "plant") || eats(level, "unknown") ? radius : 0;
    const animalRadius = eats(level, "animal_small") || eats(level, "animal_large") ? radius : 0;
    return detectClosestClassified(creature.generations.grid, creature.position, plantRadius, animalRadius,
      creature, CreatureSensors.classifyPrey);
  }

  // 1 if candidate can eat creature now, 0 otherwise: the predator side of classifyThreat
  static classifyPredator(creature: Creature, candidate: Creature): number {
    return candidate._attack.canEat(creature) ? 1 : 0;
  }

  // the closest predator, or null: the search the predator sensors share. A predator is a creature
  // that can eat this one now, with the Attack rules, as for the Threat sensor. Only animals eat, so
  // it looks at animals only, within its own radius (brain.detectRadius); a creature whose trophic
  // level nobody eats does not search
  static searchPredator(creature: Creature): DetectedCreature | null {
    if (!hasPredators(creature._trophicLevel)) {
      lastSearch.cellsRead = 0;
      return null;
    }
    return detectClosestClassified(creature.generations.grid, creature.position, 0, creature.brain.detectRadius,
      creature, CreatureSensors.classifyPredator);
  }

  // 1 if candidate can eat creature, -1 if creature can eat candidate, 0 otherwise. Both can be
  // true only with ATTACK_MIN_PREY_MASS_FACTOR below 2 (similar masses): the danger counts, so 1
  static classifyThreat(creature: Creature, candidate: Creature): number {
    if (candidate._attack.canEat(creature)) return 1;
    if (creature._attack.canEat(candidate)) return -1;
    return 0;
  }

  // the closest creature that can eat this one or that this one can eat, or null; creatures that
  // are neither are skipped. It searches within its own radius (brain.detectRadius). The search
  // the Threat sensor and the FleeOrChase action share. Its value is 1 for a predator, -1 for a prey
  static searchThreat(creature: Creature): ClassifiedCreature | null {
    const radius = creature.brain.detectRadius;
    return detectClosestClassified(creature.generations.grid, creature.position, radius, radius,
      creature, CreatureSensors.classifyThreat);
  }

  // Writes the value of the sensors in ids (enabled ids, ascending) at their id in values and
  // leaves the other values as they are. Only Random draws a number, only the prey sensors
  // search the prey and only the predator sensors the predator (once for all of them), so a brain
  // computes only the sensors it reads. sensedPrey is the result of a search already made in this
  // step (null: no prey); undefined searches here if a prey sensor needs it. sensedThreat and
  // sensedPredator are the same for the Threat sensor and the predator sensors
  writeOutputs(creature: Creature, ids: number[], values: number[],
      sensedPrey?: DetectedCreature | null, sensedThreat?: ClassifiedCreature | null,
      sensedPredator?: DetectedCreature | null): void {
    const codes = this.enabledCodes;
    const position = creature.position;
    const worldSize = creature.generations.grid.size;
    let preySearched = sensedPrey !== undefined;
    let prey: DetectedCreature | null = sensedPrey ?? null;
    let predatorSearched = sensedPredator !== undefined;
    let predator: DetectedCreature | null = sensedPredator ?? null;

    for (let k = 0; k < ids.length; k++) {
      const id = ids[k];
      const code = codes[id];
      let value: number;

      if (isPreyCode(code)) {
        // the distance and direction sensors share one search, the most expensive part of a step
        if (!preySearched) {
          prey = CreatureSensors.searchPrey(creature);
          preySearched = true;
        }
        switch (code) {
          case SensorCode.PreyDistance:
            value = prey?.distance ?? 999999;
            break;
          case SensorCode.PreyNorth:
            value = prey && prey.position[1] < position[1] ? 1 : 0;
            break;
          case SensorCode.PreyEast:
            value = prey && prey.position[0] > position[0] ? 1 : 0;
            break;
          case SensorCode.PreySouth:
            value = prey && prey.position[1] > position[1] ? 1 : 0;
            break;
          case SensorCode.PreyProximity: {
            // 1 for a neighbour or a plant on its own cell, falling to 1 / DETECT_RADIUS at its
            // edge; 0 without prey
            if (prey) {
              const radius = CreatureSensors.maxDetectRadius(creature);
              value = Math.min(1, (radius + 1 - prey.distance) / radius);
            } else {
              value = 0;
            }
            break;
          }
          default:  // PreyWest
            value = prey && prey.position[0] < position[0] ? 1 : 0;
        }
        values[id] = value;
        continue;
      }

      if (isPredatorCode(code)) {
        if (!predatorSearched) {
          predator = CreatureSensors.searchPredator(creature);
          predatorSearched = true;
        }
        switch (code) {
          case SensorCode.PredatorProximity:
            // 1 for a neighbour, falling to 1 / DETECT_RADIUS at its edge; 0 without predator
            if (predator) {
              const radius = CreatureSensors.maxDetectRadius(creature);
              value = (radius + 1 - predator.distance) / radius;
            } else {
              value = 0;
            }
            break;
          case SensorCode.PredatorNorth:
            value = predator && predator.position[1] < position[1] ? 1 : 0;
            break;
          case SensorCode.PredatorEast:
            value = predator && predator.position[0] > position[0] ? 1 : 0;
            break;
          case SensorCode.PredatorSouth:
            value = predator && predator.position[1] > position[1] ? 1 : 0;
            break;
          default:  // PredatorWest
            value = predator && predator.position[0] < position[0] ? 1 : 0;
        }
        values[id] = value;
        continue;
      }

      switch (code) {
        case SensorCode.HorizontalPosition:
          value = position[0] / worldSize;
          break;
        case SensorCode.VerticalPosition:
          value = position[1] / worldSize;
          break;
        case SensorCode.Age:
          // generational runs, time since the start of the generation (0 to 1);
          // continuous runs, the age of the creature over maxAge (0 to 1)
          value = creature.generations.isContinuous
            ? creature._age / creature.generations.maxAge
            : creature.generations.worldController.currentStep / creature.generations.worldController.stepsPerGen;
          break;
        case SensorCode.Oscillator:
          // period 20π steps (about 63), times the factor of the OscillatorPeriod gene (1 without one)
          value = (Math.sin(creature.generations.worldController.currentStep / (10 * creature.brain.oscillatorPeriodFactor)) + 1) / 2;
          break;
        case SensorCode.Random:
          value = random();
          break;
        // -1..1 with 0 for still, so a creature that does not move (a plant) gets no signal.
        // biosim4 maps them to 0..1, where still is 0.5 and works as a hidden bias
        case SensorCode.HorizontalSpeed:
          value = position[0] - creature.lastPosition[0];
          break;
        case SensorCode.VerticalSpeed:
          value = position[1] - creature.lastPosition[1];
          break;
        case SensorCode.HorizontalBorderDistance:
          value = (Math.min(position[0], worldSize - position[0]) / worldSize) * 2;
          break;
        case SensorCode.VerticalBorderDistance:
          value = (Math.min(position[1], worldSize - position[1]) / worldSize) * 2;
          break;
        case SensorCode.BorderDistance:
          value = (Math.min(
            Math.min(position[0], worldSize - position[0]),
            Math.min(position[1], worldSize - position[1])) / worldSize) * 2;
          break;
        // Touch: 0.0 -> empty, 1.0 -> creature, solid cell or world border
        case SensorCode.TouchNorth:
          value = position[1] - 1 >= 0 ? touchValue(creature, position[0], position[1] - 1) : 1.0;
          break;
        case SensorCode.TouchEast:
          value = position[0] + 1 < worldSize ? touchValue(creature, position[0] + 1, position[1]) : 1.0;
          break;
        case SensorCode.TouchSouth:
          value = position[1] + 1 < worldSize ? touchValue(creature, position[0], position[1] + 1) : 1.0;
          break;
        case SensorCode.TouchWest:
          value = position[0] - 1 >= 0 ? touchValue(creature, position[0] - 1, position[1]) : 1.0;
          break;
        case SensorCode.PopulationDensity: {
          let populationCount = 0;
          for (let tileIndex = 0; tileIndex < adjacentTilesLookup.length; tileIndex++) {
            const x = position[0] + adjacentTilesLookup[tileIndex][0];
            const y = position[1] + adjacentTilesLookup[tileIndex][1];
            if (x >= 0 && y >= 0 && x < worldSize && y < worldSize &&
                creature.generations.grid.occupant(x, y)) {
              populationCount++;
            }
          }
          value = populationCount * 0.125;
          break;
        }
        case SensorCode.Mass:
          value = creature.mass;
          break;
        case SensorCode.Threat: {
          // the sign says who can eat whom (positive: it can eat me), the size how close it is:
          // 1 for a neighbour, falling to 1 / DETECT_RADIUS at its edge; 0 for none
          const threat = sensedThreat !== undefined ? sensedThreat : CreatureSensors.searchThreat(creature);
          if (threat) {
            const radius = CreatureSensors.maxDetectRadius(creature);
            // a prey on its own cell (distance 0) is as close as a neighbour
            value = threat.value * Math.min(1, (radius + 1 - threat.distance) / radius);
          } else {
            value = 0;
          }
          break;
        }
        case SensorCode.Radiation: {
          const radiation = creature.generations.grid.radiation.at(position[0], position[1]);
          value = radiation / (1 + radiation);
          break;
        }
        default:
          // every sensor has a case: a new one without it would read NaN
          value = NaN;
      }
      values[id] = value;
    }
  }
}
