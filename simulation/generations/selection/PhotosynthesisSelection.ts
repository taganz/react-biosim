import WorldGenerations from "../WorldGenerations";
import Creature from "../../creature/Creature";
import SelectionMethod from "./SelectionMethod";
import { livingCreatures, topSurvivors } from "./topSurvivors";

/**
 * The living creatures that gained the most mass from photosynthesis (Creature.waterFromPhotosynthesis)
 * survive, as many as SELECTION_TOP_SURVIVORS of all creatures. Those that gained none never do
 */
export default class PhotosynthesisSelection
  implements SelectionMethod
{
  name = "PhotosynthesisSelection";
  prettyName = "Photosynthesis";
  isContinuous = false;
  fitnessValueName = "Mass from photosynthesis";
  controlBarFitness = {label: "Mass from photosynthesis"};
  shouldResetLastCreatureIdCreatedEveryGeneration = true;

  getSurvivors(generations: WorldGenerations): {survivors: Creature[], fitnessMaxValue : number} {
    const producers = livingCreatures(generations).filter((creature) => creature.waterFromPhotosynthesis > 0);
    const survivors = topSurvivors(generations, producers, (a, b) => b.waterFromPhotosynthesis - a.waterFromPhotosynthesis);
    return {survivors, fitnessMaxValue: survivors[0]?.waterFromPhotosynthesis ?? 0};
  }
}
