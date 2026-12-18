"use client";

import { ChangeEvent } from "react";
import FileInput from "@/components/global/inputs/FileInput";
import StatusMessage from "@/components/global/StatusMessage";
import useSimulationLoader from "@/hooks/useSimulationLoader";
import { useT } from "@/components/i18n/useLang";

export default function LoadSimFile() {
  const { status, load } = useSimulationLoader();
  const t = useT();

  const handleLoadFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // reset the input so choosing the same file again triggers a new load
    e.target.value = "";
    if (!file) return;
    load(() => file.text(), "resumeRun", `"${file.name}"`);
  };

  return (
    <div className="flex flex-col gap-2">
      <FileInput
        id="load-simulation-file"
        label={t({ en: "Load .sim file", es: "Cargar archivo .sim", ca: "Carrega un fitxer .sim" })}
        accept=".sim,.txt,.json"
        disabled={status.state === "loading"}
        onChange={handleLoadFile}
      />
      <StatusMessage status={status} />
    </div>
  );
}
