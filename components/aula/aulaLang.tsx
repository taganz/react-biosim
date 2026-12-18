"use client";

import { createContext, ReactNode, useContext } from "react";
import type { AulaLang } from "./aulaRoutes";

/*
The language of the classroom pages. Each page exists three times: in Spanish under /aula, in English
under /en/aula and in Catalan under /ca/aula, with the same path after it. The language goes down through a context, so that the
shared pieces (option buttons, activities, links, charts) pick their own words.
*/

export { AULA_LANGS, aulaHref, aulaPageLangs } from "./aulaRoutes";
export type { AulaLang } from "./aulaRoutes";

const AulaLangContext = createContext<AulaLang>("es");

export function AulaLangProvider({ lang, children }: { lang: AulaLang; children: ReactNode }) {
  return <AulaLangContext.Provider value={lang}>{children}</AulaLangContext.Provider>;
}

export const useAulaLang = () => useContext(AulaLangContext);
