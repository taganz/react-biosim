"use client";

import useWorldValue from "@/hooks/useWorldValue";
import WorldController from "@/simulation/world/WorldController";
import objectColor from "@/simulation/world/objects/objectColor";
import FitnessLegend from "./FitnessLegend";
import { useT } from "@/components/i18n/useLang";
import { CONTINUOUS_GOAL, FILTER_TEXT, OBJECT_KIND_TEXT, RANKING_TEXT } from "@/components/i18n/engineText";

// the kinds of map object, by areaType (see WorldObject), in the order of the legend
const KINDS = ["0", "2", "1", "3", "obstacle"].map((key) => ({ key }));

const kindOf = (areaType: number | undefined) => (areaType === undefined ? "obstacle" : String(areaType));

// "kind=color|kind=color" for the kinds on the map: a string, so useWorldValue can compare it
function presentKinds(world: WorldController): string {
  const colors = world.simData.constants?.colors;
  const found = new Map<string, string>();
  for (const object of world.objects) {
    // with Show objects off only the obstacles are drawn
    if (!world.showObjects && object.areaType !== undefined) continue;
    const kind = kindOf(object.areaType);
    if (!found.has(kind)) found.set(kind, objectColor(object, colors));
  }
  return KINDS.filter(({ key }) => found.has(key)).map(({ key }) => `${key}=${found.get(key)}`).join("|");
}

/** Under the world: what the run rewards, and what the coloured areas of the map are */
export default function WorldLegend() {
  const t = useT();
  // the goal of the running selection method, in a few words for someone who has just arrived
  const isContinuous = useWorldValue<boolean | null>((world) => world.generations.isContinuous, null);
  const filter = FILTER_TEXT[useWorldValue((world) => world.generations.selectionMethod.filter.name, "")];
  const ranking = RANKING_TEXT[useWorldValue((world) => world.generations.selectionMethod.ranking.name, "")];
  const goal = isContinuous === null ? ""
    : isContinuous ? t(CONTINUOUS_GOAL)
      : !filter ? "" : ranking?.goal ? t(filter.before) + t(ranking.goal) : t(filter.goal);
  const kinds = useWorldValue(presentKinds, "");
  const swatches = kinds
    ? kinds.split("|").map((entry) => {
        const [key, color] = entry.split("=");
        return { color, label: OBJECT_KIND_TEXT[key] ? t(OBJECT_KIND_TEXT[key]) : key };
      })
    : [];

  return (
    <div className="mt-2 flex flex-col gap-1 text-xs" aria-label={t({ en: "World legend", es: "Leyenda del mundo", ca: "Llegenda del món" })}>
      {goal && (
        <p>
          <b>{t({ en: "Goal:", es: "Objetivo:", ca: "Objectiu:" })}</b> {goal}
        </p>
      )}
      <FitnessLegend />
      <ul className="flex flex-wrap gap-x-3 gap-y-1">
        <li className="flex items-center gap-1">
          <span className="flex size-3 items-center justify-center bg-world" aria-hidden="true">
            <span className="size-1.5 bg-[hsl(280,70%,50%)]" />
          </span>
          {t({ en: "Creature", es: "Criatura", ca: "Criatura" })}
        </li>
        {swatches.map(({ color, label }) => (
          <li key={label} className="flex items-center gap-1">
            {/* the areas are translucent: show them over the colour of the world */}
            <span className="size-3 bg-world" aria-hidden="true">
              <span className="block size-full" style={{ background: color }} />
            </span>
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}
