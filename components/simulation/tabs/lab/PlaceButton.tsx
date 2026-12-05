"use client";

import { useAtomValue } from "jotai";
import { FaMapMarkerAlt } from "react-icons/fa";
import Button from "@/components/global/Button";
import { placeModeAtom } from "../../store";

interface Props {
  label: string;
  onClick: () => void;
  className?: string;
}

// Starts place mode: the next clicks on the world put creatures of this species there
export default function PlaceButton({ label, onClick, className }: Props) {
  const placeMode = useAtomValue(placeModeAtom);
  const active = placeMode?.label === label;
  return (
    <Button
      variant={active ? "primary" : "dark"}
      icon={<FaMapMarkerAlt className="inline-block" />}
      aria-label={`Place ${label} on the world`}
      aria-pressed={active}
      title="Place on the world: each click on a cell puts a creature of this species there (Esc to stop)"
      className={className ?? "shrink-0"}
      onClick={onClick}
    />
  );
}
