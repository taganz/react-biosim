"use client";

import ScenarioSettings from "./ScenarioSettings";
import LoadedSpecies from "./LoadedSpecies";

export default function ScenarioPanel() {
  return (
    <div className="flex flex-col gap-4">
      <ScenarioSettings />
      <LoadedSpecies />
    </div>
  );
}
