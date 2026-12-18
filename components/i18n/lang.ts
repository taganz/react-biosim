/*
The languages of the interface. Every text shown to the user is written in each of them, as a
Words object ({ en, es, ca }), so the compiler says when a translation is missing.
The engine (simulation/) keeps its own texts in English; the interface translates the ones it
shows by their key (the class name of a selection method, the value of an option…).
*/

export type Lang = "en" | "es" | "ca";

export const LANGS: readonly Lang[] = ["en", "es", "ca"];

/** the name of each language, in that language */
export const LANG_NAMES: Record<Lang, string> = { en: "English", es: "Español", ca: "Català" };

/** a text, or anything else, in every language */
export type Words<T = string> = Record<Lang, T>;

export const isLang = (value: unknown): value is Lang => LANGS.includes(value as Lang);

/** the language of the browser, if it is one of ours: Catalan, Spanish, or else English */
export function browserLang(languages: readonly string[]): Lang {
  for (const language of languages) {
    const code = language.toLowerCase().split("-")[0];
    if (isLang(code)) return code;
  }
  return "en";
}

/** replaces {name} in a text with vars.name */
export function fill(text: string, vars?: Record<string, string | number>): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

/** the number with the decimal mark of the language (a comma in Spanish and Catalan) */
export function formatNumber(lang: Lang, value: number, options?: Intl.NumberFormatOptions): string {
  return value.toLocaleString(lang, options);
}
