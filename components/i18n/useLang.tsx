"use client";

import { useCallback } from "react";
import { useAtomValue } from "jotai";
import { langAtom } from "./langAtom";
import { fill, Lang, Words } from "./lang";

export const useLang = (): Lang => useAtomValue(langAtom);

/**
 * t({ en, es, ca }) gives the text in the current language; with vars, {name} in it is replaced.
 * Any value works, not only strings: t({ en: <>…</>, es: <>…</>, ca: <>…</> })
 */
export function useT() {
  const lang = useLang();
  return useCallback(
    function t<T>(words: Words<T>, vars?: Record<string, string | number>): T {
      const value = words[lang];
      return (typeof value === "string" ? fill(value, vars) : value) as T;
    },
    [lang]
  );
}

export type Translate = ReturnType<typeof useT>;
