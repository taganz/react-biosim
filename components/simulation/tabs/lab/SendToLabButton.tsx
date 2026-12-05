"use client";

import { useState } from "react";
import { useSetAtom } from "jotai";
import { FaCheck, FaFlask } from "react-icons/fa";
import Button from "@/components/global/Button";
import { sendToLabAtom } from "../../store";
import { Gene } from "@/simulation/creature/brain/Genome";
import { GeneDecoding } from "@/simulation/creature/brain/geneTranslation";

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
  return (
    <Button
      variant="dark"
      icon={sent ? <FaCheck className="inline-block" /> : <FaFlask className="inline-block" />}
      aria-label={`Send ${name} to the lab`}
      title={sent ? "Sent to the Lab tab (click to send it again)" : "Send a copy to the Lab tab, to edit it"}
      className={className ?? "shrink-0"}
      onClick={() => {
        sendToLab({ genes, decoding, name, source });
        setSent(true);
      }}
    />
  );
}
