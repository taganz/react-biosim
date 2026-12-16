"use client";

import { useAtom } from "jotai";
import NumberInput from "@/components/global/inputs/NumberInput";
import SelectInput from "@/components/global/inputs/SelectInput";
import CheckboxInput from "@/components/global/inputs/CheckboxInput";
import TextInput from "@/components/global/inputs/TextInput";
import { PhenoTypeColorMode } from "@/simulation/creature/PhenoTypeColorMode";
import useWorldValue from "@/hooks/useWorldValue";
import { RestartCriterion } from "@/simulation/world/WorldControllerData";
import {
  EvolutionChartKind,
  SimulationChart,
  evolutionChartAtom,
  showBittenPlantsAtom,
  bittenPlantsColorAtom,
  showMutationsAtom,
  showWaterAtom,
  simulationChartAtom,
} from "../../store/guiControlsAtoms";
import OptionRow from "../OptionRow";
import useSetRunOptions from "./useSetRunOptions";
import FitnessChart from "./charts/FitnessChart";
import PopulationChart from "./charts/PopulationChart";
import WaterChart from "./charts/WaterChart";
import RunTimes from "./RunTimes";
import LogSection from "./LogSection";
import RadiationSection from "./RadiationSection";

// the generator keeps 32 bits of the seed
const MAX_SEED = 0xffffffff;

// Options of the running simulation. Unlike the Scenario tab they have no draft:
// they apply at once (the seed, at the next Restart).
export default function SimulationPanel() {
  const setRunOptions = useSetRunOptions();
  const simCode = useWorldValue((world) => world.simCode, "");
  const seed = useWorldValue((world) => world.simData.worldControllerData.seed, undefined);
  // the seed of the running simulation, which the settings may not have (random seed)
  const runSeed = useWorldValue((world) => world.seed, null);
  const phenotypeColorMode = useWorldValue<PhenoTypeColorMode>(
    (world) => world.generations.phenotypeColorMode,
    "genome"
  );
  const showObjects = useWorldValue((world) => world.showObjects, true);
  const [showWater, setShowWater] = useAtom(showWaterAtom);
  const [showMutations, setShowMutations] = useAtom(showMutationsAtom);
  const [showBittenPlants, setShowBittenPlants] = useAtom(showBittenPlantsAtom);
  const [bittenPlantsColor, setBittenPlantsColor] = useAtom(bittenPlantsColorAtom);
  const autoRestarts = useWorldValue((world) => world.autoRestarts, 0);
  const restartWhen = useWorldValue<RestartCriterion>((world) => world.restartWhen, "extinct");
  const isSeedFixed = seed !== undefined;
  const [chart, setChart] = useAtom(simulationChartAtom);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <OptionRow
          title="Simulation code"
          htmlFor="simCode"
          description="A name for this run, used in the names of saved files."
          help="It goes into the names of saved files, images, GIFs and logs. A change applies at once, and later restarts keep it. Otherwise Restart picks a new random code, unless the seed is fixed and the scenario has not changed."
        >
          <TextInput
            id="simCode"
            value={simCode}
            onChange={(value) => setRunOptions({ simCode: value })}
            maxLength={20}
            // it goes into file names
            disallowed={/[^A-Za-z0-9_-]/g}
          />
        </OptionRow>
        <OptionRow
          title="Fixed seed"
          htmlFor="fixedSeed"
          description={
            <>
              {isSeedFixed ? "Every Restart repeats the same simulation." : "Every Restart picks a new random seed."}
              {runSeed !== null && (
                <>
                  {" "}Running seed: <b>{runSeed}</b>
                  {seed !== runSeed && (
                    <>
                      {" "}(
                      <button type="button" className="underline" onClick={() => setRunOptions({ seed: runSeed })}>
                        fix it
                      </button>
                      )
                    </>
                  )}
                  .
                </>
              )}
            </>
          }
          help="With a fixed seed every Restart repeats the same simulation (same settings and map); change the seed to get another one. Without it, no two runs are the same. The seed is used when the simulation starts, so a change takes effect at the next Restart."
        >
          <div className="flex items-center gap-2">
            <CheckboxInput
              id="fixedSeed"
              checked={isSeedFixed}
              // fixing the seed starts from the one the running simulation uses
              onChange={(checked) => setRunOptions({ seed: checked ? runSeed ?? 0 : null })}
            />
            {isSeedFixed && (
              <div className="min-w-0 grow">
                <NumberInput
                  value={seed ?? 0}
                  onChange={(value) => setRunOptions({ seed: value })}
                  integer
                  min={0}
                  max={MAX_SEED}
                />
              </div>
            )}
          </div>
        </OptionRow>
        <OptionRow
          title="Restart when"
          htmlFor="restartWhen"
          description={
            <>
              When the simulation starts again from generation 1. Automatic restarts:{" "}
              <b className="tabular-nums">{autoRestarts}</b>.
            </>
          }
          help={
            <>
              When this happens during a step, the simulation waits four seconds and starts again from generation 1,
              as after an extinction. It always restarts when no creature is alive. <b>No animals are alive</b>{" "}
              restarts when the last animal dies (only plants are left), and <b>No large animals are alive</b> when
              the last large animal dies (only plants and small animals are left); each one only once the run has
              had such animals. A change applies at once. <b>Automatic restarts</b> counts the restarts the
              simulation made by itself since you last pressed Restart or loaded a simulation.
            </>
          }
        >
          <SelectInput
            id="restartWhen"
            value={restartWhen}
            onChange={(value: string) => setRunOptions({ restartWhen: value as RestartCriterion })}
          >
            <option value="extinct">No creatures are alive</option>
            <option value="noAnimals">No animals are alive</option>
            <option value="noLargeAnimals">No large animals are alive</option>
          </SelectInput>
        </OptionRow>
      </div>

      <div className="flex flex-col gap-3 border-t border-grey-mid pt-3">
        <OptionRow title="Chart" htmlFor="simulationChart" description="What the chart below shows.">
          <SelectInput
            id="simulationChart"
            value={chart}
            onChange={(value: string) => setChart(value as SimulationChart)}
          >
            <option value="evolution">Evolution</option>
          </SelectInput>
        </OptionRow>
        {chart === "evolution" && <EvolutionChart />}
        <RunTimes />
      </div>

      <div className="flex flex-col gap-3 border-t border-grey-mid pt-3">
        <OptionRow
          title="Show objects"
          htmlFor="showObjects"
          description="Draws the areas of the map (reproduction, spawn, rain, radiation) on the world. Obstacles are always drawn."
          help="Hidden areas still act on the creatures, and saved images and GIFs leave them out too. It is not saved with the simulation."
        >
          <CheckboxInput
            id="showObjects"
            checked={showObjects}
            onChange={(checked) => setRunOptions({ showObjects: checked })}
          />
        </OptionRow>
        <OptionRow
          title="Show water"
          htmlFor="showWater"
          description="Paints the water of every empty cell, from grey (none) to blue (full)."
          help="The water of a cell as a percentage of its capacity. It is not saved with the simulation, and GIFs recorded while it is on show the water too."
        >
          <CheckboxInput id="showWater" checked={showWater} onChange={setShowWater} />
        </OptionRow>
        <OptionRow
          title="Show mutations"
          htmlFor="showMutations"
          description="In continuous runs, a yellow ring grows from every creature born with a mutated genome."
          help="A child is marked when its genes are not the same as its parent's, so it starts a new species. Each ring lasts under a second of real time, whatever the speed, and at most 30 are drawn at once. Only continuous runs are marked. It is not saved with the simulation, and saved images and GIFs leave the rings out."
        >
          <CheckboxInput id="showMutations" checked={showMutations} onChange={setShowMutations} />
        </OptionRow>
        <OptionRow
          title="Show bitten plants"
          htmlFor="showBittenPlants"
          description="An outline, grey by default, fading out over 20 steps, around every plant an animal has just bitten and every cell where it ate a whole plant."
          help="The outline goes around the cell, so it can be seen with the animal that is eating standing on the plant. A plant eaten whole leaves the world, so its cell is marked instead. At a high speed the outlines fade sooner. The square next to the checkbox chooses its colour. A saved file keeps both, and saved images and GIFs leave the outlines out."
        >
          <div className="flex items-center gap-2">
            <CheckboxInput id="showBittenPlants" checked={showBittenPlants} onChange={setShowBittenPlants} />
            <input
              type="color"
              aria-label="Colour of the bitten plants outline"
              title="Colour of the outline"
              value={bittenPlantsColor}
              onChange={(e) => setBittenPlantsColor(e.target.value)}
              className="h-6 w-8 cursor-pointer bg-transparent"
            />
          </div>
        </OptionRow>
        <OptionRow
          title="Phenotype mode"
          htmlFor="phenotypeMode"
          description="How the creatures are coloured."
          help={
            <ul>
              <li><b>Genome:</b> the colour comes from the genome, so each species has its own colour.</li>
              <li><b>Trophic level:</b> green for plants, blue for small animals and red for large animals. The shade comes from the genome.</li>
              <li><b>Green plants:</b> plants are shades of green, and every other species has its own colour that is not green.</li>
              <li><b>Mobility:</b> green for plants, orange for animals that cannot move and blue for animals that can. Each species has its own shade.</li>
              <li><b>Genus:</b> green plants, orange still and blue mobile small animals, purple still and red mobile large animals. Each species has its own shade.</li>
            </ul>
          }
        >
          <SelectInput
            id="phenotypeMode"
            value={phenotypeColorMode}
            onChange={(value: string) => setRunOptions({ phenotypeColorMode: value as PhenoTypeColorMode })}
          >
            <option value="genome">Genome</option>
            <option value="trophicLevel">Trophic level</option>
            <option value="greenPlants">Green plants</option>
            <option value="mobility">Mobility</option>
            <option value="genus">Genus</option>
          </SelectInput>
        </OptionRow>
      </div>

      <RadiationSection />
      <LogSection />
    </div>
  );
}

// The evolution chart: the fitness per generation, or the population or the water over time (runs with metabolism)
function EvolutionChart() {
  const [chosen, setChosen] = useAtom(evolutionChartAtom);
  const isContinuous = useWorldValue((world) => world.generations.isContinuous, false);
  const metabolismEnabled = useWorldValue((world) => world.generations.metabolismEnabled, false);
  const fitnessValueName = useWorldValue(
    (world) => world.generations.isContinuous ? "Population" : world.generations.selectionMethod.fitnessValueName,
    ""
  );
  // until one is chosen, continuous runs with metabolism show the population, which says the most about them
  const kind: EvolutionChartKind = chosen ?? (isContinuous && metabolismEnabled ? "population" : "fitness");
  const fitnessLabel = isContinuous ? "Population per generation" : `Fitness (${fitnessValueName})`;

  return (
    <>
      <OptionRow
        title="Evolution"
        htmlFor="evolutionChart"
        description={
          kind === "fitness"
            ? "The fitness of every generation."
            : kind === "population"
              ? "The creatures alive, by kind, over time."
              : "The water in the cloud, cells, plants and animals over time."
        }
        help={
          <>
            <b>Fitness:</b> the value the selection method gives each generation (in continuous runs, the creatures
            alive at its end). <b>Population</b> and <b>Water</b> are counted every few steps, only in runs with
            metabolism, and saved with the stats.
          </>
        }
      >
        <SelectInput
          id="evolutionChart"
          value={kind}
          onChange={(value: string) => setChosen(value as EvolutionChartKind)}
        >
          <option value="fitness">{fitnessLabel}</option>
          <option value="population">Population</option>
          <option value="water">Water</option>
        </SelectInput>
      </OptionRow>
      {kind === "fitness" ? (
        <FitnessChart />
      ) : !metabolismEnabled ? (
        <p className="text-sm">This run has no metabolism, so the {kind} is not counted.</p>
      ) : kind === "population" ? (
        <PopulationChart />
      ) : (
        <WaterChart />
      )}
    </>
  );
}
