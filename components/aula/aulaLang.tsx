"use client";

import { createContext, ReactNode, useContext } from "react";

/*
The language of the classroom pages. Each page exists twice: in Spanish under /aula and in English
under /en/aula, with the same path after it. The language goes down through a context, so that the
shared pieces (option buttons, activities, links, charts) pick their own words.
*/

export type AulaLang = "es" | "en";

const AulaLangContext = createContext<AulaLang>("es");

export function AulaLangProvider({ lang, children }: { lang: AulaLang; children: ReactNode }) {
  return <AulaLangContext.Provider value={lang}>{children}</AulaLangContext.Provider>;
}

export const useAulaLang = () => useContext(AulaLangContext);

/** the route of a classroom page in a language, from its Spanish route ("/aula", "/aula/seleccion"…) */
export const aulaHref = (path: string, lang: AulaLang) => (lang === "en" ? `/en${path}` : path);
