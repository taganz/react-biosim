"use client";

import { useAtom } from "jotai";
import classNames from "classnames";
import Button from "@/components/global/Button";
import { placeMessageAtom, placeModeAtom } from "./store";
import { useT } from "@/components/i18n/useLang";

// Under the world: what place mode places and what the last click did. Shown in every tab
export default function PlaceModeBar() {
  const [placeMode, setPlaceMode] = useAtom(placeModeAtom);
  const [message, setMessage] = useAtom(placeMessageAtom);
  const t = useT();
  if (!placeMode && !message) return null;

  return (
    <div className="mt-2 flex flex-col gap-1 rounded-md bg-grey-mid p-2 text-sm" role="status">
      {placeMode && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-auto">
            {t({ en: "Placing", es: "Colocando", ca: "Col·locant" })} <b className="break-all">{placeMode.label}</b>
            {t({
              en: ": click a cell of the world. A creature on it is replaced.",
              es: ": haz clic en una celda del mundo. Si hay una criatura, se sustituye.",
              ca: ": fes clic en una cel·la del món. Si hi ha una criatura, se substitueix.",
            })}
          </span>
          <Button variant="dark" onClick={() => setPlaceMode(null)} title={t({ en: "Stop placing (Esc)", es: "Dejar de colocar (Esc)", ca: "Deixa de col·locar (Esc)" })}>
            {t({ en: "Stop (Esc)", es: "Parar (Esc)", ca: "Para (Esc)" })}
          </Button>
        </div>
      )}
      {message && (
        <div className="flex items-center gap-2">
          <span className={classNames("mr-auto", message.error && "bg-red px-1")}>{message.text}</span>
          {!placeMode && (
            <button type="button" className="px-1 hover:bg-grey-dark" aria-label={t({ en: "Close the message", es: "Cerrar el mensaje", ca: "Tanca el missatge" })} onClick={() => setMessage(null)}>
              ×
            </button>
          )}
        </div>
      )}
    </div>
  );
}
