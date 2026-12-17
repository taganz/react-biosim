"use client";

import { useEffect, useRef } from "react";
import { useAtomValue } from "jotai";
import StatusMessage from "@/components/global/StatusMessage";
import useSimulationLoader from "@/hooks/useSimulationLoader";
import { worldControllerAtom } from "@/components/simulation/store";
import { OPEN_PARAM, OPEN_VALUE, takePendingSimulation } from "@/components/headless/pendingSimulation";

/**
 * Opened as "/?open=headless" by the launcher page (/headless): loads the .sim file it left in
 * IndexedDB, at its saved generation, and takes the parameter out of the address.
 */
export default function OpenPendingSimulation() {
  const worldController = useAtomValue(worldControllerAtom);
  const { status, load } = useSimulationLoader();
  const done = useRef(false);

  useEffect(() => {
    if (!worldController || done.current) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get(OPEN_PARAM) !== OPEN_VALUE) return;
    done.current = true;
    url.searchParams.delete(OPEN_PARAM);
    window.history.replaceState(null, "", url);
    takePendingSimulation().then((simulation) => {
      if (!simulation) return;
      load(() => Promise.resolve(simulation.text), "resumeRun", `"${simulation.name}"`);
    });
  }, [worldController, load]);

  if (status.state === "idle") return null;
  return (
    <div className="section-container pt-3">
      <StatusMessage status={status} />
    </div>
  );
}
