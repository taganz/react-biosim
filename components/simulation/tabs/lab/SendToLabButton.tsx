"use client";

import { useState } from "react";
import { useSetAtom } from "jotai";
import { FaCheck, FaFlask } from "react-icons/fa";
import Button from "@/components/global/Button";
import { sendToLabAtom } from "../../store";
import { Gene } from "@/simulation/creature/brain/Genome";
import { GeneDecoding } from "@/simulation/creature/brain/geneTranslation";
import { useT } from "@/components/i18n/useLang";

interface Props {
  genes: readonly Gene[];
  /** how the genes are read where they come from */
  decoding: GeneDecoding;
  name: string;
  /** where it comes from, shown in the lab */
  source: string;
  className?: string;
}

// Copies a genome to the Lab tab
export default function SendToLabButton({ genes, decoding, name, source, className }: Props) {
  const sendToLab = useSetAtom(sendToLabAtom);
  const [sent, setSent] = useState(false);
  const t = useT();
  return (
    <Button
      variant="dark"
      icon={sent ? <FaCheck className="inline-block" /> : <FaFlask className="inline-block" />}
      aria-label={t({ en: "Send {name} to the lab", es: "Enviar {name} al laboratorio", ca: "Envia {name} al laboratori" }, { name })}
      title={sent
        ? t({ en: "Sent to the Lab tab (click to send it again)", es: "Enviada a la pestaña Laboratorio (haz clic para enviarla otra vez)", ca: "Enviada a la pestanya Laboratori (fes clic per enviar-la una altra vegada)" })
        : t({ en: "Send a copy to the Lab tab, to edit it", es: "Enviar una copia a la pestaña Laboratorio, para editarla", ca: "Envia una còpia a la pestanya Laboratori, per editar-la" })}
      className={className ?? "shrink-0"}
      onClick={() => {
        sendToLab({ genes, decoding, name, source });
        setSent(true);
      }}
    />
  );
}
