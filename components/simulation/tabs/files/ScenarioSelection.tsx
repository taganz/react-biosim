import { useEffect, useState } from "react";
import SelectInput from "@/components/global/inputs/SelectInput";
import StatusMessage from "@/components/global/StatusMessage";
import useSimulationLoader from "@/hooks/useSimulationLoader";
import { DemoScenario, demoScenarioUrl, fetchDemoScenarios } from "./demoScenarios";

export default function ScenariosSelection() {
  const [scenarios, setScenarios] = useState<DemoScenario[]>([]);
  const [listError, setListError] = useState("");
  const [selectedIndex, setSelectedIndex] = useState("");
  const { status, load } = useSimulationLoader();

  useEffect(() => {
    let cancelled = false;
    fetchDemoScenarios()
      .then((list) => {
        if (!cancelled) setScenarios(list);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const reason = error instanceof SyntaxError ? "the scenario list is not valid JSON." : (error as Error).message;
        setListError(`Could not read the demo scenarios: ${reason}`);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSelection = (value: string) => {
    setSelectedIndex(value);
    if (value === "") return;

    const scenario = scenarios[parseInt(value)];
    load(
      async () => {
        const response = await fetch(demoScenarioUrl(scenario.file));
        if (!response.ok) {
          throw new Error(`the scenario file was not found (HTTP ${response.status}).`);
        }
        return response.text();
      },
      scenario.action,
      `"${scenario.description}"`
    );
  };

  return (
    <div className="flex flex-col gap-2">
      <SelectInput label="Demo scenarios" value={selectedIndex} onChange={handleSelection}>
        <option value="">--Choose a scenario--</option>
        {scenarios.map((scenario, index) => (
          <option key={index} value={index.toString()}>
            {scenario.description}
          </option>
        ))}
      </SelectInput>
      <StatusMessage status={listError ? { state: "error", message: listError } : status} />
    </div>
  );
}
