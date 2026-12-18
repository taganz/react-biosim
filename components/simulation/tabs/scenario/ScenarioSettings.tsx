"use client";

import { CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { useAtom, useAtomValue } from "jotai";
import classNames from "classnames";
import {
  isSelectionAllowed,
  METABOLISM_FALLBACK_SELECTION,
  selectionMethodOptions,
  selectSelectionMethod,
} from "@/simulation/generations/selection/selectionMethodOptions";
import { populationStrategyOptions, selectPopulationStrategy } from "@/simulation/generations/population/populationStrategyOptions";
import { worldControllerAtom, simulationDataAtom } from "../../store";
import NumberInput from "@/components/global/inputs/NumberInput";
import SelectInput from "@/components/global/inputs/SelectInput";
import CheckboxInput from "@/components/global/inputs/CheckboxInput";
import Button from "@/components/global/Button";
import { Sensor, SensorName } from "@/simulation/creature/brain/CreatureSensors";
import { Action, ActionName } from "@/simulation/creature/brain/CreatureActions";
import { isTraitAction, TRAIT_NAMES, TraitName } from "@/simulation/creature/brain/buildNetwork";
import { GENE_TRAITS, GeneTraitOrder, geneTraitSettings } from "@/simulation/generations/selection/GeneTraitSelection";
import { MutationMode } from "@/simulation/creature/brain/MutationMode";
import { SimulationType } from "@/simulation/generations/SimulationType";
import { RainType, rainTypeOptions } from "@/simulation/water/RainType";
import WorldControllerData from "@/simulation/world/WorldControllerData";
import WorldGenerationsData from "@/simulation/generations/WorldGenerationsData";
import { WaterData } from "@/simulation/water/WaterData";
import { checkWaterSettings } from "@/simulation/water/checkWaterSettings";
import UpdateParametersButton from "../../UpdateParametersButton";
import RestartButton from "../../RestartButton";
import useWorldValue from "@/hooks/useWorldValue";
import { FIELDS_GRID } from "../Section";
import ScenarioSection from "./ScenarioSection";
import { getChangedSections, ScenarioSection as ScenarioSectionId } from "./scenarioSectionChanges";
import MapDesigner from "./map/MapDesigner";
import ScenarioConstants from "./ScenarioConstants";
import BrainChangeNotice from "./BrainChangeNotice";
import Generation1Summary from "./Generation1Summary";
import { draftKeepingBrains } from "@/simulation/creature/importSpecies";
import { SimulationData } from "@/simulation/SimulationData";
import { RADIATION_HALF_LIFE_DEFAULT } from "@/simulation/radiation/radiationDefaults";
import {
  SPECIES_WEIGHT_THRESHOLD_DEFAULT, WEIGHT_DRIFT_PROBABILITY_DEFAULT, WEIGHT_DRIFT_STEP_DEFAULT,
} from "@/simulation/creature/brain/geneWeight";

// the reference of every sensor and action, on GitHub
const SENSORS_AND_ACTIONS_DOC = "https://github.com/taganz/react-biosim/blob/main/docs/reference/sensors-and-actions.md";

const getPrettyName = (name: string) => name.replace(/([A-Z])/g, " $1").trim();

const getSensorLabel = (sensor: Sensor) =>
  `${getPrettyName(sensor.name)} (${sensor.neuronCount} ${
    sensor.neuronCount == 1 ? "neuron" : "neurons"
  })`;

const getActionLabel = (action: Action) => `${getPrettyName(action.name)} (1 neuron)`;

// Edits a draft (simulationDataAtom), the settings of the Scenario tab. The running simulation keeps its own
// simulationData until the draft is applied with "Update simulation" or "Restart".
export default function ScenarioSettings() {
  const worldController = useAtomValue(worldControllerAtom);
  const [simulationData, setDraft] = useAtom(simulationDataAtom);
  // every edit here goes through this: one that changes the enabled sensors, the enabled actions or
  // Max neurons rewrites the genomes of the draft (species of generation 1, plant genes) so they keep their brains
  const setSimulationData = (change: (prev: SimulationData) => SimulationData) =>
    setDraft((prev) => draftKeepingBrains(prev, change(prev)));
  const appliedSimulationData = useWorldValue((world) => world.simData, null);
  const hasPendingChanges =
    appliedSimulationData !== null && appliedSimulationData !== simulationData;
  // the height of the sticky banner, which changes with its messages and the width
  const bannerRef = useRef<HTMLDivElement>(null);
  const [bannerHeight, setBannerHeight] = useState(0);
  useEffect(() => {
    const banner = bannerRef.current;
    if (!banner || !hasPendingChanges) return;
    const observer = new ResizeObserver(() => setBannerHeight(banner.offsetHeight));
    observer.observe(banner);
    return () => observer.disconnect();
  }, [hasPendingChanges]);
  const changedSections = useMemo(
    () => (appliedSimulationData ? getChangedSections(simulationData, appliedSimulationData) : new Set<ScenarioSectionId>()),
    [simulationData, appliedSimulationData]
  );


  const { worldControllerData, worldGenerationsData, waterData } = simulationData;
  const { enabledSensors, enabledActions } = worldGenerationsData;
  const isContinuous = worldGenerationsData.simulationType === "continuous";
  // in continuous runs, new creatures only come from the Reproduction action
  const continuousWarnings = !isContinuous ? [] : [
    !worldGenerationsData.metabolismEnabled &&
      "Metabolism is off, so mass never changes and the Reproduction action never succeeds.",
    !enabledActions.includes("Reproduction") && "The Reproduction action is not enabled.",
  ].filter((warning): warning is string => Boolean(warning));
  const waterCheck = checkWaterSettings(simulationData);
  const sensors = Object.values(worldController?.generations.sensors.data ?? {});
  const actions = Object.values(worldController?.generations.actions.data ?? {});

  const setWorldValue = <K extends keyof WorldControllerData>(key: K, value: WorldControllerData[K]) =>
    setSimulationData((prev) => ({
      ...prev,
      worldControllerData: { ...prev.worldControllerData, [key]: value },
    }));

  const setGenerationsValue = <K extends keyof WorldGenerationsData>(key: K, value: WorldGenerationsData[K]) =>
    setSimulationData((prev) => ({
      ...prev,
      worldGenerationsData: { ...prev.worldGenerationsData, [key]: value },
    }));

  const setWaterValue = <K extends keyof WaterData>(key: K, value: WaterData[K]) =>
    setSimulationData((prev) => ({
      ...prev,
      waterData: { ...prev.waterData, [key]: value },
    }));

  // The cost of thinking with a sensor or an action, 0 when it has none. A cost of 0 is not kept
  const sensorCost = (name: SensorName) => worldControllerData.SENSOR_COSTS?.[name] ?? 0;
  const actionCost = (name: ActionName) => worldControllerData.ACTION_COSTS?.[name] ?? 0;
  const setSensorCost = (name: SensorName, value: number) => {
    const { [name]: _old, ...others } = worldControllerData.SENSOR_COSTS ?? {};
    setWorldValue("SENSOR_COSTS", value === 0 ? others : { ...others, [name]: value });
  };
  const setActionCost = (name: ActionName, value: number) => {
    const { [name]: _old, ...others } = worldControllerData.ACTION_COSTS ?? {};
    setWorldValue("ACTION_COSTS", value === 0 ? others : { ...others, [name]: value });
  };

  // at least one sensor and one action must stay enabled
  const handleSensorChange = (name: SensorName, checked: boolean) => {
    if (checked) {
      setGenerationsValue("enabledSensors", [...enabledSensors, name]);
    } else if (enabledSensors.length > 1) {
      setGenerationsValue("enabledSensors", enabledSensors.filter((item) => item !== name));
    }
  };

  const handleActionChange = (name: ActionName, checked: boolean) => {
    if (checked) {
      setGenerationsValue("enabledActions", [...enabledActions, name]);
    } else if (enabledActions.length > 1) {
      setGenerationsValue("enabledActions", enabledActions.filter((item) => item !== name));
    }
  };

  // some selection methods are not allowed with metabolism: turning it on replaces them
  const withMetabolism = (data: WorldGenerationsData, metabolismEnabled: boolean): WorldGenerationsData => ({
    ...data,
    metabolismEnabled,
    selectionMethod: isSelectionAllowed(data.selectionMethod.name, metabolismEnabled)
      ? data.selectionMethod
      : selectSelectionMethod(METABOLISM_FALLBACK_SELECTION),
  });
  // the notice after turning metabolism on replaced the selection method; hidden once the user
  // changes the method or turns metabolism off
  const [replacedSelection, setReplacedSelection] = useState<string | null>(null);
  const noteMetabolismOn = () => {
    const current = worldGenerationsData.selectionMethod.name;
    if (!isSelectionAllowed(current, true)) {
      setReplacedSelection(selectionMethodOptions.find((option) => option.value === current)?.label ?? current);
    }
  };
  const showReplacedSelection = replacedSelection !== null && worldGenerationsData.metabolismEnabled
    && worldGenerationsData.selectionMethod.name === METABOLISM_FALLBACK_SELECTION;
  const fallbackLabel = selectionMethodOptions.find((option) => option.value === METABOLISM_FALLBACK_SELECTION)?.label;
  const selectionOption = selectionMethodOptions.find(
    (option) => option.value === worldGenerationsData.selectionMethod.name);
  // a loaded file can still have a combination the selector does not allow
  const selectionNotAllowed = !isSelectionAllowed(
    worldGenerationsData.selectionMethod.name, worldGenerationsData.metabolismEnabled);

  // Gene Trait: the trait gene and the order, kept in the constants
  const geneTrait = geneTraitSettings(simulationData.constants);
  const setSelectionConstant = (key: "SELECTION_GENE_TRAIT" | "SELECTION_GENE_TRAIT_ORDER", value: string) =>
    setSimulationData((prev) => ({ ...prev, constants: { ...prev.constants, [key]: value } }));

  const handlePopulationStrategyChange = (value: string) =>
    setSimulationData((prev) => ({
      ...prev,
      worldGenerationsData: { ...prev.worldGenerationsData, populationStrategy: selectPopulationStrategy(value) },
    }));

  const handleDiscard = () => {
    if (appliedSimulationData) setDraft(appliedSimulationData);
  };

  return (
    // while the banner is sticky, fields scrolled into view stop below it (see TabPanel)
    <div
      className="flex flex-col gap-4"
      style={{ "--panel-sticky-height": `${hasPendingChanges ? bannerHeight : 0}px` } as CSSProperties}
    >
      {/* === APPLY CHANGES === */}
      {/* sticky only with changes to apply, so its buttons stay at hand; otherwise it is only a note */}
      <div
        ref={bannerRef}
        className={classNames(
          "flex flex-col gap-2 rounded-md p-3",
          hasPendingChanges
            ? "sticky top-[calc(var(--control-bar-height)+var(--tab-bar-height))] z-10 bg-grey-mid"
            : "border border-grey-mid bg-grey-dark"
        )}
      >
        <p className="font-bold">
          {hasPendingChanges
            ? "You have changes that are not applied yet."
            : "These settings match the running simulation."}
        </p>
        {hasPendingChanges && (
          <div className="flex flex-wrap gap-2">
            <UpdateParametersButton />
            <RestartButton />
            <Button variant="dark" onClick={handleDiscard}>
              Discard changes
            </Button>
          </div>
        )}
        {hasPendingChanges && <BrainChangeNotice draft={worldGenerationsData} />}
        {waterCheck.errors.length > 0 && (
          <p className="bg-red p-2 text-sm">Update simulation and Restart are disabled: the water settings are not valid (see World → Water).</p>
        )}
        <p className="text-xs">
          &quot;Update simulation&quot; applies the changes and keeps the current creatures.
          &quot;Restart&quot; starts again from generation 1.
        </p>
      </div>

      {/* === WORLD === */}
      <ScenarioSection id="world" changed={changedSections} title="World">
        <div className={FIELDS_GRID}>
          <NumberInput
            label="World size"
            value={worldControllerData.size}
            onChange={(value) => setWorldValue("size", value)}
            integer
            min={10}
            max={1000}
          />
        </div>

        <h4 className="font-bold">Water</h4>
        {waterCheck.errors.length > 0 && (
          <div className="bg-red p-2 text-sm">
            <p>The simulation cannot start with these settings:</p>
            <ul className="list-disc pl-5">
              {waterCheck.errors.map((error) => <li key={error}>{error}</li>)}
            </ul>
          </div>
        )}
        {waterCheck.warnings.length > 0 && (
          <div className="border border-red p-2 text-sm">
            <ul className="list-disc pl-5">
              {waterCheck.warnings.map((warning) => <li key={warning}>{warning}</li>)}
            </ul>
          </div>
        )}
        <div className={FIELDS_GRID}>
          <NumberInput
            label="Cell water capacity"
            value={waterData.waterCellCapacity}
            onChange={(value) => setWaterValue("waterCellCapacity", value)}
            step={1}
            min={0}
          />
          <NumberInput
            label="Total water (per cell)"
            value={waterData.waterTotalPerCell}
            onChange={(value) => setWaterValue("waterTotalPerCell", value)}
            step={1}
            min={0}
          />
          <NumberInput
            label="Rain max per cell"
            value={waterData.waterRainMaxPerCell}
            onChange={(value) => setWaterValue("waterRainMaxPerCell", value)}
            step={1}
            min={0}
          />
          <NumberInput
            label="Initial water per cell"
            value={waterData.waterFirstRainPerCell}
            onChange={(value) => setWaterValue("waterFirstRainPerCell", value)}
            step={1}
            min={0}
          />
          <NumberInput
            label="Evaporation"
            value={waterData.waterEvaporationPerCellPerGeneration}
            onChange={(value) => setWaterValue("waterEvaporationPerCellPerGeneration", value)}
            step={1}
            min={0}
          />
          <SelectInput
            label="Rain type"
            value={waterData.rainType}
            onChange={(value: string) => setWaterValue("rainType", value as RainType)}
          >
            {rainTypeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </SelectInput>
        </div>

        <h4 className="font-bold">Map</h4>
        <p className="text-xs">Obstacles and areas. Like the other settings, changes are applied with Update simulation or Restart.</p>
        <MapDesigner />
      </ScenarioSection>

      {/* === GENERATIONS === */}
      <ScenarioSection id="generations" changed={changedSections} title="Generations">
        <div className={FIELDS_GRID}>
          <NumberInput
            label="Initial population"
            value={worldGenerationsData.initialPopulation}
            onChange={(value) => setGenerationsValue("initialPopulation", value)}
            integer
            min={1}
            // every creature needs its own cell, and the engine refuses a full world
            max={worldControllerData.size * worldControllerData.size - 1}
          />
          <NumberInput
            label="Steps per generation"
            value={worldControllerData.stepsPerGen}
            onChange={(value) => setWorldValue("stepsPerGen", value)}
            integer
            min={1}
          />
        </div>
        <div className="flex flex-col gap-1">
          <CheckboxInput
            id="metabolismEnabled"
            label="Metabolism"
            checked={worldGenerationsData.metabolismEnabled}
            onChange={(checked) => {
              if (checked) noteMetabolismOn();
              else setReplacedSelection(null);
              setSimulationData((prev) => ({
                ...prev,
                worldGenerationsData: withMetabolism(prev.worldGenerationsData, checked),
              }));
            }}
          />
          <p className="text-xs">
            On: creatures gain mass by photosynthesis or by eating prey, and spend it every step
            and when they move, attack or reproduce. They die when it reaches 0. Off: mass never
            changes, so the Reproduction action never succeeds.
          </p>
          {showReplacedSelection && (
            <p className="border border-red p-2 text-sm">
              {replacedSelection} is not possible with metabolism, so the selection method was changed
              to {fallbackLabel}.
            </p>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <SelectInput
              label="Simulation type"
              value={worldGenerationsData.simulationType}
              onChange={(value: string) => setGenerationsValue("simulationType", value as SimulationType)}
            >
              <option value="generational">Generational</option>
              <option value="continuous">Continuous</option>
            </SelectInput>
            <ul className="text-xs">
              <li><b>Generational:</b> at the end of each generation the selection method picks the survivors, and the next generation is made of their children.</li>
              <li><b>Continuous:</b> creatures carry on from one generation to the next. They are born with the Reproduction action and die of hunger, attacks or old age. A generation is only a time window for the stats.</li>
            </ul>
          </div>
          <div className="flex flex-col gap-1">
            <NumberInput
              label="Maximum age (steps)"
              value={worldGenerationsData.maxAge}
              onChange={(value) => setGenerationsValue("maxAge", value)}
              integer
              min={1}
            />
            <p className="text-xs">
              A creature older than this, give or take up to 10% drawn at birth, dies, so creatures born together do not all die in the same step.
              {!isContinuous && " In generational runs it only matters if it is shorter than the generation."}
            </p>
          </div>
          <div className="flex flex-col gap-1">
            <SelectInput
              label="Population strategy"
              value={worldGenerationsData.populationStrategy.name}
              onChange={handlePopulationStrategyChange}
            >
              {populationStrategyOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </SelectInput>
            {isContinuous && (
              <p className="text-xs">Continuous runs use it only to create generation 1.</p>
            )}
          </div>
          {!isContinuous && (
            <div className="flex flex-col gap-1">
              <SelectInput
                label="Selection method"
                value={worldGenerationsData.selectionMethod.name}
                onChange={(value: string) => {
                  setReplacedSelection(null);
                  setGenerationsValue("selectionMethod", selectSelectionMethod(value));
                }}
              >
                {selectionMethodOptions.map((option) => (
                  <option
                    key={option.value}
                    value={option.value}
                    disabled={!isSelectionAllowed(option.value, worldGenerationsData.metabolismEnabled)}
                  >
                    {option.label}
                  </option>
                ))}
              </SelectInput>
              {selectionOption && <p className="text-xs">{selectionOption.description}</p>}
              {worldGenerationsData.selectionMethod.name === "GeneTraitSelection" && (
                <>
                  <SelectInput
                    label="Trait gene"
                    value={geneTrait.trait}
                    onChange={(value: string) => setSelectionConstant("SELECTION_GENE_TRAIT", value as TraitName)}
                  >
                    {TRAIT_NAMES.map((trait) => (
                      <option key={trait} value={trait}>{GENE_TRAITS[trait].label}</option>
                    ))}
                  </SelectInput>
                  <SelectInput
                    label="Survivors"
                    value={geneTrait.order}
                    onChange={(value: string) => setSelectionConstant("SELECTION_GENE_TRAIT_ORDER", value as GeneTraitOrder)}
                  >
                    <option value="highest">Highest values</option>
                    <option value="lowest">Lowest values</option>
                  </SelectInput>
                  {!enabledActions.includes(geneTrait.trait) && (
                    <p className="bg-red p-2 text-sm">
                      The {getPrettyName(geneTrait.trait)} action is not enabled, so every creature has the same
                      value and the survivors are picked at random. Enable it in Actions.
                    </p>
                  )}
                </>
              )}
              {selectionNotAllowed && (
                <p className="bg-red p-2 text-sm">
                  This method does not work with metabolism. Choose another one, or turn metabolism off.
                </p>
              )}
            </div>
          )}
        </div>
        <Generation1Summary defaultSpecies={worldGenerationsData.populationStrategy.name === "DefaultSpeciesPopulation"} />
        {continuousWarnings.length > 0 && (
          <div className="bg-red p-2 text-sm">
            <p>No creature can be born in this continuous run:</p>
            <ul className="list-disc pl-5">
              {continuousWarnings.map((warning) => <li key={warning}>{warning}</li>)}
            </ul>
          </div>
        )}
      </ScenarioSection>

      {/* === NEURONAL NETWORKS === */}
      <ScenarioSection id="networks" changed={changedSections} title="Neural networks">
        <div className={FIELDS_GRID}>
          <NumberInput
            label="Initial genome size"
            value={worldGenerationsData.initialGenomeSize}
            onChange={(value) => setGenerationsValue("initialGenomeSize", value)}
            integer
            min={1}
            max={worldGenerationsData.maxGenomeSize}
          />
          <NumberInput
            label="Max genome size"
            value={worldGenerationsData.maxGenomeSize}
            onChange={(value) => setGenerationsValue("maxGenomeSize", value)}
            integer
            min={worldGenerationsData.initialGenomeSize}
          />
          <NumberInput
            label="Max neurons"
            value={worldGenerationsData.maxNumberNeurons}
            onChange={(value) => setGenerationsValue("maxNumberNeurons", value)}
            integer
            min={1}
          />
        </div>
      </ScenarioSection>

      {/* === MUTATIONS === */}
      <ScenarioSection id="mutations" changed={changedSections} title="Mutations">
        <div className={FIELDS_GRID}>
          <SelectInput
            label="Mutation mode"
            value={worldGenerationsData.mutationMode}
            onChange={(value: string) => setGenerationsValue("mutationMode", value as MutationMode)}
          >
            <option value="wholeGene">Whole Genes</option>
            <option value="singleBit">Single Bits</option>
            <option value="singleHexDigit">Single Hexadecimal Digits</option>
          </SelectInput>
          <NumberInput
            label="Mutation probability (0 - 1)"
            value={worldGenerationsData.mutationProbability}
            onChange={(value) => setGenerationsValue("mutationProbability", value)}
            step={0.01}
            min={0}
            max={1}
          />
          <NumberInput
            label="Insertion/Deletion probability (0 - 1)"
            value={worldGenerationsData.geneInsertionDeletionProbability}
            onChange={(value) => setGenerationsValue("geneInsertionDeletionProbability", value)}
            step={0.001}
            min={0}
            max={1}
          />
          <NumberInput
            label="Radiation half-life (steps)"
            value={worldGenerationsData.radiationHalfLife ?? RADIATION_HALF_LIFE_DEFAULT}
            onChange={(value) => setGenerationsValue("radiationHalfLife", Math.max(1, value))}
            step={10}
            min={1}
          />
          <NumberInput
            label="Weight drift probability (0 - 1)"
            value={worldGenerationsData.weightDriftProbability ?? WEIGHT_DRIFT_PROBABILITY_DEFAULT}
            onChange={(value) => setGenerationsValue("weightDriftProbability", Math.min(1, Math.max(0, value)))}
            step={0.01}
            min={0}
            max={1}
          />
          <NumberInput
            label="Weight drift step (0 - 8)"
            value={worldGenerationsData.weightDriftStep ?? WEIGHT_DRIFT_STEP_DEFAULT}
            onChange={(value) => setGenerationsValue("weightDriftStep", Math.min(8, Math.max(0, value)))}
            step={0.05}
            min={0}
            max={8}
          />
          <NumberInput
            label="Species weight threshold (0 = any change)"
            value={worldGenerationsData.speciesWeightThreshold ?? SPECIES_WEIGHT_THRESHOLD_DEFAULT}
            onChange={(value) => setGenerationsValue("speciesWeightThreshold", Math.min(8, Math.max(0, value)))}
            step={0.1}
            min={0}
            max={8}
          />
        </div>
      </ScenarioSection>

      {/* === SENSORS === */}
      <ScenarioSection
        id="sensors" changed={changedSections}
        title="Sensors"
        description={<>At least one sensor must stay enabled. See the{" "}
          <a className="underline" href={`${SENSORS_AND_ACTIONS_DOC}#sensors`} target="_blank" rel="noopener">sensors in the documentation</a>.</>}
      >
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          {sensors.map((sensor) => (
            <div key={sensor.name} className="flex flex-col gap-1">
              <CheckboxInput
                id={sensor.name}
                label={getSensorLabel(sensor)}
                checked={enabledSensors.includes(sensor.name)}
                onChange={(checked) => handleSensorChange(sensor.name, checked)}
              />
              {enabledSensors.includes(sensor.name) && (
                <CostInput
                  value={sensorCost(sensor.name)}
                  onChange={(value) => setSensorCost(sensor.name, value)}
                />
              )}
            </div>
          ))}
        </div>
      </ScenarioSection>

      {/* === ACTIONS === */}
      <ScenarioSection
        id="actions" changed={changedSections}
        title="Actions"
        description={<>At least one action must stay enabled. See the{" "}
          <a className="underline" href={`${SENSORS_AND_ACTIONS_DOC}#actions`} target="_blank" rel="noopener">actions in the documentation</a>.</>}
      >
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          {actions.map((action) => (
            <div key={action.name} className="flex flex-col gap-1">
              <CheckboxInput
                id={action.name}
                label={getActionLabel(action)}
                checked={enabledActions.includes(action.name)}
                onChange={(checked) => handleActionChange(action.name, checked)}
              />
              {/* the trait genes (Stamina, BirthMass, DetectRadius, OscillatorPeriod) are not connections: they have no cost */}
              {enabledActions.includes(action.name) && !isTraitAction(action.name) && (
                <CostInput
                  value={actionCost(action.name)}
                  onChange={(value) => setActionCost(action.name, value)}
                />
              )}
            </div>
          ))}
        </div>
      </ScenarioSection>

      {/* === CONSTANTS === */}
      <ScenarioConstants changed={changedSections} />
    </div>
  );
}

// the cost of a sensor or an action
function CostInput({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return (
    <div className="ml-6 w-32 text-xs">
      <NumberInput
        label={<span className="text-xs">Cost</span>}
        value={value}
        onChange={onChange}
        step={0.01}
        min={0}
      />
    </div>
  );
}

