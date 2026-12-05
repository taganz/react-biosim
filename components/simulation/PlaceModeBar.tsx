"use client";

import { useAtom } from "jotai";
import classNames from "classnames";
import Button from "@/components/global/Button";
import { placeMessageAtom, placeModeAtom } from "./store";

// Under the world: what place mode places and what the last click did. Shown in every tab
export default function PlaceModeBar() {
  const [placeMode, setPlaceMode] = useAtom(placeModeAtom);
  const [message, setMessage] = useAtom(placeMessageAtom);
  if (!placeMode && !message) return null;

  return (
    <div className="mt-2 flex flex-col gap-1 rounded-md bg-grey-mid p-2 text-sm" role="status">
      {placeMode && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-auto">
            Placing <b className="break-all">{placeMode.label}</b>: click a cell of the world. A creature on it is replaced.
          </span>
          <Button variant="dark" onClick={() => setPlaceMode(null)} title="Stop placing (Esc)">Stop (Esc)</Button>
        </div>
      )}
      {message && (
        <div className="flex items-center gap-2">
          <span className={classNames("mr-auto", message.error && "bg-red px-1")}>{message.text}</span>
          {!placeMode && (
            <button type="button" className="px-1 hover:bg-grey-dark" aria-label="Close the message" onClick={() => setMessage(null)}>
              ×
            </button>
          )}
        </div>
      )}
    </div>
  );
}
