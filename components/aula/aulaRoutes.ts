/*
The routes of the classroom pages in each language, without React, so that the metadata of the
pages (server code) can use them too. Each page has a Spanish route (/aula, /aula/seleccion…); the
English and Catalan ones put /en or /ca before it.
*/

export type AulaLang = "es" | "en" | "ca";

/** the languages of the classroom pages, in the order of the language links */
export const AULA_LANGS: AulaLang[] = ["es", "ca", "en"];

/** the route of a classroom page in a language, from its Spanish route ("/aula", "/aula/seleccion"…) */
export const aulaHref = (path: string, lang: AulaLang) => (lang === "es" ? path : `/${lang}${path}`);

/** the same page in each language, for the alternates of its metadata */
export const aulaAlternates = (path: string) => ({
  languages: Object.fromEntries(AULA_LANGS.map((lang) => [lang, aulaHref(path, lang)])),
});
