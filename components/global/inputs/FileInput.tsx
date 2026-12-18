"use client";

import { ChangeEvent, useId, useState } from "react";
import classNames from "classnames";
import { useT } from "@/components/i18n/useLang";

interface Props {
  /** the label above the button */
  label: string;
  /** the text of the button */
  buttonText?: string;
  accept?: string;
  disabled?: boolean;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  id?: string;
  labelClassName?: string;
}

// A file field with a button of the app instead of the browser's own, whose text follows the
// language of the browser. The input stays in the page, out of sight, so the keyboard reaches it
export default function FileInput({
  label, buttonText, accept, disabled = false, onChange, id, labelClassName,
}: Props) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const [fileName, setFileName] = useState("");
  const t = useT();

  return (
    <div className="flex flex-col gap-2">
      <span className={labelClassName} id={`${inputId}-label`}>{label}</span>
      <div className="flex flex-wrap items-center gap-3">
        <label
          htmlFor={inputId}
          className={classNames(
            "cursor-pointer rounded-md bg-grey-mid px-3 py-1 text-sm text-white hover:brightness-90",
            "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-white",
            disabled && "cursor-not-allowed opacity-50"
          )}
        >
          {buttonText ?? t({ en: "Choose a .sim file", es: "Elegir un archivo .sim", ca: "Tria un fitxer .sim" })}
          <input
            id={inputId}
            type="file"
            className="sr-only"
            accept={accept}
            disabled={disabled}
            aria-labelledby={`${inputId}-label`}
            onChange={(event) => {
              setFileName(event.target.files?.[0]?.name ?? "");
              onChange(event);
            }}
          />
        </label>
        <span className="text-xs">{fileName || t({ en: "No file chosen", es: "Ningún archivo elegido", ca: "Cap fitxer triat" })}</span>
      </div>
    </div>
  );
}
