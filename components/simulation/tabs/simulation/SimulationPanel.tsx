"use client";

import NumberInput from "@/components/global/inputs/NumberInput";
import SelectInput from "@/components/global/inputs/SelectInput";
import CheckboxInput from "@/components/global/inputs/CheckboxInput";
import TextInput from "@/components/global/inputs/TextInput";
import { PhenoTypeColorMode } from "@/simulation/creature/PhenoTypeColorMode";
import useWorldValue from "@/hooks/useWorldValue";
import { RestartCriterion } from "@/simulation/world/WorldControllerData";
import { FIELDS_GRID } from "../Section";
import CollapsibleSection from "../CollapsibleSection";
import useSetRunOptions from "./useSetRunOptions";
import FitnessGraph from "./FitnessGraph";
import WorldWaterStatus from "./WorldWaterStatus";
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
  const autoRestarts = useWorldValue((world) => world.autoRestarts, 0);
  const restartWhen = useWorldValue<RestartCriterion>((world) => world.restartWhen, "extinct");
  const isSeedFixed = seed !== undefined;

  return (
    <div className="flex flex-col gap-4">
      <CollapsibleSection title="Run">
        <div className={FIELDS_GRID}>
          <div className="flex flex-col gap-1">
            <TextInput
              label="Simulation code"
              value={simCode}
              onChange={(value) => setRunOptions({ simCode: value })}
              maxLength={20}
              // it goes into file names
              disallowed={/[^A-Za-z0-9_-]/g}
            />
            <p className="text-xs">
              A name for this run, used in the names of saved files, images, GIFs and logs. A change applies
              at once, and later restarts keep it. Otherwise Restart picks a new random code, unless the seed is
              fixed and the scenario has not changed.
            </p>
          </div>
        </div>
        <div className={FIELDS_GRID}>
          <div className="flex flex-col gap-1">
            <CheckboxInput
              id="fixedSeed"
              label="Fixed seed"
              checked={isSeedFixed}
              // fixing the seed starts from the one the running simulation uses
              onChange={(checked) => setRunOptions({ seed: checked ? runSeed ?? 0 : null })}
            />
            {isSeedFixed && (
              <NumberInput
                label="Seed"
                value={seed ?? 0}
                onChange={(value) => setRunOptions({ seed: value })}
                integer
                min={0}
                max={MAX_SEED}
              />
            )}
          </div>
          <div className="flex flex-col gap-1">
            <p className="text-xs">
              {isSeedFixed
                ? "Every Restart repeats the same simulation (same settings and map). Change the seed to get another one."
                : "Every Restart picks a new random seed, so no two runs are the same."}{" "}
              The seed is used when the simulation starts, so it takes effect at the next Restart.
            </p>
            {runSeed !== null && (
              <p className="text-xs">
                The running simulation uses seed <b>{runSeed}</b>.
                {seed !== runSeed && (
                  <>
                    {" "}
                    <button
                      type="button"
                      className="underline"
                      onClick={() => setRunOptions({ seed: runSeed })}
                    >
                      Fix this seed
                    </button>
                  </>
                )}
              </p>
            )}
          </div>
        </div>
        <div className={FIELDS_GRID}>
          <div className="flex flex-col gap-1">
            <SelectInput
              label="Restart when"
              value={restartWhen}
              onChange={(value: string) => setRunOptions({ restartWhen: value as RestartCriterion })}
            >
              <option value="extinct">No creatures are alive</option>
              <option value="noAnimals">No animals are alive</option>
              <option value="noLargeAnimals">No large animals are alive</option>
            </SelectInput>
            <p className="text-sm">
              <b>Automatic restarts:</b> <span className="tabular-nums">{autoRestarts}</span>
            </p>
          </div>
          <div className="flex flex-col gap-1">
            <p className="text-xs">
              When this happens during a step, the simulation waits one second and starts again from
              generation 1, as after an extinction. It always restarts when no creature is alive.
              <b> No animals are alive</b> restarts when the last animal dies (only plants are left), and
              <b> No large animals are alive</b> when the last large animal dies (only plants and small animals
              are left); each one only once the run has had such animals, so a run without them is not
              restarted. A change applies at once. <b>Automatic restarts</b> counts the restarts the simulation
              made by itself since you last pressed Restart or loaded a simulation.
            </p>
          </div>
        </div>
        <div className={FIELDS_GRID}>
          <div className="flex flex-col gap-1">
            <SelectInput
              label="Phenotype mode"
              value={phenotypeColorMode}
              onChange={(value: string) =>
                setRunOptions({ phenotypeColorMode: value as PhenoTypeColorMode })
              }
            >
              <option value="genome">Genome</option>
              <option value="trophicLevel">Trophic level</option>
              <option value="greenPlants">Green plants</option>
              <option value="mobility">Mobility</option>
              <option value="genus">Genus</option>
            </SelectInput>
            <ul className="text-xs">
              <li><b>Genome:</b> the colour comes from the genome, so each species has its own colour.</li>
              <li><b>Trophic level:</b> green for plants, blue for small animals and red for large animals. The shade comes from the genome.</li>
              <li><b>Green plants:</b> plants are shades of green, and every other species has its own colour that is not green.</li>
              <li><b>Mobility:</b> green for plants, orange for animals that cannot move and blue for animals that can (their brain is connected to a movement action). Each species has its own shade of that colour.</li>
              <li><b>Genus:</b> one colour for each genus: green for plants, orange for still small animals, blue for mobile small animals, purple for still large animals and red for mobile large animals. Each species has its own shade of that colour.</li>
            </ul>
          </div>
          <div className="flex flex-col gap-1">
            <CheckboxInput
              id="showObjects"
              label="Show objects"
              checked={showObjects}
              onChange={(checked) => setRunOptions({ showObjects: checked })}
            />
            <p className="text-xs">
              Draws the objects of the map on the world. Hidden objects still act on the creatures (obstacles
              still block them), and saved images and GIFs leave them out too.
            </p>
          </div>
        </div>
      </CollapsibleSection>
      <FitnessGraph />
      <WorldWaterStatus />
      <RadiationSection />
      <LogSection />
    </div>
  );
}
