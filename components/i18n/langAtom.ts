import { atom } from "jotai";
import { Lang } from "./lang";

/** the language of the simulator and the gallery; LangSync reads and saves it in the browser */
export const langAtom = atom<Lang>("en");

export const LANG_STORAGE_KEY = "biosim-lang";
