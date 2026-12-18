import { useEffect, useState } from "react";
import SelectInput from "@/components/global/inputs/SelectInput";
import StatusMessage from "@/components/global/StatusMessage";
import useSimulationLoader from "@/hooks/useSimulationLoader";
import { DemoScenario, demoScenarioDescription, demoScenarioUrl, fetchDemoScenarios } from "./demoScenarios";
import { useLang, useT } from "@/components/i18n/useLang";

export default function ScenariosSelection() {
  const [scenarios, setScenarios] = useState<DemoScenario[]>([]);
  const [listError, setListError] = useState("");
  const [selectedIndex, setSelectedIndex] = useState("");
  const { status, load } = useSimulationLoader();
  const t = useT();
  const lang = useLang();

  useEffect(() => {
    let cancelled = false;
    fetchDemoScenarios()
      .then((list) => {
        if (!cancelled) setScenarios(list);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const reason = error instanceof SyntaxError
          ? t({ en: "the scenario list is not valid JSON.", es: "la lista de escenarios no es un JSON válido.", ca: "la llista d'escenaris no és un JSON vàlid." })
          : (error as Error).message;
        setListError(t({ en: "Could not read the demo scenarios: {reason}", es: "No se han podido leer los escenarios de demostración: {reason}", ca: "No s'han pogut llegir els escenaris de demostració: {reason}" }, { reason }));
      });
    return () => {
      cancelled = true;
    };
  }, [t]);

  const handleSelection = (value: string) => {
    setSelectedIndex(value);
    if (value === "") return;

    const scenario = scenarios[parseInt(value)];
    load(
      async () => {
        const response = await fetch(demoScenarioUrl(scenario.file));
        if (!response.ok) {
          throw new Error(t({ en: "the scenario file was not found (HTTP {status}).", es: "no se ha encontrado el archivo del escenario (HTTP {status}).", ca: "no s'ha trobat el fitxer de l'escenari (HTTP {status})." }, { status: response.status }));
        }
        return response.text();
      },
      scenario.action,
      `"${demoScenarioDescription(scenario, lang)}"`
    );
  };

  return (
    <div className="flex flex-col gap-2">
      <SelectInput label={t({ en: "Demo scenarios", es: "Escenarios de demostración", ca: "Escenaris de demostració" })} value={selectedIndex} onChange={handleSelection}>
        <option value="">{t({ en: "--Choose a scenario--", es: "--Elige un escenario--", ca: "--Tria un escenari--" })}</option>
        {scenarios.map((scenario, index) => (
          <option key={index} value={index.toString()}>
            {demoScenarioDescription(scenario, lang)}
          </option>
        ))}
      </SelectInput>
      <StatusMessage status={listError ? { state: "error", message: listError } : status} />
    </div>
  );
}
