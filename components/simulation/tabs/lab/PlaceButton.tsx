"use client";

import { useAtomValue } from "jotai";
import { FaMapMarkerAlt } from "react-icons/fa";
import Button from "@/components/global/Button";
import { placeModeAtom } from "../../store";
import { useT } from "@/components/i18n/useLang";

interface Props {
  label: string;
  onClick: () => void;
  className?: string;
}

// Starts place mode: the next clicks on the world put creatures of this species there
export default function PlaceButton({ label, onClick, className }: Props) {
  const placeMode = useAtomValue(placeModeAtom);
  const active = placeMode?.label === label;
  const t = useT();
  return (
    <Button
      variant={active ? "primary" : "dark"}
      icon={<FaMapMarkerAlt className="inline-block" />}
      aria-label={t({ en: "Place {label} on the world", es: "Colocar {label} en el mundo", ca: "Col·loca {label} al món" }, { label })}
      aria-pressed={active}
      title={t({ en: "Place on the world: each click on a cell puts a creature of this species there (Esc to stop)", es: "Colocar en el mundo: cada clic en una celda pone allí una criatura de esta especie (Esc para parar)", ca: "Col·loca al món: cada clic en una cel·la hi posa una criatura d'aquesta espècie (Esc per parar)" })}
      className={className ?? "shrink-0"}
      onClick={onClick}
    />
  );
}
