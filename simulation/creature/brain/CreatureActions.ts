import { random } from "@/simulation/helpers/random";
import Creature from "../Creature";
import { GenusKind } from "../genus";
import { TraitIds, isTraitAction } from "./buildNetwork";


// --> revisar. per evitar tenir-ho repetit a worldAtoms
export type ActionName =
  | "MoveNorth"
  | "MoveSouth"
  | "MoveEast"
  | "MoveWest"
  | "RandomMove"
  | "MoveForward"
  | "Photosynthesis"
  | "Reproduction"
  | "Attack"
  | "Stamina"
  | "MoveToPrey"
  | "FleeOrChase"
  | "BirthMass"
  | "DetectRadius"
  | "OscillatorPeriod";

export type Action = {
  name: ActionName;
  enabled: boolean;
  compatibleGenus: GenusKind[];
  mainGenus: GenusKind | null;
};


//export type Actions = Record<ActionName, Action>;
type Actions = Record<ActionName, Action>;

// compatibleGenus field values should be ordered from less to more sophisticated
export default class CreatureActions {
  data: Actions = {
    MoveNorth: {
      name: "MoveNorth",    // 0
      enabled: false,
      compatibleGenus: ["animal"],
      mainGenus: null,
    },
    MoveSouth: {
      name: "MoveSouth",  // 1
      enabled: false,
      compatibleGenus: ["animal"],
      mainGenus: null,
    },
    MoveEast: {
      name: "MoveEast", // 2
      enabled: true,
      compatibleGenus: ["animal"],
      mainGenus: null
    },
    MoveWest: {
      name: "MoveWest", // 3
      enabled: false,
      compatibleGenus: ["animal"],
      mainGenus: null,
    },
    RandomMove: {
      name: "RandomMove", // 4
      enabled: false,
      compatibleGenus: ["animal"],
      mainGenus: null,
    },
    MoveForward: {
      name: "MoveForward",  // 5
      enabled: false,
      compatibleGenus: ["animal"],
      mainGenus: null,
    },
    Photosynthesis: {
      name: "Photosynthesis", // 6
      enabled: true,
      compatibleGenus: ["plant"],
      mainGenus: "plant",
    },
    Reproduction: {
      name: "Reproduction", // 7
      enabled: true,
      compatibleGenus: ["plant", "animal"],
      mainGenus: null,
    },
    // replaces AttackPlant and AttackAnimal, which did the same (see migrateSavedSimulationData)
    Attack: {
      name: "Attack", // 8
      enabled: true,
      compatibleGenus: ["animal"],
      mainGenus: "animal",
    },
    // not executed: the weight of the first gene that drives it is the creature's stamina,
    // read once at birth (see CreatureBrain)
    Stamina: {
      name: "Stamina", // 9
      enabled: false,
      compatibleGenus: ["plant", "animal"],
      mainGenus: null,
    },
    // moves towards the closest prey, the one the prey sensors see
    MoveToPrey: {
      name: "MoveToPrey", // 10
      enabled: false,
      compatibleGenus: ["animal"],
      mainGenus: null,
    },
    // moves away from the creature the Threat sensor sees (positive output) or towards it (negative)
    FleeOrChase: {
      name: "FleeOrChase", // 11
      enabled: false,
      compatibleGenus: ["animal"],
      mainGenus: null,
    },
    // not executed: the weight of the first gene that drives it gives the creature's
    // massAtBirth, read once at birth (see CreatureBrain)
    BirthMass: {
      name: "BirthMass", // 12
      enabled: false,
      compatibleGenus: ["plant", "animal"],
      mainGenus: null,
    },
    // not executed: the weight of the first gene that drives it gives the radius of the creature's
    // searches (prey sensors, Threat, MoveToPrey, FleeOrChase), read once at birth (see CreatureBrain)
    DetectRadius: {
      name: "DetectRadius", // 13
      enabled: false,
      compatibleGenus: ["plant", "animal"],
      mainGenus: null,
    },
    // not executed: the weight of the first gene that drives it gives the period of the creature's
    // Oscillator sensor, read once at birth (see CreatureBrain)
    OscillatorPeriod: {
      name: "OscillatorPeriod", // 14
      enabled: false,
      compatibleGenus: ["plant", "animal"],
      mainGenus: null,
    },

  };

  neuronsCount: number = 0;
  enabledActions: ActionName[] = [];


  constructor (private actionAttackOffset: number
   ){

  }
  private getList() {
    const list: ActionName[] = [];
    for (const key of Object.keys(this.data) as ActionName[]) {
      const item = this.data[key];
      if (item.enabled) {
        list.push(item.name);
      }
    }
    return list;
  }

  /*
  getFamilies() : string[] {
    const list: string[] = [];
    for (const key of Object.keys(this.data) as ActionName[]) {
      const item = this.data[key];
      if (item.enabled) {
        list.push(item.compatibleGenus);
      }
    }
    return list;
  }
  */

  
  getGenusMain( index: number) : GenusKind | null {
    let i = 0;
    for (const key of Object.keys(this.data) as ActionName[]) {
      const item = this.data[key];
      if (item.enabled) {
        if (i++ == index) {
          return item.mainGenus;
        }
      }
    }
    throw new Error (`getGenusMain invalid index: ${index}  neuronsCount: ${this.neuronsCount}`);
  }
  actionsByCompatibleGenus( index: number) : GenusKind[] {
    let i = 0;
    for (const key of Object.keys(this.data) as ActionName[]) {
      const item = this.data[key];
      if (item.enabled) {
        if (i++ == index) {
          return item.compatibleGenus;
        }
      }
    }
    throw new Error (`sensorsByCompatibleGenus invalid index: ${index}  neuronsCount: ${this.neuronsCount}`);
  }

 // returns all genus compatibles with a sensor
 actionsByMainGenus( genus: GenusKind) : ActionName[] {
  let i = 0;
  let actionList : ActionName[] = [];
  for (const key of Object.keys(this.data) as ActionName[]) {
    const item = this.data[key];
    //console.log(key, item);
    if (item.enabled && item.mainGenus === genus) {
      actionList.push(item.name);
      }
    }
  return actionList;
  }
  loadFromList(names: string[]) {
    for (const key of Object.keys(this.data) as ActionName[]) {
      this.data[key].enabled = names.includes(key);
    }

    this.updateInternalValues();
    this.enabledActions = this.getList();
  }

  private updateInternalValues() {
    this.neuronsCount = 0;

    for (const { enabled } of Object.values(this.data)) {
      if (enabled) {
        this.neuronsCount++;
      }
    }
  }

  actionNameToId(actionName: ActionName): number {
    return this.enabledActions.indexOf(actionName);
  }

  // the enabled ids of the trait actions, whose genes are not connections; -1 when not enabled
  traitIds(): TraitIds {
    return {
      Stamina: this.data.Stamina.enabled ? this.actionNameToId("Stamina") : -1,
      BirthMass: this.data.BirthMass.enabled ? this.actionNameToId("BirthMass") : -1,
      DetectRadius: this.data.DetectRadius.enabled ? this.actionNameToId("DetectRadius") : -1,
      OscillatorPeriod: this.data.OscillatorPeriod.enabled ? this.actionNameToId("OscillatorPeriod") : -1,
    };
  }


  // the targets of the random genes of a new genome; not the trait actions (Stamina, BirthMass, DetectRadius,
  // OscillatorPeriod),
  // whose genes are added on their own
  enabledActionsForGenus(genus: GenusKind) : ActionName[] {
    return Object.values(this.data).filter(action =>
        action.compatibleGenus.includes(genus) && action.enabled === true && !isTraitAction(action.name)
    ).map(item => {return item.name});;
  }
  
  
  executeActions(creature: Creature, values: number[]) {
    let currentIndex = 0;
    let input = values[0];

    // MoveNorth
    if (this.data.MoveNorth.enabled) {
      if (input > 0) {
        creature.addUrgeToMove(0, -input);
      }

      currentIndex++;
      input = values[currentIndex];
    }

    // MoveSouth
    if (this.data.MoveSouth.enabled) {
      if (input > 0) {
        creature.addUrgeToMove(0, input);
      }

      currentIndex++;
      input = values[currentIndex];
    }

    // MoveEast
    if (this.data.MoveEast.enabled) {
      if (input > 0) {
        creature.addUrgeToMove(input, 0);
      }

      currentIndex++;
      input = values[currentIndex];
    }

    // MoveWest
    if (this.data.MoveWest.enabled) {
      if (input > 0) {
        creature.addUrgeToMove(-input, 0);
      }

      currentIndex++;
      input = values[currentIndex];
    }

    // RandomMove
    if (this.data.RandomMove.enabled) {
      if (input > 0) {
        creature.addUrgeToMove(
          (random() * 2 - 1) * input,
          (random() * 2 - 1) * input
        );
      }

      currentIndex++;
      input = values[currentIndex];
    }

    // MoveForward
    if (this.data.MoveForward.enabled) {
      if (input > 0) {
        creature.addUrgeToMove(
          creature.lastMovement[0],
          creature.lastMovement[1]
        );
      }
      //RD: --> MoveForward no tenia aquestes linies. Per que???
      currentIndex++;
      input = values[currentIndex];
    }

    // Photosynthesis
    if (this.data.Photosynthesis.enabled) {
      if (input > 0) {
        creature.photosynthesis(input);
        //creature.log("foto", creature.mass);
      }

      currentIndex++;
      input = values[currentIndex];
    }


    // Reproduction
    if (this.data.Reproduction.enabled) {
      if (input > 0) { 
        creature.reproduce(input);
      }

      currentIndex++;
      input = values[currentIndex];
    }

    // Attack
    if (this.data.Attack.enabled) {
      if (input > this.actionAttackOffset) {    // was 0

        const targetDirection = creature.findPreyDirection();
        if (targetDirection!=null) {
          creature.attack(input, targetDirection);
        }
      }

      currentIndex++;
      input = values[currentIndex];
    }

  // Stamina: read at birth, nothing to execute
  if (this.data.Stamina.enabled) {
    currentIndex++;
    input = values[currentIndex];
  }

  // MoveToPrey
  if (this.data.MoveToPrey.enabled) {
    if (input > 0) {
      creature.moveToPrey(input);
    }

    currentIndex++;
    input = values[currentIndex];
  }

  // FleeOrChase: positive flees, negative chases
  if (this.data.FleeOrChase.enabled) {
    if (input !== 0) {
      creature.fleeOrChase(input);
    }

    currentIndex++;
    input = values[currentIndex];
  }

  // BirthMass: read at birth, nothing to execute
  if (this.data.BirthMass.enabled) {
    currentIndex++;
    input = values[currentIndex];
  }

  // DetectRadius: read at birth, nothing to execute
  if (this.data.DetectRadius.enabled) {
    currentIndex++;
    input = values[currentIndex];
  }

  // OscillatorPeriod: read at birth, nothing to execute
  if (this.data.OscillatorPeriod.enabled) {
    currentIndex++;
    input = values[currentIndex];
  }

  }
}

