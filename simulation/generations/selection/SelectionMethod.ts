import Creature from "../../creature/Creature";
import WorldGenerations from "../WorldGenerations";

/** Chooses the parents of the next generation. See docs/reference/population-and-selection.md */
export default interface SelectionMethod {
  /** Class name; saved in files and used as key in selectionMap */
  name: string;
  prettyName: string;
  /**
   * If true, creatures reproduce during the generation and the water is not reset between
   * generations. Not related to continuous runs (WorldGenerationsData.simulationType),
   * where no selection method is used.
   */
  isContinuous: boolean;
  /** Title of the fitness chart in the Stats tab */
  fitnessValueName: string;
  /**
   * The fitness shown in the control bar instead of the survivors, for methods that keep a fixed
   * share of the creatures, where the survival rate says nothing. unit follows the value
   */
  controlBarFitness?: {label: string, unit?: string};
  shouldResetLastCreatureIdCreatedEveryGeneration : boolean;
  /** If true, creatures record their distance to the goal (see Creature.goalProgress) */
  tracksGoalDistance?: boolean;
  /**
   * Called at the end of a generation; fitnessMaxValue is the value plotted in the Stats tab. Choose among
   * generations.selectableCreatures: the fixed copies (fixedSpecies.ts) are never survivors
   */
  getSurvivors(generations: WorldGenerations): {survivors: Creature[], fitnessMaxValue : number};
  //onDrawBeforeCreatures?(worldController: WorldController): void;
  //onDrawAfterCreatures?(worldController: WorldController): void;
}
