"use client";

import { useAtomValue } from "jotai";
import Button from "@/components/global/Button";
import useWorldValue from "@/hooks/useWorldValue";
import Creature from "@/simulation/creature/Creature";
import { worldControllerAtom } from "../../store";
import { useT } from "@/components/i18n/useLang";

type Props = { kind: "species"; id: string } | { kind: "creature"; creature: Creature };

// Marks a species or a creature for the log of the Simulation tab ("Marked in Population")
export default function LogMarkButton(props: Props) {
  const worldController = useAtomValue(worldControllerAtom);
  const marked = useWorldValue(
    (world) => props.kind === "species"
      ? world.simulationLog.isSpeciesMarked(props.id)
      : world.simulationLog.isCreatureMarked(props.creature),
    false
  );
  const t = useT();
  const isSpecies = props.kind === "species";

  const toggle = () => {
    if (!worldController) return;
    const log = worldController.simulationLog;
    if (props.kind === "species") log.setSpeciesMarked(props.id, !marked);
    else log.setCreatureMarked(props.creature, !marked);
    worldController.notifyStateChange();
  };

  return (
    <Button
      onClick={toggle}
      aria-pressed={marked}
      title={marked
        ? (isSpecies
          ? t({ en: "Remove this species from the marked ones of the log (Simulation → Log)", es: "Quitar esta especie de las marcadas del registro (Simulación → Registro)", ca: "Treu aquesta espècie de les marcades del registre (Simulació → Registre)" })
          : t({ en: "Remove this creature from the marked ones of the log (Simulation → Log)", es: "Quitar esta criatura de las marcadas del registro (Simulación → Registro)", ca: "Treu aquesta criatura de les marcades del registre (Simulació → Registre)" }))
        : (isSpecies
          ? t({ en: "Mark this species for the log (Simulation → Log, Marked in Population)", es: "Marcar esta especie para el registro (Simulación → Registro, Marcadas en Población)", ca: "Marca aquesta espècie per al registre (Simulació → Registre, Marcades a Població)" })
          : t({ en: "Mark this creature for the log (Simulation → Log, Marked in Population)", es: "Marcar esta criatura para el registro (Simulación → Registro, Marcadas en Población)", ca: "Marca aquesta criatura per al registre (Simulació → Registre, Marcades a Població)" }))}
    >
      {marked
        ? t({ en: "✓ Marked for log", es: "✓ Marcada para el registro", ca: "✓ Marcada per al registre" })
        : t({ en: "Mark for log", es: "Marcar para el registro", ca: "Marca per al registre" })}
    </Button>
  );
}
