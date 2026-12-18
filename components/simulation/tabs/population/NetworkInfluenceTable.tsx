import { Influence, InfluencePath } from "@/simulation/creature/brain/Helpers/networkInfluence";
import { formatWeight, NETWORK_COLORS } from "./NetworkDiagram";
import { useT } from "@/components/i18n/useLang";

interface Props {
  influences: Influence[];
  sensorLabels: string[];
  actionLabels: string[];
  // name of each internal neuron; N0, N1... when missing (the Lab editor shows the number in the genes)
  neuronLabels?: string[];
}

export default function NetworkInfluenceTable({ influences, sensorLabels, actionLabels, neuronLabels }: Props) {
  const t = useT();
  if (influences.length === 0) return null;
  const neuronName = (neuron: number) => neuronLabels?.[neuron] ?? `N${neuron}`;
  const direct = t({ en: "direct", es: "directo", ca: "directe" });
  const describePath = ({ via, value }: InfluencePath) =>
    `${via.length === 0 ? direct : t({ en: "via {path}", es: "vía {path}", ca: "via {path}" }, { path: via.map(neuronName).join(" → ") })} ${formatWeight(value)}`;

  const maxEffect = Math.max(...influences.map((influence) => Math.abs(influence.total)), 0.0001);

  return (
    <div className="flex flex-col gap-2">
      <table className="w-full text-left text-sm">
        <caption className="mb-2 text-left text-xs">
          {t({ en: "How much each sensor pushes each action, adding up every path between them. Positive values push the action, negative values hold it back; movement actions only happen when their output is positive.", es: "Cuánto empuja cada sensor a cada acción, sumando todos los caminos entre ellos. Los valores positivos impulsan la acción, los negativos la frenan; las acciones de movimiento solo ocurren cuando su salida es positiva.", ca: "Quant empeny cada sensor cada acció, sumant tots els camins entre ells. Els valors positius impulsen l'acció, els negatius la frenen; les accions de moviment només passen quan la seva sortida és positiva." })}
        </caption>
        <thead>
          <tr className="border-b border-grey-mid">
            <th scope="col" className="py-1 pr-2">{t({ en: "Action", es: "Acción", ca: "Acció" })}</th>
            <th scope="col" className="py-1 pr-2">{t({ en: "Driven by", es: "Impulsada por", ca: "Impulsada per" })}</th>
            <th scope="col" className="py-1 pr-2">{t({ en: "Effect", es: "Efecto", ca: "Efecte" })}</th>
            <th scope="col" className="py-1">{t({ en: "Paths", es: "Caminos", ca: "Camins" })}</th>
          </tr>
        </thead>
        <tbody>
          {influences.map((influence) => {
            const { source, action, total, paths } = influence;
            const sourceLabel =
              source.type === "sensor"
                ? sensorLabels[source.index] ?? `Sensor ${source.index}`
                : t({ en: "Constant {neuron}", es: "Constante {neuron}", ca: "Constant {neuron}" }, { neuron: neuronName(source.neuron) });
            const color = total >= 0 ? NETWORK_COLORS.positive : NETWORK_COLORS.negative;

            return (
              <tr
                key={`${source.type}-${source.type === "sensor" ? source.index : source.neuron}-${action}`}
                className="border-b border-grey-mid/40 align-top"
              >
                <td className="py-1 pr-2">{actionLabels[action] ?? `Action ${action}`}</td>
                <td className="py-1 pr-2">{sourceLabel}</td>
                <td className="py-1 pr-2">
                  <div className="flex items-center gap-2">
                    <span className="w-12 text-right tabular-nums">{formatWeight(total)}</span>
                    <span
                      aria-hidden="true"
                      className="inline-block h-2 rounded-sm"
                      style={{ width: `${(Math.abs(total) / maxEffect) * 4}rem`, backgroundColor: color }}
                    />
                  </div>
                </td>
                <td className="py-1 text-xs">
                  {paths.length === 1 && paths[0].via.length === 0 ? direct : paths.map(describePath).join(" · ")}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="text-xs">
        {t({ en: "This is a linear estimate: it ignores how neurons saturate and their connections to themselves, so read it as a tendency, not an exact value.", es: "Es una estimación lineal: no tiene en cuenta cómo se saturan las neuronas ni sus conexiones consigo mismas, así que léela como una tendencia, no como un valor exacto.", ca: "És una estimació lineal: no té en compte com se saturen les neurones ni les seves connexions amb si mateixes, així que llegeix-la com una tendència, no com un valor exacte." })}
      </p>
    </div>
  );
}
