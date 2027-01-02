"use client";

import { useAtom } from "jotai";
import NumberInput from "@/components/global/inputs/NumberInput";
import SelectInput from "@/components/global/inputs/SelectInput";
import CheckboxInput from "@/components/global/inputs/CheckboxInput";
import TextInput from "@/components/global/inputs/TextInput";
import { PhenoTypeColorMode } from "@/simulation/creature/PhenoTypeColorMode";
import { PHENOTYPE_METRICS, PHENOTYPE_METRIC_DEFAULT, PhenotypeMetric, isTraitMetric } from "@/simulation/creature/phenotypeMetrics";
import { PHENOTYPE_METRIC_LABELS } from "../../phenotypeMetricLabels";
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
import PhaseSpaceChart from "./charts/PhaseSpaceChart";
import WaterChart from "./charts/WaterChart";
import RunTimes from "./RunTimes";
import LogSection from "./LogSection";
import RadiationSection from "./RadiationSection";
import { useT } from "@/components/i18n/useLang";
import useFitnessText from "../../useFitnessText";

// the generator keeps 32 bits of the seed
const MAX_SEED = 0xffffffff;

// Options of the running simulation. Unlike the Scenario tab they have no draft:
// they apply at once (the seed, at the next Restart).
export default function SimulationPanel() {
  const setRunOptions = useSetRunOptions();
  const t = useT();
  const simCode = useWorldValue((world) => world.simCode, "");
  const seed = useWorldValue((world) => world.simData.worldControllerData.seed, undefined);
  // the seed of the running simulation, which the settings may not have (random seed)
  const runSeed = useWorldValue((world) => world.seed, null);
  const phenotypeColorMode = useWorldValue<PhenoTypeColorMode>(
    (world) => world.generations.phenotypeColorMode,
    "genome"
  );
  const phenotypeMetric = useWorldValue<PhenotypeMetric>((world) => world.generations.phenotypeMetric, PHENOTYPE_METRIC_DEFAULT);
  const metabolismEnabled = useWorldValue((world) => world.generations.metabolismEnabled, true);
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
    <div className="@container flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <OptionRow
          title={t({ en: "Simulation code", es: "Código de simulación", ca: "Codi de simulació" })}
          htmlFor="simCode"
          description={t({ en: "A name for this run, used in the names of saved files.", es: "Un nombre para esta ejecución, que se usa en los nombres de los archivos guardados.", ca: "Un nom per a aquesta execució, que es fa servir en els noms dels fitxers desats." })}
          help={t({ en: "It goes into the names of saved files, images, GIFs and logs. A change applies at once, and later restarts keep it. Otherwise Restart picks a new random code, unless the seed is fixed and the scenario has not changed.", es: "Forma parte de los nombres de los archivos guardados, las imágenes, los GIF y los registros. Un cambio se aplica al momento y los reinicios posteriores lo conservan. Si no, Reiniciar elige un código aleatorio nuevo, salvo que la semilla esté fijada y el escenario no haya cambiado.", ca: "Forma part dels noms dels fitxers desats, les imatges, els GIF i els registres. Un canvi s'aplica a l'instant i els reinicis posteriors el conserven. Si no, Reinicia tria un codi aleatori nou, tret que la llavor estigui fixada i l'escenari no hagi canviat." })}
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
          title={t({ en: "Fixed seed", es: "Semilla fija", ca: "Llavor fixa" })}
          htmlFor="fixedSeed"
          description={
            <>
              {isSeedFixed
                ? t({ en: "Every Restart repeats the same simulation.", es: "Cada Reinicio repite la misma simulación.", ca: "Cada Reinici repeteix la mateixa simulació." })
                : t({ en: "Every Restart picks a new random seed.", es: "Cada Reinicio elige una semilla aleatoria nueva.", ca: "Cada Reinici tria una llavor aleatòria nova." })}
              {runSeed !== null && (
                <>
                  {" "}{t({ en: "Running seed:", es: "Semilla en uso:", ca: "Llavor en ús:" })} <b>{runSeed}</b>
                  {seed !== runSeed && (
                    <>
                      {" "}(
                      <button type="button" className="underline" onClick={() => setRunOptions({ seed: runSeed })}>
                        {t({ en: "fix it", es: "fijarla", ca: "fixa-la" })}
                      </button>
                      )
                    </>
                  )}
                  .
                </>
              )}
            </>
          }
          help={t({ en: "With a fixed seed every Restart repeats the same simulation (same settings and map); change the seed to get another one. Without it, no two runs are the same. The seed is used when the simulation starts, so a change takes effect at the next Restart.", es: "Con una semilla fija cada Reinicio repite la misma simulación (mismos ajustes y mapa); cambia la semilla para obtener otra. Sin ella, no hay dos ejecuciones iguales. La semilla se usa cuando empieza la simulación, así que un cambio tiene efecto en el siguiente Reinicio.", ca: "Amb una llavor fixa cada Reinici repeteix la mateixa simulació (mateixos ajustos i mapa); canvia la llavor per obtenir-ne una altra. Sense, no hi ha dues execucions iguals. La llavor es fa servir quan comença la simulació, així que un canvi té efecte al Reinici següent." })}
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
          title={t({ en: "Restart when", es: "Reiniciar cuando", ca: "Reinicia quan" })}
          htmlFor="restartWhen"
          description={
            <>
              {t({ en: "When the simulation starts again from generation 1. Automatic restarts:", es: "Cuándo vuelve a empezar la simulación desde la generación 1. Reinicios automáticos:", ca: "Quan torna a començar la simulació des de la generació 1. Reinicis automàtics:" })}{" "}
              <b className="tabular-nums">{autoRestarts}</b>.
            </>
          }
          help={
            <>
              {t({ en: "When this happens during a step, the simulation waits one second and starts again from generation 1, as after an extinction. It always restarts when no creature is alive. \"No animals are alive\" restarts when the last animal dies (only plants are left), and \"No large animals are alive\" when the last large animal dies (only plants and small animals are left); each one only once the run has had such animals. A change applies at once. \"Automatic restarts\" counts the restarts the simulation made by itself since you last pressed Restart or loaded a simulation.", es: "Cuando esto ocurre durante un paso, la simulación espera un segundo y vuelve a empezar desde la generación 1, como tras una extinción. Siempre se reinicia cuando no queda ninguna criatura viva. «No queda ningún animal vivo» reinicia cuando muere el último animal (solo quedan plantas), y «No queda ningún animal grande vivo» cuando muere el último animal grande (solo quedan plantas y animales pequeños); cada uno solo cuando la ejecución ha tenido animales de ese tipo. Un cambio se aplica al momento. «Reinicios automáticos» cuenta los reinicios que la simulación ha hecho por sí misma desde la última vez que pulsaste Reiniciar o cargaste una simulación.", ca: "Quan això passa durant un pas, la simulació espera un segon i torna a començar des de la generació 1, com després d'una extinció. Sempre es reinicia quan no queda cap criatura viva. «No queda cap animal viu» reinicia quan mor l'últim animal (només queden plantes), i «No queda cap animal gran viu» quan mor l'últim animal gran (només queden plantes i animals petits); cadascun només quan l'execució ha tingut animals d'aquest tipus. Un canvi s'aplica a l'instant. «Reinicis automàtics» compta els reinicis que la simulació ha fet per si mateixa des de l'última vegada que vas prémer Reinicia o vas carregar una simulació." })}
            </>
          }
        >
          <SelectInput
            id="restartWhen"
            value={restartWhen}
            onChange={(value: string) => setRunOptions({ restartWhen: value as RestartCriterion })}
          >
            <option value="extinct">{t({ en: "No creatures are alive", es: "No queda ninguna criatura viva", ca: "No queda cap criatura viva" })}</option>
            <option value="noAnimals">{t({ en: "No animals are alive", es: "No queda ningún animal vivo", ca: "No queda cap animal viu" })}</option>
            <option value="noLargeAnimals">{t({ en: "No large animals are alive", es: "No queda ningún animal grande vivo", ca: "No queda cap animal gran viu" })}</option>
          </SelectInput>
        </OptionRow>
      </div>

      <div className="flex flex-col gap-3 border-t border-grey-mid pt-3">
        <OptionRow title={t({ en: "Chart", es: "Gráfico", ca: "Gràfic" })} htmlFor="simulationChart" description={t({ en: "What the chart below shows.", es: "Lo que muestra el gráfico de abajo.", ca: "El que mostra el gràfic de sota." })}>
          <SelectInput
            id="simulationChart"
            value={chart}
            onChange={(value: string) => setChart(value as SimulationChart)}
          >
            <option value="evolution">{t({ en: "Evolution", es: "Evolución", ca: "Evolució" })}</option>
          </SelectInput>
        </OptionRow>
        {chart === "evolution" && <EvolutionChart />}
        <RunTimes />
      </div>

      <div className="flex flex-col gap-3 border-t border-grey-mid pt-3">
        <OptionRow
          title={t({ en: "Show objects", es: "Mostrar objetos", ca: "Mostra els objectes" })}
          htmlFor="showObjects"
          description={t({ en: "Draws the areas of the map (reproduction, spawn, rain, radiation) on the world. Obstacles are always drawn.", es: "Dibuja las áreas del mapa (reproducción, nacimiento, lluvia, radiación) sobre el mundo. Los obstáculos se dibujan siempre.", ca: "Dibuixa les àrees del mapa (reproducció, naixement, pluja, radiació) sobre el món. Els obstacles es dibuixen sempre." })}
          help={t({ en: "Hidden areas still act on the creatures, and saved images and GIFs leave them out too. It is not saved with the simulation.", es: "Las áreas ocultas siguen actuando sobre las criaturas, y las imágenes y los GIF guardados también las omiten. No se guarda con la simulación.", ca: "Les àrees ocultes continuen actuant sobre les criatures, i les imatges i els GIF desats també les ometen. No es desa amb la simulació." })}
        >
          <CheckboxInput
            id="showObjects"
            checked={showObjects}
            onChange={(checked) => setRunOptions({ showObjects: checked })}
          />
        </OptionRow>
        <OptionRow
          title={t({ en: "Show water", es: "Mostrar agua", ca: "Mostra l'aigua" })}
          htmlFor="showWater"
          description={t({ en: "Paints the water of every empty cell, from grey (none) to blue (full).", es: "Pinta el agua de cada celda vacía, de gris (nada) a azul (llena).", ca: "Pinta l'aigua de cada cel·la buida, de gris (gens) a blau (plena)." })}
          help={t({ en: "The water of a cell as a percentage of its capacity. It is not saved with the simulation, and GIFs recorded while it is on show the water too.", es: "El agua de una celda como porcentaje de su capacidad. No se guarda con la simulación, y los GIF grabados mientras está activado también muestran el agua.", ca: "L'aigua d'una cel·la com a percentatge de la seva capacitat. No es desa amb la simulació, i els GIF enregistrats mentre està activat també mostren l'aigua." })}
        >
          <CheckboxInput id="showWater" checked={showWater} onChange={setShowWater} />
        </OptionRow>
        <OptionRow
          title={t({ en: "Show mutations", es: "Mostrar mutaciones", ca: "Mostra les mutacions" })}
          htmlFor="showMutations"
          description={t({ en: "In continuous runs, a yellow ring grows from every creature born with a mutated genome.", es: "En las ejecuciones continuas, un anillo amarillo crece desde cada criatura nacida con un genoma mutado.", ca: "En les execucions contínues, un anell groc creix des de cada criatura nascuda amb un genoma mutat." })}
          help={t({ en: "A child is marked when its genes are not the same as its parent's, so it starts a new species. Each ring lasts under a second of real time, whatever the speed, and at most 30 are drawn at once. Only continuous runs are marked. It is not saved with the simulation, and saved images and GIFs leave the rings out.", es: "Un hijo se marca cuando sus genes no son los mismos que los de su progenitor, así que inicia una especie nueva. Cada anillo dura menos de un segundo de tiempo real, sea cual sea la velocidad, y se dibujan 30 como mucho a la vez. Solo se marcan las ejecuciones continuas. No se guarda con la simulación, y las imágenes y los GIF guardados omiten los anillos.", ca: "Un fill es marca quan els seus gens no són els mateixos que els del seu progenitor, així que inicia una espècie nova. Cada anell dura menys d'un segon de temps real, sigui quina sigui la velocitat, i se'n dibuixen 30 com a màxim alhora. Només es marquen les execucions contínues. No es desa amb la simulació, i les imatges i els GIF desats ometen els anells." })}
        >
          <CheckboxInput id="showMutations" checked={showMutations} onChange={setShowMutations} />
        </OptionRow>
        <OptionRow
          title={t({ en: "Show bitten plants", es: "Mostrar plantas mordidas", ca: "Mostra les plantes mossegades" })}
          htmlFor="showBittenPlants"
          description={t({ en: "An outline, grey by default, fading out over 20 steps, around every plant an animal has just bitten and every cell where it ate a whole plant.", es: "Un contorno, gris por defecto, que se desvanece en 20 pasos, alrededor de cada planta que un animal acaba de morder y de cada celda donde se ha comido una planta entera.", ca: "Un contorn, gris per defecte, que s'esvaeix en 20 passos, al voltant de cada planta que un animal acaba de mossegar i de cada cel·la on s'ha menjat una planta sencera." })}
          help={t({ en: "The outline goes around the cell, so it can be seen with the animal that is eating standing on the plant. A plant eaten whole leaves the world, so its cell is marked instead. At a high speed the outlines fade sooner. The square next to the checkbox chooses its colour. A saved file keeps both, and saved images and GIFs leave the outlines out.", es: "El contorno rodea la celda, así que se ve aunque el animal que come esté sobre la planta. Una planta comida entera sale del mundo, así que se marca su celda. A gran velocidad los contornos se desvanecen antes. El cuadrado junto a la casilla elige su color. Un archivo guardado conserva ambos, y las imágenes y los GIF guardados omiten los contornos.", ca: "El contorn envolta la cel·la, així que es veu encara que l'animal que menja sigui sobre la planta. Una planta menjada sencera surt del món, així que es marca la seva cel·la. A gran velocitat els contorns s'esvaeixen abans. El quadrat al costat de la casella en tria el color. Un fitxer desat conserva tots dos, i les imatges i els GIF desats ometen els contorns." })}
        >
          <div className="flex items-center gap-2">
            <CheckboxInput id="showBittenPlants" checked={showBittenPlants} onChange={setShowBittenPlants} />
            <input
              type="color"
              aria-label={t({ en: "Colour of the bitten plants outline", es: "Color del contorno de las plantas mordidas", ca: "Color del contorn de les plantes mossegades" })}
              title={t({ en: "Colour of the outline", es: "Color del contorno", ca: "Color del contorn" })}
              value={bittenPlantsColor}
              onChange={(e) => setBittenPlantsColor(e.target.value)}
              className="h-6 w-8 cursor-pointer bg-transparent"
            />
          </div>
        </OptionRow>
        <OptionRow
          title={t({ en: "Phenotype mode", es: "Modo de fenotipo", ca: "Mode de fenotip" })}
          htmlFor="phenotypeMode"
          description={t({ en: "How the creatures are coloured.", es: "Cómo se colorean las criaturas.", ca: "Com s'acoloreixen les criatures." })}
          help={
            <ul>
              <li><b>{t({ en: "Genome:", es: "Genoma:", ca: "Genoma:" })}</b> {t({ en: "the colour comes from the genome, so each species has its own colour.", es: "el color sale del genoma, así que cada especie tiene su propio color.", ca: "el color surt del genoma, així que cada espècie té el seu propi color." })}</li>
              <li><b>{t({ en: "Trophic level:", es: "Nivel trófico:", ca: "Nivell tròfic:" })}</b> {t({ en: "green for plants, blue for small animals and red for large animals. The shade comes from the genome.", es: "verde para las plantas, azul para los animales pequeños y rojo para los grandes. El tono sale del genoma.", ca: "verd per a les plantes, blau per als animals petits i vermell per als grans. El to surt del genoma." })}</li>
              <li><b>{t({ en: "Green plants:", es: "Plantas verdes:", ca: "Plantes verdes:" })}</b> {t({ en: "plants are shades of green, and every other species has its own colour that is not green.", es: "las plantas son tonos de verde, y cada una de las demás especies tiene su propio color, que no es verde.", ca: "les plantes són tons de verd, i cadascuna de les altres espècies té el seu propi color, que no és verd." })}</li>
              <li><b>{t({ en: "Mobility:", es: "Movilidad:", ca: "Mobilitat:" })}</b> {t({ en: "green for plants, orange for animals that cannot move and blue for animals that can. Each species has its own shade.", es: "verde para las plantas, naranja para los animales que no pueden moverse y azul para los que sí. Cada especie tiene su propio tono.", ca: "verd per a les plantes, taronja per als animals que no es poden moure i blau per als que sí. Cada espècie té el seu propi to." })}</li>
              <li><b>{t({ en: "Genus:", es: "Género:", ca: "Gènere:" })}</b> {t({ en: "green plants, orange still and blue mobile small animals, purple still and red mobile large animals. Each species has its own shade.", es: "plantas verdes, animales pequeños quietos en naranja y móviles en azul, animales grandes quietos en morado y móviles en rojo. Cada especie tiene su propio tono.", ca: "plantes verdes, animals petits quiets en taronja i mòbils en blau, animals grans quiets en morat i mòbils en vermell. Cada espècie té el seu propi to." })}</li>
              <li><b>{t({ en: "Fitness:", es: "Aptitud:", ca: "Aptitud:" })}</b> {t({ en: "the colours of the trophic levels, with a shade for each creature: pale when the chosen variable is low, intense when it is high.", es: "los colores de los niveles tróficos, con un tono para cada criatura: pálido si la variable elegida es baja e intenso si es alta.", ca: "els colors dels nivells tròfics, amb un to per a cada criatura: pàl·lid si la variable triada és baixa i intens si és alta." })}</li>
            </ul>
          }
        >
          <SelectInput
            id="phenotypeMode"
            value={phenotypeColorMode}
            onChange={(value: string) => setRunOptions({ phenotypeColorMode: value as PhenoTypeColorMode })}
          >
            <option value="genome">{t({ en: "Genome", es: "Genoma", ca: "Genoma" })}</option>
            <option value="trophicLevel">{t({ en: "Trophic level", es: "Nivel trófico", ca: "Nivell tròfic" })}</option>
            <option value="greenPlants">{t({ en: "Green plants", es: "Plantas verdes", ca: "Plantes verdes" })}</option>
            <option value="mobility">{t({ en: "Mobility", es: "Movilidad", ca: "Mobilitat" })}</option>
            <option value="genus">{t({ en: "Genus", es: "Género", ca: "Gènere" })}</option>
            <option value="fitness">{t({ en: "Fitness", es: "Aptitud", ca: "Aptitud" })}</option>
          </SelectInput>
        </OptionRow>
        {phenotypeColorMode === "fitness" && (
          <OptionRow
            title={t({ en: "Fitness variable", es: "Variable de aptitud", ca: "Variable d'aptitud" })}
            htmlFor="phenotypeMetric"
            description={!metabolismEnabled && !isTraitMetric(phenotypeMetric)
              ? t({ en: "Always 0 in this run: it needs metabolism.", es: "Siempre 0 en esta simulación: necesita metabolismo.", ca: "Sempre 0 en aquesta simulació: necessita metabolisme." })
              : t({ en: "What the shade of each creature shows.", es: "Lo que muestra el tono de cada criatura.", ca: "El que mostra el to de cada criatura." })}
            help={
              <ul>
                <li><b>{t(PHENOTYPE_METRIC_LABELS.food)}:</b> {t({ en: "the mass each creature gets per step of life: from photosynthesis for plants, from its prey for animals.", es: "la masa que obtiene cada criatura por paso de vida: de la fotosíntesis las plantas y de sus presas los animales.", ca: "la massa que obté cada criatura per pas de vida: de la fotosíntesi les plantes i de les seves preses els animals." })}</li>
                <li><b>{t(PHENOTYPE_METRIC_LABELS.children)}:</b> {t({ en: "its children per step of life.", es: "sus hijos por paso de vida.", ca: "els seus fills per pas de vida." })}</li>
                <li>{t({ en: "In both, the most intense shade is the best that trophic level has reached in the run (its 95th percentile), so a world that gets more intense is doing better. When a level beats its record, the older values look paler.", es: "En ambas, el tono más intenso es lo mejor que ha alcanzado ese nivel trófico en la simulación (su percentil 95), así que un mundo que se intensifica va mejor. Cuando un nivel supera su récord, los valores anteriores se ven más pálidos.", ca: "En totes dues, el to més intens és el millor que ha assolit aquell nivell tròfic en la simulació (el seu percentil 95), així que un món que s'intensifica va millor. Quan un nivell supera el seu rècord, els valors anteriors es veuen més pàl·lids." })}</li>
                <li>{t({ en: "The others are traits given by the genes, on a fixed scale. They only vary if their action (Stamina, BirthMass or DetectRadius) is enabled.", es: "Las demás son rasgos que dan los genes, con una escala fija. Solo varían si su acción (Stamina, BirthMass o DetectRadius) está activada.", ca: "Les altres són trets que donen els gens, amb una escala fixa. Només varien si la seva acció (Stamina, BirthMass o DetectRadius) està activada." })}</li>
              </ul>
            }
          >
            <SelectInput
              id="phenotypeMetric"
              value={phenotypeMetric}
              onChange={(value: string) => setRunOptions({ phenotypeMetric: value as PhenotypeMetric })}
            >
              {PHENOTYPE_METRICS.map((metric) => (
                <option key={metric} value={metric}>{t(PHENOTYPE_METRIC_LABELS[metric])}</option>
              ))}
            </SelectInput>
          </OptionRow>
        )}
      </div>

      <RadiationSection />
      <LogSection />
    </div>
  );
}

// The evolution chart: the fitness per generation, or the population, its phase space or the water (runs with metabolism)
function EvolutionChart() {
  const [chosen, setChosen] = useAtom(evolutionChartAtom);
  const t = useT();
  const isContinuous = useWorldValue((world) => world.generations.isContinuous, false);
  const metabolismEnabled = useWorldValue((world) => world.generations.metabolismEnabled, false);
  const { name: fitnessValueName } = useFitnessText();
  // until one is chosen, continuous runs with metabolism show the population, which says the most about them
  const kind: EvolutionChartKind = chosen && !(chosen === "filter" && isContinuous) ? chosen : (isContinuous && metabolismEnabled ? "population" : "fitness");
  const fitnessLabel = isContinuous
    ? t({ en: "Population per generation", es: "Población por generación", ca: "Població per generació" })
    : t({ en: "Fitness ({name})", es: "Aptitud ({name})", ca: "Aptitud ({name})" }, { name: fitnessValueName });

  return (
    <>
      <OptionRow
        title={t({ en: "Evolution", es: "Evolución", ca: "Evolució" })}
        htmlFor="evolutionChart"
        description={
          kind === "fitness"
            ? t({ en: "The fitness of every generation.", es: "La aptitud de cada generación.", ca: "L'aptitud de cada generació." })
            : kind === "filter"
              ? t({ en: "The share of the creatures that passed the filter of the selection method in every generation.", es: "La parte de las criaturas que pasó el filtro del método de selección en cada generación.", ca: "La part de les criatures que va passar el filtre del mètode de selecció en cada generació." })
            : kind === "population"
              ? t({ en: "The creatures alive, by kind, over time.", es: "Las criaturas vivas, por tipo, a lo largo del tiempo.", ca: "Les criatures vives, per tipus, al llarg del temps." })
            : kind === "phase"
              ? t({ en: "One population against another: each point is a count, and the line joins them in order.", es: "Una población frente a otra: cada punto es un recuento y la línea los une en orden.", ca: "Una població davant d'una altra: cada punt és un recompte i la línia els uneix en ordre." })
              : t({ en: "The water in the cloud, cells, plants and animals over time.", es: "El agua de la nube, las celdas, las plantas y los animales a lo largo del tiempo.", ca: "L'aigua del núvol, les cel·les, les plantes i els animals al llarg del temps." })
        }
        help={
          <>
            {t({ en: "Fitness: the value the selection method gives each generation (in continuous runs, the creatures alive at its end). Population, Phase space and Water are counted every few steps, only in runs with metabolism, and saved with the stats.", es: "Aptitud: el valor que el método de selección da a cada generación (en las ejecuciones continuas, las criaturas vivas al final). Población, Espacio de fases y Agua se cuentan cada pocos pasos, solo en las ejecuciones con metabolismo, y se guardan con las estadísticas.", ca: "Aptitud: el valor que el mètode de selecció dona a cada generació (en les execucions contínues, les criatures vives al final). Població, Espai de fases i Aigua es compten cada pocs passos, només en les execucions amb metabolisme, i es desen amb les estadístiques." })}
          </>
        }
      >
        <SelectInput
          id="evolutionChart"
          value={kind}
          onChange={(value: string) => setChosen(value as EvolutionChartKind)}
        >
          <option value="fitness">{fitnessLabel}</option>
          {!isContinuous && <option value="filter">{t({ en: "Passed the filter", es: "Pasan el filtro", ca: "Passen el filtre" })}</option>}
          <option value="population">{t({ en: "Population", es: "Población", ca: "Població" })}</option>
          <option value="phase">{t({ en: "Phase space", es: "Espacio de fases", ca: "Espai de fases" })}</option>
          <option value="water">{t({ en: "Water", es: "Agua", ca: "Aigua" })}</option>
        </SelectInput>
      </OptionRow>
      {kind === "fitness" || kind === "filter" ? (
        <FitnessChart kind={kind} />
      ) : !metabolismEnabled ? (
        <p className="text-sm">{kind === "population" || kind === "phase"
          ? t({ en: "This run has no metabolism, so the population is not counted.", es: "Esta ejecución no tiene metabolismo, así que la población no se cuenta.", ca: "Aquesta execució no té metabolisme, així que la població no es compta." })
          : t({ en: "This run has no metabolism, so the water is not counted.", es: "Esta ejecución no tiene metabolismo, así que el agua no se cuenta.", ca: "Aquesta execució no té metabolisme, així que l'aigua no es compta." })}</p>
      ) : kind === "population" ? (
        <PopulationChart />
      ) : kind === "phase" ? (
        <PhaseSpaceChart />
      ) : (
        <WaterChart />
      )}
    </>
  );
}
