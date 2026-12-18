"use client";

import useWorldValue from "@/hooks/useWorldValue";
import WorldController from "@/simulation/world/WorldController";
import objectColor from "@/simulation/world/objects/objectColor";

// the goal of the running selection method, in a few words for someone who has just arrived
const GOALS: Record<string, string> = {
  InsideReproductionAreaSelection: "creatures that are inside a reproduction area when the generation ends survive.",
  GreatestDistanceSelection: "the 5% of creatures that travel farthest survive.",
  GoalDistanceSelection: "the 5% of creatures that get closest to a reproduction area survive.",
  GreatestMassSelection: "the heaviest animals survive.",
  PlantMassEatenSelection: "the 5% of creatures that eat the most plant mass survive.",
  AnimalMassEatenSelection: "the 5% of creatures that eat the most animal mass survive.",
  ReproductionSelection: "creatures born during the generation survive.",
  AliveSelection: "creatures still alive when the generation ends survive.",
  GeneTraitSelection: "the 5% of creatures with the highest (or lowest) value of a trait gene survive.",
};
const CONTINUOUS_GOAL = "creatures live, feed and reproduce: there is no selection between generations.";

// the kinds of map object, by areaType (see WorldObject); "obstacle" has none
const KINDS: { key: string; label: string }[] = [
  { key: "0", label: "Reproduction area" },
  { key: "2", label: "Spawn area" },
  { key: "1", label: "Rain area" },
  { key: "3", label: "Radiation area" },
  { key: "obstacle", label: "Obstacle" },
];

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
  const goal = useWorldValue(
    (world) => (world.generations.isContinuous ? CONTINUOUS_GOAL : GOALS[world.generations.selectionMethod.name] ?? ""),
    ""
  );
  const kinds = useWorldValue(presentKinds, "");
  const swatches = kinds
    ? kinds.split("|").map((entry) => {
        const [key, color] = entry.split("=");
        return { color, label: KINDS.find((kind) => kind.key === key)?.label ?? key };
      })
    : [];

  return (
    <div className="mt-2 flex flex-col gap-1 text-xs" aria-label="World legend">
      {goal && (
        <p>
          <b>Goal:</b> {goal}
        </p>
      )}
      <ul className="flex flex-wrap gap-x-3 gap-y-1">
        <li className="flex items-center gap-1">
          <span className="flex size-3 items-center justify-center bg-world" aria-hidden="true">
            <span className="size-1.5 bg-[hsl(280,70%,50%)]" />
          </span>
          Creature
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
