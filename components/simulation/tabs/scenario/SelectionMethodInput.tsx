import NumberInput from "@/components/global/inputs/NumberInput";
import SelectInput from "@/components/global/inputs/SelectInput";
import { FILTER_TEXT, GENE_TRAIT_TEXT, RANKING_TEXT } from "@/components/i18n/engineText";
import { useT } from "@/components/i18n/useLang";
import { CONSTANTS_DEFAULT } from "@/simulation/constantsDefault";
import { TRAIT_NAMES } from "@/simulation/creature/brain/buildNetwork";
import { geneTraitSettings } from "@/simulation/generations/selection/geneTraitRanking";
import { selectionMethodOf } from "@/simulation/generations/selection/SelectionMethod";
import { selectionFilters } from "@/simulation/generations/selection/selectionFilters";
import { selectionRankings } from "@/simulation/generations/selection/selectionRankings";
import { SimulationData } from "@/simulation/SimulationData";

interface Props {
  simulationData: SimulationData;
  setSimulationData: (change: (prev: SimulationData) => SimulationData) => void;
}

// without binary noise: 0.07 * 100 is 7.000000000000001
const toPercent = (share: number) => Number((share * 100).toFixed(4));

/** The selection method of the draft: who can survive (filter), and who does (ranking and its share) */
export default function SelectionMethodInput({ simulationData, setSimulationData }: Props) {
  const t = useT();
  const { worldGenerationsData, constants } = simulationData;
  const { filter, ranking } = worldGenerationsData.selectionMethod;
  const geneTrait = geneTraitSettings(constants);

  const setMethod = (filterName: string, rankingName: string) =>
    setSimulationData((prev) => ({
      ...prev,
      worldGenerationsData: { ...prev.worldGenerationsData, selectionMethod: selectionMethodOf(filterName, rankingName) },
    }));
  const setConstant = (key: "SELECTION_TOP_SURVIVORS" | "SELECTION_GENE_TRAIT" | "SELECTION_GENE_TRAIT_ORDER", value: string | number) =>
    setSimulationData((prev) => ({ ...prev, constants: { ...prev.constants, [key]: value } }));

  const inArea = filter.name === "ReproductionAreaFilter";

  return (
    <>
      <div className="flex flex-col gap-1">
        <SelectInput
          label={t({ en: "Selection: filter", es: "Selección: filtro", ca: "Selecció: filtre" })}
          value={filter.name}
          onChange={(value: string) => setMethod(value, ranking.name)}
        >
          {selectionFilters.map(({ name }) => (
            <option key={name} value={name}>{t(FILTER_TEXT[name].label)}</option>
          ))}
        </SelectInput>
        <p className="text-xs">{t(FILTER_TEXT[filter.name].description)}</p>
        {inArea && worldGenerationsData.metabolismEnabled && (
          <p className="bg-red p-2 text-sm">
            {t({
              en: "With metabolism, creatures that do not get enough water or food starve before the last step. If too few reach the area alive, the run goes extinct and restarts.",
              es: "Con metabolismo, las criaturas que no consiguen bastante agua o comida mueren de hambre antes del último paso. Si llegan vivas al área muy pocas, la población se extingue y la simulación se reinicia.",
              ca: "Amb metabolisme, les criatures que no aconsegueixen prou aigua o menjar moren de gana abans de l'últim pas. Si n'arriben vives a l'àrea molt poques, la població s'extingeix i la simulació es reinicia.",
            })}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <SelectInput
          label={t({ en: "Selection: ranking", es: "Selección: ranking", ca: "Selecció: rànquing" })}
          value={ranking.name}
          onChange={(value: string) => setMethod(filter.name, value)}
        >
          {selectionRankings.map(({ name }) => (
            <option key={name} value={name}>{t(RANKING_TEXT[name].label)}</option>
          ))}
        </SelectInput>
        <p className="text-xs">{t(RANKING_TEXT[ranking.name].description)}</p>
        {ranking.name === "GeneTraitRanking" && (
          <>
            <SelectInput
              label={t({ en: "Trait gene", es: "Gen de rasgo", ca: "Gen de tret" })}
              value={geneTrait.trait}
              onChange={(value: string) => setConstant("SELECTION_GENE_TRAIT", value)}
            >
              {TRAIT_NAMES.map((trait) => (
                <option key={trait} value={trait}>{t(GENE_TRAIT_TEXT[trait])}</option>
              ))}
            </SelectInput>
            <SelectInput
              label={t({ en: "Order", es: "Orden", ca: "Ordre" })}
              value={geneTrait.order}
              onChange={(value: string) => setConstant("SELECTION_GENE_TRAIT_ORDER", value)}
            >
              <option value="highest">{t({ en: "Highest values", es: "Valores más altos", ca: "Valors més alts" })}</option>
              <option value="lowest">{t({ en: "Lowest values", es: "Valores más bajos", ca: "Valors més baixos" })}</option>
            </SelectInput>
            {!worldGenerationsData.enabledActions.includes(geneTrait.trait) && (
              <p className="bg-red p-2 text-sm">
                {t({
                  en: "The {action} action is not enabled, so every creature has the same value and the survivors are picked at random. Enable it in Actions.",
                  es: "La acción {action} no está activada, así que todas las criaturas tienen el mismo valor y los supervivientes se eligen al azar. Actívala en Acciones.",
                  ca: "L'acció {action} no està activada, així que totes les criatures tenen el mateix valor i els supervivents s'escullen a l'atzar. Activa-la a Accions.",
                }, { action: geneTrait.trait })}
              </p>
            )}
          </>
        )}
        {inArea && ranking.tracksGoalDistance && (
          <p className="bg-red p-2 text-sm">
            {t({
              en: "Every creature inside the area has already reached the goal, so this ranking only compares how far each one started. Use the filter Alive at the End.",
              es: "Todas las criaturas que están dentro del área ya han llegado a la meta, así que este ranking solo compara desde qué distancia salió cada una. Usa el filtro Vivas al final.",
              ca: "Totes les criatures que són dins de l'àrea ja han arribat a la meta, així que aquest rànquing només compara des de quina distància ha sortit cadascuna. Fes servir el filtre Vives al final.",
            })}
          </p>
        )}
        {ranking.rank && (
          <>
            <NumberInput
              label={t({ en: "Survivors (%)", es: "Supervivientes (%)", ca: "Supervivents (%)" })}
              value={toPercent(constants.SELECTION_TOP_SURVIVORS ?? CONSTANTS_DEFAULT.SELECTION_TOP_SURVIVORS)}
              onChange={(value) => setConstant("SELECTION_TOP_SURVIVORS", Number((value / 100).toFixed(6)))}
              step={1}
              min={0}
              max={100}
            />
            <p className="text-xs">
              {t({
                en: "Of all the creatures at the end of the generation, not only of those that pass the filter; at least one. If fewer pass, all of them survive.",
                es: "De todas las criaturas que hay al final de la generación, no solo de las que pasan el filtro; al menos una. Si pasan menos, sobreviven todas ellas.",
                ca: "De totes les criatures que hi ha al final de la generació, no només de les que passen el filtre; almenys una. Si en passen menys, sobreviuen totes elles.",
              })}
            </p>
          </>
        )}
      </div>
    </>
  );
}
