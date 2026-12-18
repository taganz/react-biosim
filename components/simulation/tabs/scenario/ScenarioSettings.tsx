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
import { isTraitAction } from "@/simulation/creature/brain/buildNetwork";
import { MutationMode } from "@/simulation/creature/brain/MutationMode";
import { SimulationType } from "@/simulation/generations/SimulationType";
import { RAIN_SINE_PERIOD_DEFAULT, RainType, rainSinePeriodOptions, rainTypeOptions } from "@/simulation/water/RainType";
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
import { Translate, useT } from "@/components/i18n/useLang";
import { POPULATION_TEXT, RAIN_TEXT, SELECTION_TEXT, translateOptions } from "@/components/i18n/engineText";
import { waterErrorText } from "@/components/i18n/waterText";
import { useLang } from "@/components/i18n/useLang";

// the reference of every sensor and action, on GitHub
const SENSORS_AND_ACTIONS_DOC = "https://github.com/taganz/react-biosim/blob/main/docs/reference/sensors-and-actions.md";

const getPrettyName = (name: string) => name.replace(/([A-Z])/g, " $1").trim();

const NEURON = { en: "neuron", es: "neurona", ca: "neurona" };
const NEURONS = { en: "neurons", es: "neuronas", ca: "neurones" };

const getSensorLabel = (sensor: Sensor, t: Translate) =>
  `${getPrettyName(sensor.name)} (${sensor.neuronCount} ${t(sensor.neuronCount == 1 ? NEURON : NEURONS)})`;

const getActionLabel = (action: Action, t: Translate) => `${getPrettyName(action.name)} (1 ${t(NEURON)})`;

// Edits a draft (simulationDataAtom), the settings of the Scenario tab. The running simulation keeps its own
// simulationData until the draft is applied with "Update simulation" or "Restart".
export default function ScenarioSettings() {
  const t = useT();
  const lang = useLang();
  const selectionOptions = translateOptions(selectionMethodOptions, Object.fromEntries(
    Object.entries(SELECTION_TEXT).map(([key, text]) => [key, text.label])), lang);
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
      t({ en: "Metabolism is off, so mass never changes and the Reproduction action never succeeds.", es: "El metabolismo está desactivado, así que la masa nunca cambia y la acción Reproduction nunca tiene éxito.", ca: "El metabolisme està desactivat, així que la massa no canvia mai i l'acció Reproduction mai no té èxit." }),
    !enabledActions.includes("Reproduction") && t({ en: "The Reproduction action is not enabled.", es: "La acción Reproduction no está activada.", ca: "L'acció Reproduction no està activada." }),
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
      setReplacedSelection(selectionOptions.find((option) => option.value === current)?.label ?? current);
    }
  };
  const showReplacedSelection = replacedSelection !== null && worldGenerationsData.metabolismEnabled
    && worldGenerationsData.selectionMethod.name === METABOLISM_FALLBACK_SELECTION;
  const fallbackLabel = selectionOptions.find((option) => option.value === METABOLISM_FALLBACK_SELECTION)?.label;
  const selectionDescription = SELECTION_TEXT[worldGenerationsData.selectionMethod.name]?.description;
  // a loaded file can still have a combination the selector does not allow
  const selectionNotAllowed = !isSelectionAllowed(
    worldGenerationsData.selectionMethod.name, worldGenerationsData.metabolismEnabled);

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
            ? t({ en: "You have changes that are not applied yet.", es: "Tienes cambios que aún no se han aplicado.", ca: "Tens canvis que encara no s'han aplicat." })
            : t({ en: "These settings match the running simulation.", es: "Estos ajustes coinciden con la simulación en marcha.", ca: "Aquests ajustos coincideixen amb la simulació en marxa." })}
        </p>
        {hasPendingChanges && (
          <div className="flex flex-wrap gap-2">
            <UpdateParametersButton />
            <RestartButton />
            <Button variant="dark" onClick={handleDiscard}>
{t({ en: "Discard changes", es: "Descartar cambios", ca: "Descarta els canvis" })}
            </Button>
          </div>
        )}
        {hasPendingChanges && <BrainChangeNotice draft={worldGenerationsData} />}
        {waterCheck.errors.length > 0 && (
          <p className="bg-red p-2 text-sm">{t({ en: "Update simulation and Restart are disabled: the water settings are not valid (see World → Water).", es: "Actualizar simulación y Reiniciar están desactivados: los ajustes del agua no son válidos (ver Mundo → Agua).", ca: "Actualitza la simulació i Reinicia estan desactivats: els ajustos de l'aigua no són vàlids (vegeu Món → Aigua)." })}</p>
        )}
        <p className="text-xs">
{t({ en: "\"Update simulation\" applies the changes and keeps the current creatures. \"Restart\" starts again from generation 1.", es: "«Actualizar simulación» aplica los cambios y conserva las criaturas actuales. «Reiniciar» vuelve a empezar desde la generación 1.", ca: "«Actualitza la simulació» aplica els canvis i conserva les criatures actuals. «Reinicia» torna a començar des de la generació 1." })}
        </p>
      </div>

      {/* === WORLD === */}
      <ScenarioSection id="world" changed={changedSections} title={t({ en: "World", es: "Mundo", ca: "Món" })}>
        <div className={FIELDS_GRID}>
          <NumberInput
            label={t({ en: "World size", es: "Tamaño del mundo", ca: "Mida del món" })}
            value={worldControllerData.size}
            onChange={(value) => setWorldValue("size", value)}
            integer
            min={10}
            max={1000}
          />
        </div>

        <h4 className="font-bold">{t({ en: "Water", es: "Agua", ca: "Aigua" })}</h4>
        {waterCheck.errors.length > 0 && (
          <div className="bg-red p-2 text-sm">
            <p>{t({ en: "The simulation cannot start with these settings:", es: "La simulación no puede empezar con estos ajustes:", ca: "La simulació no pot començar amb aquests ajustos:" })}</p>
            <ul className="list-disc pl-5">
              {waterCheck.errorIssues.map((issue) => <li key={issue.code}>{t(waterErrorText(issue))}</li>)}
            </ul>
          </div>
        )}
        {waterCheck.warningIssues.length > 0 && (
          <div className="border border-red p-2 text-sm">
            <ul className="list-disc pl-5">
              {waterCheck.warningIssues.map((issue) => <li key={issue.code}>{t(waterErrorText(issue))}</li>)}
            </ul>
          </div>
        )}
        <div className={FIELDS_GRID}>
          <NumberInput
            label={t({ en: "Cell water capacity", es: "Capacidad de agua de la celda", ca: "Capacitat d'aigua de la cel·la" })}
            value={waterData.waterCellCapacity}
            onChange={(value) => setWaterValue("waterCellCapacity", value)}
            step={1}
            min={0}
          />
          <NumberInput
            label={t({ en: "Total water (per cell)", es: "Agua total (por celda)", ca: "Aigua total (per cel·la)" })}
            value={waterData.waterTotalPerCell}
            onChange={(value) => setWaterValue("waterTotalPerCell", value)}
            step={1}
            min={0}
          />
          <NumberInput
            label={t({ en: "Rain max per cell", es: "Lluvia máxima por celda", ca: "Pluja màxima per cel·la" })}
            value={waterData.waterRainMaxPerCell}
            onChange={(value) => setWaterValue("waterRainMaxPerCell", value)}
            step={1}
            min={0}
          />
          <NumberInput
            label={t({ en: "Initial water per cell", es: "Agua inicial por celda", ca: "Aigua inicial per cel·la" })}
            value={waterData.waterFirstRainPerCell}
            onChange={(value) => setWaterValue("waterFirstRainPerCell", value)}
            step={1}
            min={0}
          />
          <NumberInput
            label={t({ en: "Evaporation", es: "Evaporación", ca: "Evaporació" })}
            value={waterData.waterEvaporationPerCellPerGeneration}
            onChange={(value) => setWaterValue("waterEvaporationPerCellPerGeneration", value)}
            step={1}
            min={0}
          />
          <SelectInput
            label={t({ en: "Rain type", es: "Tipo de lluvia", ca: "Tipus de pluja" })}
            value={waterData.rainType}
            onChange={(value: string) => setWaterValue("rainType", value as RainType)}
          >
            {translateOptions(rainTypeOptions, RAIN_TEXT, lang).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </SelectInput>
          {waterData.rainType === "rainTypeSine" && (() => {
            const period = waterData.rainSinePeriod ?? RAIN_SINE_PERIOD_DEFAULT;
            // a period set in a file or with the headless runner can be outside the list
            const options = rainSinePeriodOptions.some((option) => option.value === period)
              ? rainSinePeriodOptions
              : [...rainSinePeriodOptions, { value: period, label: "" }].sort((a, b) => a.value - b.value);
            const periodLabel = (value: number) => value < 1 && Number.isInteger(1 / value)
              ? `1/${1 / value} ${t({ en: "of a generation", es: "de generación", ca: "de generació" })}`
              : `${value} ${t(value === 1
                ? { en: "generation", es: "generación", ca: "generació" }
                : { en: "generations", es: "generaciones", ca: "generacions" })}`;
            return (
              <SelectInput
                label={t({ en: "Rain period", es: "Periodo de la lluvia", ca: "Període de la pluja" })}
                value={period}
                onChange={(value: string) => setWaterValue("rainSinePeriod", Number(value))}
              >
                {options.map((option) => (
                  <option key={option.value} value={option.value.toString()}>
                    {periodLabel(option.value)} ({Number((option.value * worldControllerData.stepsPerGen).toFixed(1))} {t({ en: "steps", es: "pasos", ca: "passos" })})
                  </option>
                ))}
              </SelectInput>
            );
          })()}
        </div>

        <h4 className="font-bold">{t({ en: "Map", es: "Mapa", ca: "Mapa" })}</h4>
        <p className="text-xs">{t({ en: "Obstacles and areas. Like the other settings, changes are applied with Update simulation or Restart.", es: "Obstáculos y áreas. Como los demás ajustes, los cambios se aplican con Actualizar simulación o Reiniciar.", ca: "Obstacles i àrees. Com els altres ajustos, els canvis s'apliquen amb Actualitza la simulació o Reinicia." })}</p>
        <MapDesigner />
      </ScenarioSection>

      {/* === GENERATIONS === */}
      <ScenarioSection id="generations" changed={changedSections} title={t({ en: "Generations", es: "Generaciones", ca: "Generacions" })}>
        <div className={FIELDS_GRID}>
          <NumberInput
            label={t({ en: "Initial population", es: "Población inicial", ca: "Població inicial" })}
            value={worldGenerationsData.initialPopulation}
            onChange={(value) => setGenerationsValue("initialPopulation", value)}
            integer
            min={1}
            // every creature needs its own cell, and the engine refuses a full world
            max={worldControllerData.size * worldControllerData.size - 1}
          />
          <NumberInput
            label={t({ en: "Steps per generation", es: "Pasos por generación", ca: "Passos per generació" })}
            value={worldControllerData.stepsPerGen}
            onChange={(value) => setWorldValue("stepsPerGen", value)}
            integer
            min={1}
          />
        </div>
        <div className="flex flex-col gap-1">
          <CheckboxInput
            id="metabolismEnabled"
            label={t({ en: "Metabolism", es: "Metabolismo", ca: "Metabolisme" })}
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
{t({ en: "On: creatures gain mass by photosynthesis or by eating prey, and spend it every step and when they move, attack or reproduce. They die when it reaches 0. Off: mass never changes, so the Reproduction action never succeeds.", es: "Activado: las criaturas ganan masa por fotosíntesis o comiendo presas, y la gastan en cada paso y al moverse, atacar o reproducirse. Mueren cuando llega a 0. Desactivado: la masa nunca cambia, así que la acción Reproduction nunca tiene éxito.", ca: "Activat: les criatures guanyen massa per fotosíntesi o menjant preses, i la gasten a cada pas i en moure's, atacar o reproduir-se. Moren quan arriba a 0. Desactivat: la massa no canvia mai, així que l'acció Reproduction mai no té èxit." })}
          </p>
          {showReplacedSelection && (
            <p className="border border-red p-2 text-sm">
{t({ en: "{replaced} is not possible with metabolism, so the selection method was changed to {fallback}.", es: "{replaced} no es posible con metabolismo, así que el método de selección ha cambiado a {fallback}.", ca: "{replaced} no és possible amb metabolisme, així que el mètode de selecció ha canviat a {fallback}." }, { replaced: replacedSelection ?? "", fallback: fallbackLabel ?? "" })}
            </p>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <SelectInput
              label={t({ en: "Simulation type", es: "Tipo de simulación", ca: "Tipus de simulació" })}
              value={worldGenerationsData.simulationType}
              onChange={(value: string) => setGenerationsValue("simulationType", value as SimulationType)}
            >
              <option value="generational">{t({ en: "Generational", es: "Por generaciones", ca: "Per generacions" })}</option>
              <option value="continuous">{t({ en: "Continuous", es: "Continua", ca: "Contínua" })}</option>
            </SelectInput>
            <ul className="text-xs">
              <li><b>{t({ en: "Generational:", es: "Por generaciones:", ca: "Per generacions:" })}</b> {t({ en: "at the end of each generation the selection method picks the survivors, and the next generation is made of their children.", es: "al final de cada generación el método de selección escoge a los supervivientes, y la generación siguiente está formada por sus hijos.", ca: "al final de cada generació el mètode de selecció tria els supervivents, i la generació següent està formada pels seus fills." })}</li>
              <li><b>{t({ en: "Continuous:", es: "Continua:", ca: "Contínua:" })}</b> {t({ en: "creatures carry on from one generation to the next. They are born with the Reproduction action and die of hunger, attacks or old age. A generation is only a time window for the stats.", es: "las criaturas continúan de una generación a la siguiente. Nacen con la acción Reproduction y mueren de hambre, por ataques o de vejez. Una generación es solo un intervalo de tiempo para las estadísticas.", ca: "les criatures continuen d'una generació a la següent. Neixen amb l'acció Reproduction i moren de gana, per atacs o de vellesa. Una generació és només un interval de temps per a les estadístiques." })}</li>
            </ul>
          </div>
          <div className="flex flex-col gap-1">
            <NumberInput
              label={t({ en: "Maximum age (steps)", es: "Edad máxima (pasos)", ca: "Edat màxima (passos)" })}
              value={worldGenerationsData.maxAge}
              onChange={(value) => setGenerationsValue("maxAge", value)}
              integer
              min={1}
            />
            <p className="text-xs">
{t({ en: "A creature older than this, give or take up to 10% drawn at birth, dies, so creatures born together do not all die in the same step.", es: "Una criatura más vieja que esto, con hasta un 10 % más o menos sorteado al nacer, muere, para que las criaturas nacidas a la vez no mueran todas en el mismo paso.", ca: "Una criatura més vella que això, amb fins a un 10 % més o menys sortejat en néixer, mor, perquè les criatures nascudes alhora no morin totes en el mateix pas." })}
              {!isContinuous && " " + t({ en: "In generational runs it only matters if it is shorter than the generation.", es: "En las ejecuciones por generaciones solo importa si es más corta que la generación.", ca: "En les execucions per generacions només importa si és més curta que la generació." })}
            </p>
          </div>
          <div className="flex flex-col gap-1">
            <SelectInput
              label={t({ en: "Population strategy", es: "Estrategia de población", ca: "Estratègia de població" })}
              value={worldGenerationsData.populationStrategy.name}
              onChange={handlePopulationStrategyChange}
            >
              {translateOptions(populationStrategyOptions, POPULATION_TEXT, lang).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </SelectInput>
            {isContinuous && (
              <p className="text-xs">{t({ en: "Continuous runs use it only to create generation 1.", es: "Las ejecuciones continuas solo la usan para crear la generación 1.", ca: "Les execucions contínues només la fan servir per crear la generació 1." })}</p>
            )}
          </div>
          {!isContinuous && (
            <div className="flex flex-col gap-1">
              <SelectInput
                label={t({ en: "Selection method", es: "Método de selección", ca: "Mètode de selecció" })}
                value={worldGenerationsData.selectionMethod.name}
                onChange={(value: string) => {
                  setReplacedSelection(null);
                  setGenerationsValue("selectionMethod", selectSelectionMethod(value));
                }}
              >
                {selectionOptions.map((option) => (
                  <option
                    key={option.value}
                    value={option.value}
                    disabled={!isSelectionAllowed(option.value, worldGenerationsData.metabolismEnabled)}
                  >
                    {option.label}
                  </option>
                ))}
              </SelectInput>
              {selectionDescription && <p className="text-xs">{t(selectionDescription)}</p>}
              {selectionNotAllowed && (
                <p className="bg-red p-2 text-sm">
{t({ en: "This method does not work with metabolism. Choose another one, or turn metabolism off.", es: "Este método no funciona con metabolismo. Elige otro o desactiva el metabolismo.", ca: "Aquest mètode no funciona amb metabolisme. Tria'n un altre o desactiva el metabolisme." })}
                </p>
              )}
            </div>
          )}
        </div>
        <Generation1Summary defaultSpecies={worldGenerationsData.populationStrategy.name === "DefaultSpeciesPopulation"} />
        {continuousWarnings.length > 0 && (
          <div className="bg-red p-2 text-sm">
            <p>{t({ en: "No creature can be born in this continuous run:", es: "Ninguna criatura puede nacer en esta ejecución continua:", ca: "Cap criatura no pot néixer en aquesta execució contínua:" })}</p>
            <ul className="list-disc pl-5">
              {continuousWarnings.map((warning) => <li key={warning}>{warning}</li>)}
            </ul>
          </div>
        )}
      </ScenarioSection>

      {/* === NEURONAL NETWORKS === */}
      <ScenarioSection id="networks" changed={changedSections} title={t({ en: "Neural networks", es: "Redes neuronales", ca: "Xarxes neuronals" })}>
        <div className={FIELDS_GRID}>
          <NumberInput
            label={t({ en: "Initial genome size", es: "Tamaño inicial del genoma", ca: "Mida inicial del genoma" })}
            value={worldGenerationsData.initialGenomeSize}
            onChange={(value) => setGenerationsValue("initialGenomeSize", value)}
            integer
            min={1}
            max={worldGenerationsData.maxGenomeSize}
          />
          <NumberInput
            label={t({ en: "Max genome size", es: "Tamaño máximo del genoma", ca: "Mida màxima del genoma" })}
            value={worldGenerationsData.maxGenomeSize}
            onChange={(value) => setGenerationsValue("maxGenomeSize", value)}
            integer
            min={worldGenerationsData.initialGenomeSize}
          />
          <NumberInput
            label={t({ en: "Max neurons", es: "Máximo de neuronas", ca: "Màxim de neurones" })}
            value={worldGenerationsData.maxNumberNeurons}
            onChange={(value) => setGenerationsValue("maxNumberNeurons", value)}
            integer
            min={1}
          />
        </div>
      </ScenarioSection>

      {/* === MUTATIONS === */}
      <ScenarioSection id="mutations" changed={changedSections} title={t({ en: "Mutations", es: "Mutaciones", ca: "Mutacions" })}>
        <div className={FIELDS_GRID}>
          <SelectInput
            label={t({ en: "Mutation mode", es: "Modo de mutación", ca: "Mode de mutació" })}
            value={worldGenerationsData.mutationMode}
            onChange={(value: string) => setGenerationsValue("mutationMode", value as MutationMode)}
          >
            <option value="wholeGene">{t({ en: "Whole Genes", es: "Genes enteros", ca: "Gens sencers" })}</option>
            <option value="singleBit">{t({ en: "Single Bits", es: "Bits sueltos", ca: "Bits solts" })}</option>
            <option value="singleHexDigit">{t({ en: "Single Hexadecimal Digits", es: "Dígitos hexadecimales sueltos", ca: "Dígits hexadecimals solts" })}</option>
          </SelectInput>
          <NumberInput
            label={t({ en: "Mutation probability (0 - 1)", es: "Probabilidad de mutación (0 - 1)", ca: "Probabilitat de mutació (0 - 1)" })}
            value={worldGenerationsData.mutationProbability}
            onChange={(value) => setGenerationsValue("mutationProbability", value)}
            step={0.01}
            min={0}
            max={1}
          />
          <NumberInput
            label={t({ en: "Insertion/Deletion probability (0 - 1)", es: "Probabilidad de inserción/eliminación (0 - 1)", ca: "Probabilitat d'inserció/eliminació (0 - 1)" })}
            value={worldGenerationsData.geneInsertionDeletionProbability}
            onChange={(value) => setGenerationsValue("geneInsertionDeletionProbability", value)}
            step={0.001}
            min={0}
            max={1}
          />
          <NumberInput
            label={t({ en: "Radiation half-life (steps)", es: "Semivida de la radiación (pasos)", ca: "Semivida de la radiació (passos)" })}
            value={worldGenerationsData.radiationHalfLife ?? RADIATION_HALF_LIFE_DEFAULT}
            onChange={(value) => setGenerationsValue("radiationHalfLife", Math.max(1, value))}
            step={10}
            min={1}
          />
          <NumberInput
            label={t({ en: "Weight drift probability (0 - 1)", es: "Probabilidad de deriva del peso (0 - 1)", ca: "Probabilitat de deriva del pes (0 - 1)" })}
            value={worldGenerationsData.weightDriftProbability ?? WEIGHT_DRIFT_PROBABILITY_DEFAULT}
            onChange={(value) => setGenerationsValue("weightDriftProbability", Math.min(1, Math.max(0, value)))}
            step={0.01}
            min={0}
            max={1}
          />
          <NumberInput
            label={t({ en: "Weight drift step (0 - 8)", es: "Paso de deriva del peso (0 - 8)", ca: "Pas de deriva del pes (0 - 8)" })}
            value={worldGenerationsData.weightDriftStep ?? WEIGHT_DRIFT_STEP_DEFAULT}
            onChange={(value) => setGenerationsValue("weightDriftStep", Math.min(8, Math.max(0, value)))}
            step={0.05}
            min={0}
            max={8}
          />
          <NumberInput
            label={t({ en: "Species weight threshold (0 = any change)", es: "Umbral de peso de especie (0 = cualquier cambio)", ca: "Llindar de pes d'espècie (0 = qualsevol canvi)" })}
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
        title={t({ en: "Sensors", es: "Sensores", ca: "Sensors" })}
        description={<>{t({ en: "At least one sensor must stay enabled. See the", es: "Al menos un sensor debe quedar activado. Consulta los", ca: "Almenys un sensor ha de quedar activat. Consulta els" })}{" "}
          <a className="underline" href={`${SENSORS_AND_ACTIONS_DOC}#sensors`} target="_blank" rel="noopener">{t({ en: "sensors in the documentation", es: "sensores en la documentación", ca: "sensors a la documentació" })}</a>.</>}
      >
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          {sensors.map((sensor) => (
            <div key={sensor.name} className="flex flex-col gap-1">
              <CheckboxInput
                id={sensor.name}
                label={getSensorLabel(sensor, t)}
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
        title={t({ en: "Actions", es: "Acciones", ca: "Accions" })}
        description={<>{t({ en: "At least one action must stay enabled. See the", es: "Al menos una acción debe quedar activada. Consulta las", ca: "Almenys una acció ha de quedar activada. Consulta les" })}{" "}
          <a className="underline" href={`${SENSORS_AND_ACTIONS_DOC}#actions`} target="_blank" rel="noopener">{t({ en: "actions in the documentation", es: "acciones en la documentación", ca: "accions a la documentació" })}</a>.</>}
      >
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          {actions.map((action) => (
            <div key={action.name} className="flex flex-col gap-1">
              <CheckboxInput
                id={action.name}
                label={getActionLabel(action, t)}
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
  const t = useT();
  return (
    <div className="ml-6 w-32 text-xs">
      <NumberInput
        label={<span className="text-xs">{t({ en: "Cost", es: "Coste", ca: "Cost" })}</span>}
        value={value}
        onChange={onChange}
        step={0.01}
        min={0}
      />
    </div>
  );
}

