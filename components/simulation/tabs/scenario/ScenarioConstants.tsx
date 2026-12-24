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
import { BIRTH_MASS_MISSING_VALUES, DETECT_RADIUS_MISSING_VALUES, OSCILLATOR_PERIOD_MISSING_VALUES, STAMINA_MISSING_VALUES } from "@/simulation/creature/brain/CreatureBrain";
import { OFFSPRING_MAX_DISTANCE_PERCENT_MISSING, offspringMaxDistance } from "@/simulation/creature/CreaturerReproduction";
import { ObjectColors } from "@/simulation/world/objects/objectColor";
import { ANIMAL_LARGE_BIRTH_FACTOR_DEFAULT, KnownTrophicLevel } from "@/simulation/creature/genus";
import { BIRTH_VARIATION_MISSING } from "@/simulation/creature/birthVariation";
import { MASS_MIN_MULTIPLE_MASS_AT_BIRTH_MISSING } from "@/simulation/creature/CreatureMass";
import useSetLogOptions from "../simulation/useSetLogOptions";
import ScenarioSection from "./ScenarioSection";
import { ScenarioSection as ScenarioSectionId } from "./scenarioSectionChanges";
import { useT } from "@/components/i18n/useLang";
import { Words } from "@/components/i18n/lang";

type Constants = typeof CONSTANTS_DEFAULT;
// what the settings missing from older files are worth
const MISSING_VALUES = { MASS_BASAL_EXPONENT: 1, MASS_MIN_MULTIPLE_MASS_AT_BIRTH: MASS_MIN_MULTIPLE_MASS_AT_BIRTH_MISSING, ...STAMINA_MISSING_VALUES, ...BIRTH_MASS_MISSING_VALUES, ...DETECT_RADIUS_MISSING_VALUES, ...OSCILLATOR_PERIOD_MISSING_VALUES, ANIMAL_LARGE_BIRTH_FACTOR: ANIMAL_LARGE_BIRTH_FACTOR_DEFAULT,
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
const MASS_GROUPS: { title: Words; rows: [MassConstant, number, Words][] }[] = [
  {
    title: { en: "Mass and metabolism", es: "Masa y metabolismo", ca: "Massa i metabolisme" },
    rows: [
      ["PHOTOSYNTHESIS_WATER_UPTAKE_PER_STEP", 0.01, { en: "Water a plant takes from its cell in one photosynthesis step, times the action's output. Its assimilation efficiency becomes mass and the rest goes to the cloud.", es: "Agua que una planta toma de su celda en un paso de fotosíntesis, multiplicada por la salida de la acción. Su eficiencia de asimilación se convierte en masa y el resto va a la nube.", ca: "Aigua que una planta pren de la seva cel·la en un pas de fotosíntesi, multiplicada per la sortida de l'acció. La seva eficiència d'assimilació es converteix en massa i la resta va al núvol." }],
      ["MASS_AT_BIRTH_PLANT", 0.1, { en: "Birth mass of a plant.", es: "Masa al nacer de una planta.", ca: "Massa en néixer d'una planta." }],
      ["MASS_AT_BIRTH_ATTACK_PLANT", 0.1, { en: "Birth mass of an animal.", es: "Masa al nacer de un animal.", ca: "Massa en néixer d'un animal." }],
      ["MASS_MAX_MULTIPLE_MASS_AT_BIRT", 0.1, { en: "Maximum mass, as a multiple of birth mass.", es: "Masa máxima, como múltiplo de la masa al nacer.", ca: "Massa màxima, com a múltiple de la massa en néixer." }],
      ["MASS_MIN_MULTIPLE_MASS_AT_BIRTH", 0.01, { en: "Minimum mass, as a multiple of birth mass: below it a creature starves and dies out of mass (0.1: 10% of its birth mass). 0: only when it has no mass left. At most 1.", es: "Masa mínima, como múltiplo de la masa al nacer: por debajo, una criatura muere de hambre por falta de masa (0.1: el 10 % de su masa al nacer). 0: solo cuando no le queda masa. Como mucho 1.", ca: "Massa mínima, com a múltiple de la massa en néixer: per sota, una criatura mor de gana per manca de massa (0.1: el 10 % de la seva massa en néixer). 0: només quan no li queda massa. Com a màxim 1." }],
      ["BIRTH_VARIATION", 0.05, { en: "Each creature's own Maximum age and birth mass are the settings times factors drawn at birth, each between 1 - this and 1 + this, all equally likely (0.2: ±20%). 0: all equal. At most 0.9.", es: "La edad máxima y la masa al nacer propias de cada criatura son los ajustes multiplicados por factores sorteados al nacer, cada uno entre 1 - esto y 1 + esto, todos igual de probables (0.2: ±20 %). 0: todas iguales. Como mucho 0.9.", ca: "L'edat màxima i la massa en néixer pròpies de cada criatura són els ajustos multiplicats per factors sortejats en néixer, cadascun entre 1 - això i 1 + això, tots igual de probables (0.2: ±20 %). 0: totes iguals. Com a màxim 0.9." }],
      ["MASS_BASAL_CONSUMPTION_PER_MASS", 0.001, { en: "Basal consumption: a creature spends this × mass ^ MASS_BASAL_EXPONENT in every step, whether its brain runs or not (exponent 1 and 0.01: 1% of its mass per step). At most 1.", es: "Consumo basal: una criatura gasta esto × masa ^ MASS_BASAL_EXPONENT en cada paso, funcione su cerebro o no (exponente 1 y 0.01: el 1 % de su masa por paso). Como mucho 1.", ca: "Consum basal: una criatura gasta això × massa ^ MASS_BASAL_EXPONENT a cada pas, funcioni el seu cervell o no (exponent 1 i 0.01: l'1 % de la seva massa per pas). Com a màxim 1." }],
      ["MASS_BASAL_EXPONENT", 0.05, { en: "Exponent of the mass in the basal consumption. 1: proportional to mass; 0.75: Kleiber's law, heavier creatures spend less per unit of mass. From 0 to 2.", es: "Exponente de la masa en el consumo basal. 1: proporcional a la masa; 0.75: ley de Kleiber, las criaturas más pesadas gastan menos por unidad de masa. De 0 a 2.", ca: "Exponent de la massa en el consum basal. 1: proporcional a la massa; 0.75: llei de Kleiber, les criatures més pesants gasten menys per unitat de massa. De 0 a 2." }],
      ["THINK_COST_PER_CONNECTION", 0.001, { en: "Mass spent for each connection of the brain (after pruning), in every step the brain runs.", es: "Masa gastada por cada conexión del cerebro (después de la poda), en cada paso en que funciona el cerebro.", ca: "Massa gastada per cada connexió del cervell (després de la poda), a cada pas en què funciona el cervell." }],
      ["SEARCH_COST_PER_CELL", 0.0001, { en: "Mass spent for each cell the searches read (prey sensors and MoveToPrey; Threat and FleeOrChase), in every step the brain runs. A search reads up to (2 × radius + 1)² - 1 cells, and stops at the first ring with a match.", es: "Masa gastada por cada celda que leen las búsquedas (sensores de presa y MoveToPrey; Threat y FleeOrChase), en cada paso en que funciona el cerebro. Una búsqueda lee hasta (2 × radio + 1)² - 1 celdas y se detiene en el primer anillo con una coincidencia.", ca: "Massa gastada per cada cel·la que llegeixen les cerques (sensors de presa i MoveToPrey; Threat i FleeOrChase), a cada pas en què funciona el cervell. Una cerca llegeix fins a (2 × radi + 1)² - 1 cel·les i s'atura al primer anell amb una coincidència." }],
    ],
  },
  {
    title: { en: "Stamina", es: "Resistencia (Stamina)", ca: "Resistència (Stamina)" },
    rows: [
      ["STAMINA_DEFAULT", 0.05, { en: "With the Stamina action enabled, stamina of a genome without a Stamina gene, such as those of older files, until their children get one (1: thinks every step).", es: "Con la acción Stamina activada, resistencia de un genoma sin gen Stamina, como los de archivos antiguos, hasta que sus hijos tengan uno (1: piensa en cada paso).", ca: "Amb l'acció Stamina activada, resistència d'un genoma sense gen Stamina, com els de fitxers antics, fins que els seus fills en tinguin un (1: pensa a cada pas)." }],
      ["STAMINA_MIN", 0.01, { en: "With the Stamina action enabled, the lowest stamina a Stamina gene can give.", es: "Con la acción Stamina activada, la resistencia más baja que puede dar un gen Stamina.", ca: "Amb l'acció Stamina activada, la resistència més baixa que pot donar un gen Stamina." }],
      ["STAMINA_MUTATION_STEP", 0.01, { en: "With the Stamina action enabled, the largest change of stamina in one mutation of the Stamina gene.", es: "Con la acción Stamina activada, el mayor cambio de resistencia en una mutación del gen Stamina.", ca: "Amb l'acció Stamina activada, el canvi més gran de resistència en una mutació del gen Stamina." }],
    ],
  },
  {
    title: { en: "Birth mass gene", es: "Gen de masa al nacer", ca: "Gen de massa en néixer" },
    rows: [
      ["MASS_AT_BIRTH_GENE_RANGE", 0.5, { en: "With the BirthMass action enabled, the BirthMass gene multiplies the birth mass of plants or animals by a factor from 1 / this to this (weight 0: the birth mass above). 1: the gene changes nothing.", es: "Con la acción BirthMass activada, el gen BirthMass multiplica la masa al nacer de plantas o animales por un factor de 1 / esto a esto (peso 0: la masa al nacer de arriba). 1: el gen no cambia nada.", ca: "Amb l'acció BirthMass activada, el gen BirthMass multiplica la massa en néixer de plantes o animals per un factor d'1 / això a això (pes 0: la massa en néixer de dalt). 1: el gen no canvia res." }],
      ["MASS_AT_BIRTH_MUTATION_STEP", 0.01, { en: "With the BirthMass action enabled, one mutation of the BirthMass gene multiplies or divides the birth mass by up to 1 + this.", es: "Con la acción BirthMass activada, una mutación del gen BirthMass multiplica o divide la masa al nacer hasta por 1 + esto.", ca: "Amb l'acció BirthMass activada, una mutació del gen BirthMass multiplica o divideix la massa en néixer fins per 1 + això." }],
      ["ANIMAL_LARGE_BIRTH_FACTOR", 0.1, { en: "An animal whose BirthMass gene multiplies its birth mass by at least this much is large, otherwise small. Large animals eat only small animals; small ones eat plants. Without the BirthMass action every animal is small.", es: "Un animal cuyo gen BirthMass multiplica su masa al nacer al menos por esto es grande; si no, pequeño. Los animales grandes solo comen animales pequeños; los pequeños comen plantas. Sin la acción BirthMass todos los animales son pequeños.", ca: "Un animal el gen BirthMass del qual multiplica la seva massa en néixer almenys per això és gran; si no, petit. Els animals grans només mengen animals petits; els petits mengen plantes. Sense l'acció BirthMass tots els animals són petits." }],
    ],
  },
  {
    title: { en: "Detect radius gene", es: "Gen de radio de detección", ca: "Gen de radi de detecció" },
    rows: [
      ["DETECT_RADIUS_MUTATION_STEP", 0.1, { en: "With the DetectRadius action enabled, the largest change of the radius, in cells before rounding, in one mutation of the DetectRadius gene.", es: "Con la acción DetectRadius activada, el mayor cambio del radio, en celdas antes de redondear, en una mutación del gen DetectRadius.", ca: "Amb l'acció DetectRadius activada, el canvi més gran del radi, en cel·les abans d'arrodonir, en una mutació del gen DetectRadius." }],
    ],
  },
  {
    title: { en: "Oscillator period gene", es: "Gen del periodo del oscilador", ca: "Gen del període de l'oscil·lador" },
    rows: [
      ["OSCILLATOR_PERIOD_GENE_RANGE", 0.5, { en: "With the OscillatorPeriod action enabled, the OscillatorPeriod gene multiplies the period of the Oscillator sensor (about 63 steps) by a factor from 1 / this to this (weight 0: 63 steps). 1: the gene changes nothing.", es: "Con la acción OscillatorPeriod activada, el gen OscillatorPeriod multiplica el periodo del sensor Oscillator (unos 63 pasos) por un factor de 1 / esto a esto (peso 0: 63 pasos). 1: el gen no cambia nada.", ca: "Amb l'acció OscillatorPeriod activada, el gen OscillatorPeriod multiplica el període del sensor Oscillator (uns 63 passos) per un factor d'1 / això a això (pes 0: 63 passos). 1: el gen no canvia res." }],
      ["OSCILLATOR_PERIOD_MUTATION_STEP", 0.01, { en: "With the OscillatorPeriod action enabled, one mutation of the OscillatorPeriod gene multiplies or divides the period by up to 1 + this.", es: "Con la acción OscillatorPeriod activada, una mutación del gen OscillatorPeriod multiplica o divide el periodo hasta por 1 + esto.", ca: "Amb l'acció OscillatorPeriod activada, una mutació del gen OscillatorPeriod multiplica o divideix el període fins per 1 + això." }],
    ],
  },
  {
    title: { en: "Reproduction", es: "Reproducción", ca: "Reproducció" },
    rows: [
      ["REPRODUCTION_MULTIPLE_MASS_AT_BIRTH", 0.1, { en: "Multiple of birth mass a creature needs to reproduce.", es: "Múltiplo de la masa al nacer que necesita una criatura para reproducirse.", ca: "Múltiple de la massa en néixer que necessita una criatura per reproduir-se." }],
      ["REPRODUCTION_COST_PER_MASS_TRY", 0.01, { en: "Mass lost by a failed reproduction attempt, as a multiple of birth mass.", es: "Masa perdida en un intento fallido de reproducción, como múltiplo de la masa al nacer.", ca: "Massa perduda en un intent fallit de reproducció, com a múltiple de la massa en néixer." }],
      ["REPRODUCTION_COST_PER_MASS_DO", 0.01, { en: "Mass lost by reproducing, as a multiple of birth mass.", es: "Masa perdida al reproducirse, como múltiplo de la masa al nacer.", ca: "Massa perduda en reproduir-se, com a múltiple de la massa en néixer." }],
    ],
  },
  {
    title: { en: "Movement", es: "Movimiento", ca: "Moviment" },
    rows: [
      ["MOVE_MULTIPLE_MASS_AT_BIRTH", 0.1, { en: "Multiple of birth mass a creature needs, on top of the move cost, to move.", es: "Múltiplo de la masa al nacer que necesita una criatura, además del coste del movimiento, para moverse.", ca: "Múltiple de la massa en néixer que necessita una criatura, a més del cost del moviment, per moure's." }],
      ["MOVE_COST_PER_MASS", 0.01, { en: "Mass lost by every move attempt, also when the cell is blocked, as a multiple of birth mass.", es: "Masa perdida en cada intento de moverse, también cuando la celda está bloqueada, como múltiplo de la masa al nacer.", ca: "Massa perduda en cada intent de moure's, també quan la cel·la està bloquejada, com a múltiple de la massa en néixer." }],
    ],
  },
  {
    title: { en: "Attack", es: "Ataque", ca: "Atac" },
    rows: [
      ["ATTACK_COST_PER_MASS", 0.001, { en: "Mass lost by every attack, successful or not, as a multiple of birth mass; a lighter creature dies trying.", es: "Masa perdida en cada ataque, con éxito o no, como múltiplo de la masa al nacer; una criatura más ligera muere al intentarlo.", ca: "Massa perduda en cada atac, amb èxit o no, com a múltiple de la massa en néixer; una criatura més lleugera mor en intentar-ho." }],
      ["ATTACK_MIN_PREY_MASS_FACTOR", 0.1, { en: "The attacker must weigh at least this many times the prey.", es: "El atacante debe pesar al menos estas veces lo que la presa.", ca: "L'atacant ha de pesar almenys aquestes vegades el que pesa la presa." }],
      ["ACTION_ATTACK_OFFSET", 0.05, { en: "Minimum neuron output that triggers the Attack action.", es: "Salida mínima de la neurona que activa la acción Attack.", ca: "Sortida mínima de la neurona que activa l'acció Attack." }],
    ],
  },
];

const COLOR_ROWS: [keyof ObjectColors, Words][] = [
  ["obstacle", { en: "Color of the obstacles.", es: "Color de los obstáculos.", ca: "Color dels obstacles." }],
  ["reproduction", { en: "Color of the reproduction areas.", es: "Color de las áreas de reproducción.", ca: "Color de les àrees de reproducció." }],
  ["rain", { en: "Color of the rain areas.", es: "Color de las áreas de lluvia.", ca: "Color de les àrees de pluja." }],
  ["spawn", { en: "Color of the spawn areas.", es: "Color de las áreas de nacimiento.", ca: "Color de les àrees de naixement." }],
];

const LEVELS: { level: KnownTrophicLevel; label: Words }[] = [
  { level: "plant", label: { en: "Plant", es: "Planta", ca: "Planta" } },
  { level: "animal_small", label: { en: "Small", es: "Pequeño", ca: "Petit" } },
  { level: "animal_large", label: { en: "Large", es: "Grande", ca: "Gran" } },
];

// ASSIMILATION_EFFICIENCY, one row per source with one value per trophic level
const ASSIMILATION_ROWS: [keyof AssimilationEfficiency, Words][] = [
  ["photosynthesis", { en: "Share of the water taken by photosynthesis that becomes mass, by trophic level (plant, small animal, large animal). The rest goes to the cloud. 0: that level cannot photosynthesise.", es: "Parte del agua tomada por fotosíntesis que se convierte en masa, por nivel trófico (planta, animal pequeño, animal grande). El resto va a la nube. 0: ese nivel no puede hacer la fotosíntesis.", ca: "Part de l'aigua presa per fotosíntesi que es converteix en massa, per nivell tròfic (planta, animal petit, animal gran). La resta va al núvol. 0: aquest nivell no pot fer la fotosíntesi." }],
  ["prey", { en: "Share of the prey eaten that becomes mass, by trophic level. The rest goes to the cloud. Plants never eat.", es: "Parte de la presa comida que se convierte en masa, por nivel trófico. El resto va a la nube. Las plantas nunca comen.", ca: "Part de la presa menjada que es converteix en massa, per nivell tròfic. La resta va al núvol. Les plantes no mengen mai." }],
];

const LOCALES = ["es-ES", "en-US"];

// Every value of the constants file (simulation/constantsDefault.ts) and the model constants
// of worldControllerData, one per line. They edit the draft like the rest of the Scenario tab,
// except the LOG_* ones, which apply at once like in Simulation → Log.
export default function ScenarioConstants({ changed }: { changed: Set<ScenarioSectionId> }) {
  const [simulationData, setSimulationData] = useAtom(simulationDataAtom);
  const setLogOptions = useSetLogOptions();
  const t = useT();

  // older files can lack some constants: show the defaults for those
  const constants: Constants = {
    ...CONSTANTS_DEFAULT,
    ...simulationData.constants,
    colors: { ...CONSTANTS_DEFAULT.colors, ...simulationData.constants?.colors },
  };
  const { worldControllerData } = simulationData;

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
      title={t({ en: "Constants", es: "Constantes", ca: "Constants" })}
      description={t({ en: "Advanced values of the model. Like the other settings, they are applied with Update simulation or Restart, except the logger ones, which apply at once.", es: "Valores avanzados del modelo. Como los demás ajustes, se aplican con Actualizar simulación o Reiniciar, excepto los del registro, que se aplican al momento.", ca: "Valors avançats del model. Com els altres ajustos, s'apliquen amb Actualitza la simulació o Reinicia, excepte els del registre, que s'apliquen a l'instant." })}
    >
      <div className="flex flex-col gap-6">
        {MASS_GROUPS.map((group) => (
          <ConstantGroup key={group.title.en} title={t(group.title)}>
            {group.rows.map(([key, step, description]) => (
              <ConstantRow key={key} name={key} description={t(description)}>
                <NumberInput
                  value={worldControllerData[key] ?? (key in MISSING_VALUES
                    ? MISSING_VALUES[key as keyof typeof MISSING_VALUES] : 0)}
                  onChange={(value) => setWorldValue(key, value)}
                  step={step}
                  min={0}
                />
              </ConstantRow>
            ))}
            {group.title.en === "Mass and metabolism" && ASSIMILATION_ROWS.map(([source, description]) => (
              <ConstantRow key={source} name={`ASSIMILATION_EFFICIENCY ${source}`} description={t(description)}>
                <div className="grid grid-cols-3 gap-1">
                  {LEVELS.map(({ level, label }) => source === "prey" && level === "plant" ? (
                    // plants never eat: an empty cell keeps the animal values in their columns
                    <div key={level} />
                  ) : (
                    <NumberInput
                      key={level}
                      label={<span className="text-xs">{t(label)}</span>}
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
            {group.title.en === "Reproduction" && (
              <ConstantRow
                name="REPRODUCTION_OFFSPRING_MAX_DISTANCE_PERCENT"
                description={t({ en: "The child is born in a free cell as far as possible from the parent, up to this percentage of the world size, rounded and at least 1 cell (only the 8 cells around). In this world: {cells} cells.", es: "El hijo nace en una celda libre lo más lejos posible del progenitor, hasta este porcentaje del tamaño del mundo, redondeado y al menos 1 celda (solo las 8 celdas de alrededor). En este mundo: {cells} celdas.", ca: "El fill neix en una cel·la lliure tan lluny com sigui possible del progenitor, fins a aquest percentatge de la mida del món, arrodonit i almenys 1 cel·la (només les 8 cel·les del voltant). En aquest món: {cells} cel·les." }, { cells: offspringMaxDistance(worldControllerData.REPRODUCTION_OFFSPRING_MAX_DISTANCE_PERCENT, worldControllerData.size) })}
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

        <ConstantGroup title={t({ en: "Population, selection and sensors", es: "Población, selección y sensores", ca: "Població, selecció i sensors" })}>
          <ConstantRow name="GREATEST_DISTANCE_SELECTION_TOP_SURVIVORS" description={t({ en: "Share of creatures (0 - 1) that Greatest Distance selects.", es: "Parte de las criaturas (0 - 1) que selecciona Mayor distancia.", ca: "Part de les criatures (0 - 1) que selecciona Distància més gran." })}>
            <NumberInput
              value={constants.GREATEST_DISTANCE_SELECTION_TOP_SURVIVORS}
              onChange={(value) => setConstant("GREATEST_DISTANCE_SELECTION_TOP_SURVIVORS", value)}
              step={0.01}
              min={0}
              max={1}
            />
          </ConstantRow>
          <ConstantRow name="SELECTION_TOP_SURVIVORS" description={t({ en: "Share of creatures (0 - 1) that the selection methods without a share of their own select: Greatest Mass, Plant Mass Eaten, Animal Mass Eaten, Gene Trait, Prey Caught, Most Children, Energy Efficiency, Hunting Efficiency, Photosynthesis and Simplest Brain.", es: "Parte de las criaturas (0 - 1) que seleccionan los métodos de selección sin una parte propia: Mayor masa, Masa vegetal comida, Masa animal comida, Gen de rasgo, Presas cazadas, Más hijos, Eficiencia energética, Eficiencia de caza, Fotosíntesis y Cerebro más simple.", ca: "Part de les criatures (0 - 1) que seleccionen els mètodes de selecció sense una part pròpia: Massa més gran, Massa vegetal menjada, Massa animal menjada, Gen de tret, Preses caçades, Més fills, Eficiència energètica, Eficiència de caça, Fotosíntesi i Cervell més simple." })}>
            <NumberInput
              value={constants.SELECTION_TOP_SURVIVORS}
              onChange={(value) => setConstant("SELECTION_TOP_SURVIVORS", value)}
              step={0.01}
              min={0}
              max={1}
            />
          </ConstantRow>
          <ConstantRow name="GOAL_DISTANCE_SELECTION_TOP_SURVIVORS" description={t({ en: "Share of creatures (0 - 1) that Goal Distance selects.", es: "Parte de las criaturas (0 - 1) que selecciona Distancia a la meta.", ca: "Part de les criatures (0 - 1) que selecciona Distància a la meta." })}>
            <NumberInput
              value={constants.GOAL_DISTANCE_SELECTION_TOP_SURVIVORS ?? CONSTANTS_DEFAULT.GOAL_DISTANCE_SELECTION_TOP_SURVIVORS}
              onChange={(value) => setConstant("GOAL_DISTANCE_SELECTION_TOP_SURVIVORS", value)}
              step={0.01}
              min={0}
              max={1}
            />
          </ConstantRow>
          <ConstantRow name="RANDOM_SELECTION_SURVIVORS" description={t({ en: "Share of creatures (0 - 1) that Random keeps, drawn at random.", es: "Parte de las criaturas (0 - 1) que conserva Al azar, elegidas al azar.", ca: "Part de les criatures (0 - 1) que conserva A l'atzar, escollides a l'atzar." })}>
            <NumberInput
              value={constants.RANDOM_SELECTION_SURVIVORS ?? CONSTANTS_DEFAULT.RANDOM_SELECTION_SURVIVORS}
              onChange={(value) => setConstant("RANDOM_SELECTION_SURVIVORS", value)}
              step={0.01}
              min={0}
              max={1}
            />
          </ConstantRow>
          <ConstantRow name="DETECT_RADIUS" description={t({ en: "Radius, in cells, at which the prey sensors, Threat, MoveToPrey and FleeOrChase detect creatures. With the DetectRadius action, the largest radius its gene can give.", es: "Radio, en celdas, al que los sensores de presa, Threat, MoveToPrey y FleeOrChase detectan criaturas. Con la acción DetectRadius, el mayor radio que puede dar su gen.", ca: "Radi, en cel·les, al qual els sensors de presa, Threat, MoveToPrey i FleeOrChase detecten criatures. Amb l'acció DetectRadius, el radi més gran que pot donar el seu gen." })}>
            <NumberInput
              value={constants.DETECT_RADIUS}
              onChange={(value) => setConstant("DETECT_RADIUS", value)}
              integer
              min={1}
            />
          </ConstantRow>
        </ConstantGroup>

        <ConstantGroup title={t({ en: "Map colors", es: "Colores del mapa", ca: "Colors del mapa" })} description={t({ en: "Any CSS color. The map editor shows the changes at once.", es: "Cualquier color CSS. El editor de mapas muestra los cambios al momento.", ca: "Qualsevol color CSS. L'editor de mapes mostra els canvis a l'instant." })}>
          {COLOR_ROWS.map(([key, description]) => (
            <ConstantRow key={key} name={`colors.${key}`} description={t(description)}>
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

        <ConstantGroup title={t({ en: "Files and simulation code", es: "Archivos y código de simulación", ca: "Fitxers i codi de simulació" })}>
          <ConstantRow name="SIM_CODE_LENGTH" description={t({ en: "Length of the random simulation code made at each Restart.", es: "Longitud del código aleatorio de simulación que se crea en cada Reinicio.", ca: "Longitud del codi aleatori de simulació que es crea a cada Reinici." })}>
            <NumberInput
              value={constants.SIM_CODE_LENGTH}
              onChange={(value) => setConstant("SIM_CODE_LENGTH", value)}
              integer
              min={1}
              max={20}
            />
          </ConstantRow>
        </ConstantGroup>

        <ConstantGroup title={t({ en: "Log", es: "Registro", ca: "Registre" })} description={t({ en: "These apply at once to the running simulation, as in Simulation → Log. A recording keeps the values it started with.", es: "Se aplican al momento a la simulación en marcha, como en Simulación → Registro. Una grabación conserva los valores con que empezó.", ca: "S'apliquen a l'instant a la simulació en marxa, com a Simulació → Registre. Un enregistrament conserva els valors amb què va començar." })}>
          <ConstantRow name="LOG_SPECIES" description={t({ en: "Write the file of species.", es: "Escribir el archivo de especies.", ca: "Escriu el fitxer d'espècies." })}>
            <CheckboxInput
              id="const-log-species"
              checked={Boolean(constants.LOG_SPECIES)}
              onChange={(checked) => setLogOptions({ LOG_SPECIES: checked })}
            />
          </ConstantRow>
          <ConstantRow name="LOG_CREATURES" description={t({ en: "Write the file of creatures.", es: "Escribir el archivo de criaturas.", ca: "Escriu el fitxer de criatures." })}>
            <CheckboxInput
              id="const-log-creatures"
              checked={Boolean(constants.LOG_CREATURES)}
              onChange={(checked) => setLogOptions({ LOG_CREATURES: checked })}
            />
          </ConstantRow>
          <ConstantRow name="LOG_INCLUDE_DEAD" description={t({ en: "Creatures: also the ones that died, once.", es: "Criaturas: también las que han muerto, una vez.", ca: "Criatures: també les que han mort, una vegada." })}>
            <CheckboxInput
              id="const-log-include-dead"
              checked={Boolean(constants.LOG_INCLUDE_DEAD)}
              onChange={(checked) => setLogOptions({ LOG_INCLUDE_DEAD: checked })}
            />
          </ConstantRow>
          <ConstantRow name="LOG_EVERY_N_STEPS" description={t({ en: "A recording also writes rows every this many steps; 0 only at the end of each generation.", es: "Una grabación también escribe filas cada tantos pasos; 0 solo al final de cada generación.", ca: "Un enregistrament també escriu files cada tants passos; 0 només al final de cada generació." })}>
            <NumberInput
              value={constants.LOG_EVERY_N_STEPS}
              onChange={(value) => setLogOptions({ LOG_EVERY_N_STEPS: value })}
              integer
              min={0}
            />
          </ConstantRow>
          <ConstantRow name="LOG_CREATURE_GENOME" description={t({ en: "Creatures: add the genome of each one.", es: "Criaturas: añadir el genoma de cada una.", ca: "Criatures: afegeix el genoma de cadascuna." })}>
            <CheckboxInput
              id="const-log-creature-genome"
              checked={Boolean(constants.LOG_CREATURE_GENOME)}
              onChange={(checked) => setLogOptions({ LOG_CREATURE_GENOME: checked })}
            />
          </ConstantRow>
          <ConstantRow name="LOG_SPECIES_CREATURE_LIST" description={t({ en: "Species: add the keys of their living creatures.", es: "Especies: añadir las claves de sus criaturas vivas.", ca: "Espècies: afegeix les claus de les seves criatures vives." })}>
            <CheckboxInput
              id="const-log-species-creature-list"
              checked={Boolean(constants.LOG_SPECIES_CREATURE_LIST)}
              onChange={(checked) => setLogOptions({ LOG_SPECIES_CREATURE_LIST: checked })}
            />
          </ConstantRow>
          <ConstantRow name="LOG_LOCALE_STRING" description={t({ en: "Locale of the numbers in the log (sets the decimal separator).", es: "Configuración regional de los números del registro (fija el separador decimal).", ca: "Configuració regional dels nombres del registre (fixa el separador decimal)." })}>
            <SelectInput
              value={constants.LOG_LOCALE_STRING}
              onChange={(value: string) => setLogOptions({ LOG_LOCALE_STRING: value })}
            >
              {[...new Set([...LOCALES, constants.LOG_LOCALE_STRING])].map((locale) => (
                <option key={locale} value={locale}>{locale}</option>
              ))}
            </SelectInput>
          </ConstantRow>
          <ConstantRow name="LOG_MAX_ROWS" description={t({ en: "A recording stops when it has this many rows.", es: "Una grabación se detiene cuando tiene estas filas.", ca: "Un enregistrament s'atura quan té aquestes files." })}>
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
