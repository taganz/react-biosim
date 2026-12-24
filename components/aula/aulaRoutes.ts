/*
The routes of the classroom pages in each language, without React, so that the metadata of the
pages (server code) can use them too. Each page has a Spanish route (/aula, the home; /aula/seleccion…); the
English and Catalan ones put /en or /ca before it.
*/

export type AulaLang = "es" | "en" | "ca";

/** the languages of the classroom pages, in the order of the language links */
export const AULA_LANGS: AulaLang[] = ["es", "ca", "en"];

/** the route of a classroom page in a language, from its Spanish route ("/aula", "/aula/seleccion"…) */
export const aulaHref = (path: string, lang: AulaLang) => (lang === "es" ? path : `/${lang}${path}`);

/** the pages that are not in every language yet, with the languages they are in */
const PAGE_LANGS: Record<string, AulaLang[]> = {
  "/aula/competencia": ["es", "en"],
  "/aula/especies": ["es", "en"],
  "/aula/deriva": ["es", "en"],
  "/aula/genes": ["es", "en"],
};

/** the languages a classroom page is in, by its Spanish route, in the order of the language links */
export const aulaPageLangs = (path: string): AulaLang[] =>
  AULA_LANGS.filter((lang) => (PAGE_LANGS[path] ?? AULA_LANGS).includes(lang));

/** the same page in each of its languages, for the alternates of its metadata */
export const aulaAlternates = (path: string) => ({
  languages: Object.fromEntries(aulaPageLangs(path).map((lang) => [lang, aulaHref(path, lang)])),
});
