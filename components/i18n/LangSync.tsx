"use client";

import { useEffect, useRef } from "react";
import { useAtom } from "jotai";
import { langAtom, LANG_STORAGE_KEY } from "./langAtom";
import { browserLang, isLang } from "./lang";

/**
 * Takes the language saved in the browser, or else the browser's own, when the page opens, and
 * saves it when it changes. The page is first rendered in English on the server, so the switch
 * happens after hydration. It also sets the lang of the document, for screen readers.
 */
export default function LangSync() {
  const [lang, setLang] = useAtom(langAtom);
  const loaded = useRef(false);

  useEffect(() => {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    setLang(isLang(saved) ? saved : browserLang(navigator.languages ?? [navigator.language]));
    loaded.current = true;
  }, [setLang]);

  useEffect(() => {
    if (!loaded.current) return;
    document.documentElement.lang = lang;
  }, [lang]);

  return null;
}

/** saves the chosen language, so the next visit opens in it */
export function saveLang(lang: string) {
  localStorage.setItem(LANG_STORAGE_KEY, lang);
}
