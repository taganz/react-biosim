"use client";

import { ReactNode, useId } from "react";
import { useT } from "@/components/i18n/useLang";

interface HelpTipProps {
  children: ReactNode;
}

// A "?" that shows a longer explanation while the mouse is over it or it has the focus
export function HelpTip({ children }: HelpTipProps) {
  const id = useId();
  const t = useT();
  return (
    <span className="group relative inline-block align-middle">
      <button
        type="button"
        aria-describedby={id}
        aria-label={t({ en: "More information", es: "Más información", ca: "Més informació" })}
        className="flex h-5 w-5 items-center justify-center rounded-full bg-grey-mid text-xs font-bold"
      >
        ?
      </button>
      <span
        id={id}
        role="tooltip"
        className="invisible absolute right-0 top-6 z-20 w-72 max-w-[80vw] rounded border border-grey-mid bg-grey-dark p-2 text-xs font-normal text-white opacity-0 shadow-lg transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100"
      >
        {children}
      </span>
    </span>
  );
}

interface OptionRowProps {
  title: ReactNode;
  /** the id of the input, so the title is its label */
  htmlFor?: string;
  /** the input */
  children: ReactNode;
  /** a short sentence next to the input */
  description?: ReactNode;
  /** a longer explanation, behind a "?" */
  help?: ReactNode;
}

// A line of the Simulation tab: title, input, one sentence and, if it needs more, a "?" with a tooltip.
// The layout follows the width of the panel (the nearest @container), not of the window: with two columns
// on a 1024-1279 px window the panel is only 480 px wide. Without room for the sentence beside the input
// it goes below, and in the narrowest panels the three parts go one under the other
export default function OptionRow({ title, htmlFor, children, description, help }: OptionRowProps) {
  return (
    <div className="flex flex-col gap-1 @sm:grid @sm:grid-cols-[10rem_minmax(0,1fr)] @sm:items-center @sm:gap-x-4 @xl:grid-cols-[10rem_14rem_minmax(0,1fr)]">
      {htmlFor ? (
        <label htmlFor={htmlFor} className="font-bold">{title}</label>
      ) : (
        <span className="font-bold">{title}</span>
      )}
      <div className="min-w-0">{children}</div>
      <div className="flex items-center gap-2 text-xs @sm:col-span-2 @xl:col-span-1">
        {description && <span className="min-w-0">{description}</span>}
        {help && <HelpTip>{help}</HelpTip>}
      </div>
    </div>
  );
}
