"use client";

import { useAtom } from "jotai";
import classNames from "classnames";
import { langAtom } from "./langAtom";
import { isLang, LANG_NAMES, LANGS } from "./lang";
import { saveLang } from "./LangSync";

const LABEL = { en: "Language", es: "Idioma", ca: "Idioma" };

/**
 * the language of the interface, in a select with each language named in itself; className replaces its
 * colours, for a light page
 */
export default function LangSelect({ className }: { className?: string }) {
  const [lang, setLang] = useAtom(langAtom);
  return (
    <select
      aria-label={LABEL[lang]}
      title={LABEL[lang]}
      value={lang}
      onChange={(event) => {
        if (!isLang(event.target.value)) return;
        setLang(event.target.value);
        saveLang(event.target.value);
      }}
      className={classNames("rounded-sm px-1 py-1 text-sm", className ?? "bg-grey-mid")}
    >
      {LANGS.map((code) => (
        <option key={code} value={code} lang={code}>
          {LANG_NAMES[code]}
        </option>
      ))}
    </select>
  );
}
