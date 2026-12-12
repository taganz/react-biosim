"use client";

import { ReactNode, useState } from "react";
import { useAtom } from "jotai";
import classNames from "classnames";
import { simulationDataAtom } from "../../store";
import NumberInput from "@/components/global/inputs/NumberInput";
import SelectInput from "@/components/global/inputs/SelectInput";
import CheckboxInput from "@/components/global/inputs/CheckboxInput";
import WorldControllerData, { AssimilationEfficiency } from "@/simulation/world/WorldControllerData";
import { CONSTANTS_DEFAULT } from "@/simulation/constantsDefault";
import { BIRTH_MASS_MISSING_VALUES, DETECT_RADIUS_MISSING_VALUES, STAMINA_MISSING_VALUES } from "@/simulation/creature/brain/CreatureBrain";
import { OFFSPRING_MAX_DISTANCE_PERCENT_MISSING, offspringMaxDistance } from "@/simulation/creature/CreaturerReproduction";
import { ObjectColors } from "@/simulation/world/objects/objectColor";
import { ANIMAL_LARGE_BIRTH_FACTOR_DEFAULT, KnownTrophicLevel } from "@/simulation/creature/genus";
import { BIRTH_VARIATION_MISSING } from "@/simulation/creature/birthVariation";
import { MASS_MIN_MULTIPLE_MASS_AT_BIRTH_MISSING } from "@/simulation/creature/CreatureMass";
import { GenusProbability } from "@/simulation/generations/population/selectGenusBasedOnProbability";
import useSetLogOptions from "../simulation/useSetLogOptions";
import ScenarioSection from "./ScenarioSection";
import { ScenarioSection as ScenarioSectionId } from "./scenarioSectionChanges";

type Constants = typeof CONSTANTS_DEFAULT;
// what the settings missing from older files are worth
const MISSING_VALUES = { MASS_BASAL_EXPONENT: 1, MASS_MIN_MULTIPLE_MASS_AT_BIRTH: MASS_MIN_MULTIPLE_MASS_AT_BIRTH_MISSING, ...STAMINA_MISSING_VALUES, ...BIRTH_MASS_MISSING_VALUES, ...DETECT_RADIUS_MISSING_VALUES, ANIMAL_LARGE_BIRTH_FACTOR: ANIMAL_LARGE_BIRTH_FACTOR_DEFAULT,
  BIRTH_VARIATION: BIRTH_VARIATION_MISSING };
type MassConstant = {
  [K in keyof WorldControllerData]-?: K extends Uppercase<K> ? (NonNullable<WorldControllerData[K]> extends number ? K : never) : never;
}[keyof WorldControllerData];


function ConstantRow({ name, description, children }: { name: string; description: ReactNode; children: ReactNode }) {
  return (
    // name | editor | what it does, with fixed widths so the columns line up; the panel can be
    // narrow on a wide screen, so the row wraps on its own width rather than a breakpoint
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-grey-mid py-1 last:border-b-0">
      <code className="w-64 max-w-full break-all text-xs">{name}</code>
      <div className="w-36 max-w-full">{children}</div>
      <p className="min-w-40 flex-1 text-xs">{description}</p>
    </div>
  );
}

function ConstantGroup({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <h4 className="font-bold">{title}</h4>
      {description && <p className="text-xs">{description}</p>}
      <div className="flex flex-col">{children}</div>
    </div>
  );
}

// Like TextInput, but only values that parse are passed to onChange
function ParsedTextInput<T>({ value, format, parse, onChange, swatch }: {
  value: T;
  format: (value: T) => string;
  parse: (text: string) => T | undefined;
  onChange: (value: T) => void;
  swatch?: boolean;
}) {
  const [text, setText] = useState(format(value));
  const [isEditing, setIsEditing] = useState(false);
  const shown = isEditing ? text : format(value);
  const isInvalid = isEditing && parse(text) === undefined;

  return (
    <div className="flex items-center gap-1">
      {swatch && (
        <span
          className="inline-block h-5 w-5 shrink-0 border border-grey-mid"
          // the colors are drawn over the white world canvas
          style={{ background: `linear-gradient(${format(value)}, ${format(value)}), white` }}
        />
      )}
      <input
        type="text"
        value={shown}
        onFocus={() => {
          setText(format(value));
          setIsEditing(true);
        }}
        onChange={(e) => {
          setText(e.target.value);
          const parsed = parse(e.target.value);
          if (parsed !== undefined) onChange(parsed);
        }}
        onBlur={() => setIsEditing(false)}
        aria-invalid={isInvalid}
        className={classNames("w-0 min-w-0 grow bg-grey-mid p-1 text-sm", isInvalid && "outline outline-2 outline-red")}
      />
    </div>
  );
}

const parseColor = (text: string) => {
  const color = text.trim();
  return color !== "" && typeof CSS !== "undefined" && CSS.supports("color", color) ? color : undefined;
};

// [key, step, what it does]; all of them are numbers of at least 0
const MASS_GROUPS: { title: string; rows: [MassConstant, number, string][] }[] = [
  {
    title: "Mass and metabolism",
    rows: [
      ["PHOTOSYNTHESIS_WATER_UPTAKE_PER_STEP", 0.01, "Water a plant takes from its cell in one photosynthesis step, times the action's output. Its assimilation efficiency becomes mass and the rest goes to the cloud."],
      ["MASS_AT_BIRTH_PLANT", 0.1, "Birth mass of a plant."],
      ["MASS_AT_BIRTH_ATTACK_PLANT", 0.1, "Birth mass of an animal."],
      ["MASS_MAX_MULTIPLE_MASS_AT_BIRT", 0.1, "Maximum mass, as a multiple of birth mass."],
      ["MASS_MIN_MULTIPLE_MASS_AT_BIRTH", 0.01, "Minimum mass, as a multiple of birth mass: below it a creature starves and dies out of mass (0.1: 10% of its birth mass). 0: only when it has no mass left. At most 1."],
      ["BIRTH_VARIATION", 0.05, "Each creature's own Maximum age and birth mass are the settings times factors drawn at birth, each between 1 - this and 1 + this, all equally likely (0.2: ±20%). 0: all equal. At most 0.9."],
      ["MASS_BASAL_CONSUMPTION_PER_MASS", 0.001, "Basal consumption: a creature spends this × mass ^ MASS_BASAL_EXPONENT in every step, whether its brain runs or not (exponent 1 and 0.01: 1% of its mass per step). At most 1."],
      ["MASS_BASAL_EXPONENT", 0.05, "Exponent of the mass in the basal consumption. 1: proportional to mass; 0.75: Kleiber's law, heavier creatures spend less per unit of mass. From 0 to 2."],
      ["THINK_COST_PER_CONNECTION", 0.001, "Mass spent for each connection of the brain (after pruning), in every step the brain runs."],
      ["SEARCH_COST_PER_CELL", 0.0001, "Mass spent for each cell the searches read (prey sensors and MoveToPrey; Threat and FleeOrChase), in every step the brain runs. A search reads up to (2 × radius + 1)² - 1 cells, and stops at the first ring with a match."],
    ],
  },
  {
    title: "Stamina",
    rows: [
      ["STAMINA_DEFAULT", 0.05, "With the Stamina action enabled, stamina of a genome without a Stamina gene, such as those of older files, until their children get one (1: thinks every step)."],
      ["STAMINA_MIN", 0.01, "With the Stamina action enabled, the lowest stamina a Stamina gene can give."],
      ["STAMINA_MUTATION_STEP", 0.01, "With the Stamina action enabled, the largest change of stamina in one mutation of the Stamina gene."],
    ],
  },
  {
    title: "Birth mass gene",
    rows: [
      ["MASS_AT_BIRTH_GENE_RANGE", 0.5, "With the BirthMass action enabled, the BirthMass gene multiplies the birth mass of plants or animals by a factor from 1 / this to this (weight 0: the birth mass above). 1: the gene changes nothing."],
      ["MASS_AT_BIRTH_MUTATION_STEP", 0.01, "With the BirthMass action enabled, one mutation of the BirthMass gene multiplies or divides the birth mass by up to 1 + this."],
      ["ANIMAL_LARGE_BIRTH_FACTOR", 0.1, "An animal whose BirthMass gene multiplies its birth mass by at least this much is large, otherwise small. Large animals eat only small animals; small ones eat plants. Without the BirthMass action every animal is small."],
    ],
  },
  {
    title: "Detect radius gene",
    rows: [
      ["DETECT_RADIUS_MUTATION_STEP", 0.1, "With the DetectRadius action enabled, the largest change of the radius, in cells before rounding, in one mutation of the DetectRadius gene."],
    ],
  },
  {
    title: "Reproduction",
    rows: [
      ["REPRODUCTION_MULTIPLE_MASS_AT_BIRTH", 0.1, "Multiple of birth mass a creature needs to reproduce."],
      ["REPRODUCTION_COST_PER_MASS_TRY", 0.01, "Mass lost by a failed reproduction attempt, as a multiple of birth mass."],
      ["REPRODUCTION_COST_PER_MASS_DO", 0.01, "Mass lost by reproducing, as a multiple of birth mass."],
    ],
  },
  {
    title: "Movement",
    rows: [
      ["MOVE_MULTIPLE_MASS_AT_BIRTH", 0.1, "Multiple of birth mass a creature needs, on top of the move cost, to move."],
      ["MOVE_COST_PER_MASS", 0.01, "Mass lost by every move attempt, also when the cell is blocked, as a multiple of birth mass."],
    ],
  },
  {
    title: "Attack",
    rows: [
      ["ATTACK_COST_PER_MASS", 0.001, "Mass lost by every attack, successful or not, as a multiple of birth mass; a lighter creature dies trying."],
      ["ATTACK_MIN_PREY_MASS_FACTOR", 0.1, "The attacker must weigh at least this many times the prey."],
      ["ACTION_ATTACK_OFFSET", 0.05, "Minimum neuron output that triggers the Attack action."],
    ],
  },
];

const COLOR_ROWS: [keyof ObjectColors, string][] = [
  ["obstacle", "Color of the obstacles."],
  ["reproduction", "Color of the reproduction areas."],
  ["rain", "Color of the rain areas."],
  ["spawn", "Color of the spawn areas."],
];

const LEVELS: { level: KnownTrophicLevel; label: string }[] = [
  { level: "plant", label: "Plant" },
  { level: "animal_small", label: "Small" },
  { level: "animal_large", label: "Large" },
];

// ASSIMILATION_EFFICIENCY, one row per source with one value per trophic level
const ASSIMILATION_ROWS: [keyof AssimilationEfficiency, string][] = [
  ["photosynthesis", "Share of the water taken by photosynthesis that becomes mass, by trophic level (plant, small animal, large animal). The rest goes to the cloud. 0: that level cannot photosynthesise."],
  ["prey", "Share of the prey eaten that becomes mass, by trophic level. The rest goes to the cloud. Plants never eat."],
];

const LOCALES = ["es-ES", "en-US"];

// Every value of the constants file (simulation/constantsDefault.ts) and the model constants
// of worldControllerData, one per line. They edit the draft like the rest of the Scenario tab,
// except the LOG_* ones, which apply at once like in Simulation → Log.
export default function ScenarioConstants({ changed, onGenusProbabilityChange }: {
  changed: Set<ScenarioSectionId>;
  onGenusProbabilityChange: (level: KnownTrophicLevel, probability: number) => void;
}) {
  const [simulationData, setSimulationData] = useAtom(simulationDataAtom);
  const setLogOptions = useSetLogOptions();

  // older files can lack some constants: show the defaults for those
  const constants: Constants = {
    ...CONSTANTS_DEFAULT,
    ...simulationData.constants,
    colors: { ...CONSTANTS_DEFAULT.colors, ...simulationData.constants?.colors },
  };
  const { worldControllerData } = simulationData;
  const genusList: GenusProbability[] = constants.POPULATION_DEFAULT_GENUS ?? [];

  const setConstant = <K extends keyof Constants>(key: K, value: Constants[K]) =>
    setSimulationData((prev) => ({ ...prev, constants: { ...prev.constants, [key]: value } }));

  const setColor = (key: keyof ObjectColors, value: string) =>
    setSimulationData((prev) => ({
      ...prev,
      constants: {
        ...prev.constants,
        colors: { ...CONSTANTS_DEFAULT.colors, ...prev.constants?.colors, [key]: value },
      },
    }));

  const setAssimilation = (level: KnownTrophicLevel, source: keyof AssimilationEfficiency, value: number) =>
    setSimulationData((prev) => {
      const table = prev.worldControllerData.ASSIMILATION_EFFICIENCY ?? {};
      return {
        ...prev,
        worldControllerData: {
          ...prev.worldControllerData,
          ASSIMILATION_EFFICIENCY: { ...table, [level]: { ...table[level], [source]: value } },
        },
      };
    });

  const setWorldValue = (key: MassConstant, value: number) =>
    setSimulationData((prev) => ({
      ...prev,
      worldControllerData: { ...prev.worldControllerData, [key]: value },
    }));

  return (
    <ScenarioSection
      id="constants"
      changed={changed}
      title="Constants"
      description="Advanced values of the model. Like the other settings, they are applied with Update simulation or Restart, except the logger ones, which apply at once."
    >
      <div className="flex flex-col gap-6">
        {MASS_GROUPS.map((group) => (
          <ConstantGroup key={group.title} title={group.title}>
            {group.rows.map(([key, step, description]) => (
              <ConstantRow key={key} name={key} description={description}>
                <NumberInput
                  value={worldControllerData[key] ?? (key in MISSING_VALUES
                    ? MISSING_VALUES[key as keyof typeof MISSING_VALUES] : 0)}
                  onChange={(value) => setWorldValue(key, value)}
                  step={step}
                  min={0}
                />
              </ConstantRow>
            ))}
            {group.title === "Mass and metabolism" && ASSIMILATION_ROWS.map(([source, description]) => (
              <ConstantRow key={source} name={`ASSIMILATION_EFFICIENCY ${source}`} description={description}>
                <div className="grid grid-cols-3 gap-1">
                  {LEVELS.map(({ level, label }) => source === "prey" && level === "plant" ? (
                    // plants never eat: an empty cell keeps the animal values in their columns
                    <div key={level} />
                  ) : (
                    <NumberInput
                      key={level}
                      label={<span className="text-xs">{label}</span>}
                      value={worldControllerData.ASSIMILATION_EFFICIENCY?.[level]?.[source] ?? 1}
                      onChange={(value) => setAssimilation(level, source, value)}
                      step={0.05}
                      min={0}
                      max={1}
                    />
                  ))}
                </div>
              </ConstantRow>
            ))}
            {group.title === "Reproduction" && (
              <ConstantRow
                name="REPRODUCTION_OFFSPRING_MAX_DISTANCE_PERCENT"
                description={`The child is born in a free cell as far as possible from the parent, up to this percentage of the world size, rounded and at least 1 cell (only the 8 cells around). In this world: ${offspringMaxDistance(worldControllerData.REPRODUCTION_OFFSPRING_MAX_DISTANCE_PERCENT, worldControllerData.size)} cells.`}
              >
                <NumberInput
                  value={worldControllerData.REPRODUCTION_OFFSPRING_MAX_DISTANCE_PERCENT ?? OFFSPRING_MAX_DISTANCE_PERCENT_MISSING}
                  onChange={(value) => setWorldValue("REPRODUCTION_OFFSPRING_MAX_DISTANCE_PERCENT", value)}
                  step={0.5}
                  min={0}
                  max={100}
                />
              </ConstantRow>
            )}
          </ConstantGroup>
        ))}

        <ConstantGroup title="Population, selection and sensors">
          <ConstantRow name="POPULATION_DEFAULT_GENUS" description="Probabilities of each trophic level in generation 1 of Random Fixed Genera (plant, small animal, large animal).">
            <div className="grid grid-cols-3 gap-1">
              {LEVELS.map(({ level, label }) => (
                <NumberInput
                  key={level}
                  label={<span className="text-xs">{label}</span>}
                  value={genusList.find((item) => item.genus === level)?.probability ?? 0}
                  onChange={(value) => onGenusProbabilityChange(level, value)}
                  step={0.05}
                  min={0}
                  max={1}
                />
              ))}
            </div>
          </ConstantRow>
          <ConstantRow name="GREATEST_DISTANCE_SELECTION_TOP_SURVIVORS" description="Share of creatures (0 - 1) that Greatest Distance selects.">
            <NumberInput
              value={constants.GREATEST_DISTANCE_SELECTION_TOP_SURVIVORS}
              onChange={(value) => setConstant("GREATEST_DISTANCE_SELECTION_TOP_SURVIVORS", value)}
              step={0.01}
              min={0}
              max={1}
            />
          </ConstantRow>
          <ConstantRow name="SELECTION_TOP_SURVIVORS" description="Share of creatures (0 - 1) that the selection methods without a share of their own select: Greatest Mass and Plant Mass Eaten.">
            <NumberInput
              value={constants.SELECTION_TOP_SURVIVORS}
              onChange={(value) => setConstant("SELECTION_TOP_SURVIVORS", value)}
              step={0.01}
              min={0}
              max={1}
            />
          </ConstantRow>
          <ConstantRow name="GOAL_DISTANCE_SELECTION_TOP_SURVIVORS" description="Share of creatures (0 - 1) that Goal Distance selects.">
            <NumberInput
              value={constants.GOAL_DISTANCE_SELECTION_TOP_SURVIVORS ?? CONSTANTS_DEFAULT.GOAL_DISTANCE_SELECTION_TOP_SURVIVORS}
              onChange={(value) => setConstant("GOAL_DISTANCE_SELECTION_TOP_SURVIVORS", value)}
              step={0.01}
              min={0}
              max={1}
            />
          </ConstantRow>
          <ConstantRow name="DETECT_RADIUS" description="Radius, in cells, at which the prey sensors, Threat, MoveToPrey and FleeOrChase detect creatures. With the DetectRadius action, the largest radius its gene can give.">
            <NumberInput
              value={constants.DETECT_RADIUS}
              onChange={(value) => setConstant("DETECT_RADIUS", value)}
              integer
              min={1}
            />
          </ConstantRow>
        </ConstantGroup>

        <ConstantGroup title="Map colors" description="Any CSS color. The map editor shows the changes at once.">
          {COLOR_ROWS.map(([key, description]) => (
            <ConstantRow key={key} name={`colors.${key}`} description={description}>
              <ParsedTextInput
                value={constants.colors[key]}
                format={(value) => value}
                parse={parseColor}
                onChange={(value) => setColor(key, value)}
                swatch
              />
            </ConstantRow>
          ))}
        </ConstantGroup>

        <ConstantGroup title="Files and simulation code">
          <ConstantRow name="PRETTIFY_OUTPUT_TO_COPY" description="Indent the JSON of the simulation copied from the Save tab.">
            <CheckboxInput
              id="const-prettify-copy"
              checked={Boolean(constants.PRETTIFY_OUTPUT_TO_COPY)}
              onChange={(checked) => setConstant("PRETTIFY_OUTPUT_TO_COPY", checked)}
            />
          </ConstantRow>
          <ConstantRow name="PRETTIFY_OUTPUT_TO_FILE" description="Indent the JSON of the saved .sim files.">
            <CheckboxInput
              id="const-prettify-file"
              checked={Boolean(constants.PRETTIFY_OUTPUT_TO_FILE)}
              onChange={(checked) => setConstant("PRETTIFY_OUTPUT_TO_FILE", checked)}
            />
          </ConstantRow>
          <ConstantRow name="SIM_CODE_LENGTH" description="Length of the random simulation code made at each Restart.">
            <NumberInput
              value={constants.SIM_CODE_LENGTH}
              onChange={(value) => setConstant("SIM_CODE_LENGTH", value)}
              integer
              min={1}
              max={20}
            />
          </ConstantRow>
        </ConstantGroup>

        <ConstantGroup title="Log" description="These apply at once to the running simulation, as in Simulation → Log. A recording keeps the values it started with.">
          <ConstantRow name="LOG_SPECIES" description="Write the file of species.">
            <CheckboxInput
              id="const-log-species"
              checked={Boolean(constants.LOG_SPECIES)}
              onChange={(checked) => setLogOptions({ LOG_SPECIES: checked })}
            />
          </ConstantRow>
          <ConstantRow name="LOG_CREATURES" description="Write the file of creatures.">
            <CheckboxInput
              id="const-log-creatures"
              checked={Boolean(constants.LOG_CREATURES)}
              onChange={(checked) => setLogOptions({ LOG_CREATURES: checked })}
            />
          </ConstantRow>
          <ConstantRow name="LOG_INCLUDE_DEAD" description="Creatures: also the ones that died, once.">
            <CheckboxInput
              id="const-log-include-dead"
              checked={Boolean(constants.LOG_INCLUDE_DEAD)}
              onChange={(checked) => setLogOptions({ LOG_INCLUDE_DEAD: checked })}
            />
          </ConstantRow>
          <ConstantRow name="LOG_EVERY_N_STEPS" description="A recording also writes rows every this many steps; 0 only at the end of each generation.">
            <NumberInput
              value={constants.LOG_EVERY_N_STEPS}
              onChange={(value) => setLogOptions({ LOG_EVERY_N_STEPS: value })}
              integer
              min={0}
            />
          </ConstantRow>
          <ConstantRow name="LOG_CREATURE_GENOME" description="Creatures: add the genome of each one.">
            <CheckboxInput
              id="const-log-creature-genome"
              checked={Boolean(constants.LOG_CREATURE_GENOME)}
              onChange={(checked) => setLogOptions({ LOG_CREATURE_GENOME: checked })}
            />
          </ConstantRow>
          <ConstantRow name="LOG_SPECIES_CREATURE_LIST" description="Species: add the keys of their living creatures.">
            <CheckboxInput
              id="const-log-species-creature-list"
              checked={Boolean(constants.LOG_SPECIES_CREATURE_LIST)}
              onChange={(checked) => setLogOptions({ LOG_SPECIES_CREATURE_LIST: checked })}
            />
          </ConstantRow>
          <ConstantRow name="LOG_LOCALE_STRING" description="Locale of the numbers in the log (sets the decimal separator).">
            <SelectInput
              value={constants.LOG_LOCALE_STRING}
              onChange={(value: string) => setLogOptions({ LOG_LOCALE_STRING: value })}
            >
              {[...new Set([...LOCALES, constants.LOG_LOCALE_STRING])].map((locale) => (
                <option key={locale} value={locale}>{locale}</option>
              ))}
            </SelectInput>
          </ConstantRow>
          <ConstantRow name="LOG_MAX_ROWS" description="A recording stops when it has this many rows.">
            <NumberInput
              value={constants.LOG_MAX_ROWS}
              onChange={(value) => setLogOptions({ LOG_MAX_ROWS: value })}
              integer
              min={1}
            />
          </ConstantRow>
        </ConstantGroup>
      </div>
    </ScenarioSection>
  );
}
