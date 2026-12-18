"use client";

import Link from "next/link";
import { ReactNode } from "react";
import { aulaHref, aulaPageLangs, useAulaLang } from "./aulaLang";

/*
Pieces shared by the classroom pages (/aula and its experiments), so that a student who has used
one knows how to use the others: the option buttons, the panels, the notes, the links between
the experiments (and to the other languages) and the box where the student writes, which is never saved.
*/

/** a group of options as a row of buttons; radio inputs underneath, for the keyboard and screen readers */
export function Segmented<T extends string>({ name, title, help, value, options, onChange }: {
  name: string; title: string; help?: string; value: T;
  options: { value: T; label: string }[]; onChange: (value: T) => void;
}) {
  return (
    <fieldset className="mb-4">
      <legend className="mb-1 font-bold">{title}</legend>
      {help && <p className="mb-2 text-sm text-[#555]">{help}</p>}
      <div className="flex overflow-hidden rounded-lg border border-[#9a9a9a]">
        {options.map((option) => (
          <label
            key={option.value}
            className={`flex min-h-11 flex-1 cursor-pointer items-center justify-center px-3 py-2 text-center select-none has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#2348c4]
              ${value === option.value ? "bg-[#2348c4] font-bold text-white" : "bg-white hover:bg-[#eef1fb]"}`}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Panel({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="mt-4 rounded-lg border border-[#ddd] bg-white p-4 first:mt-0">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold">{title}</h2>
        {aside}
      </div>
      {children}
    </div>
  );
}

const NOTE_STYLES = { info: "bg-[#eef1fb]", warning: "bg-[#fff6d6]", bad: "bg-[#fde8e8]", good: "bg-[#e3f4e3]" };

export function Note({ kind = "info", children }: { kind?: keyof typeof NOTE_STYLES; children: ReactNode }) {
  return <p className={`rounded px-3 py-2 text-sm ${NOTE_STYLES[kind]}`}>{children}</p>;
}

export const BUTTON_PRIMARY =
  "min-h-11 rounded-lg bg-[#1f8a1f] px-5 py-2 text-lg font-bold text-white hover:bg-[#176b17] disabled:opacity-50";
export const BUTTON_SECONDARY =
  "min-h-11 rounded-lg border border-[#9a9a9a] bg-white px-5 py-2 text-lg hover:bg-[#f0f0f0] disabled:opacity-50";

/** the classroom experiments, by their Spanish route, in the order of the links */
const EXPERIMENTS = [
  { path: "/aula", label: { es: "Ecosistema", en: "Ecosystem", ca: "Ecosistema" } },
  { path: "/aula/poblaciones", label: { es: "¿Cuántos caben?", en: "How many fit?", ca: "Quants n'hi caben?" } },
  { path: "/aula/oasis", label: { es: "Desierto y oasis", en: "Desert and oases", ca: "Desert i oasis" } },
  { path: "/aula/competencia", label: { es: "¿Pueden vivir juntas?", en: "Can they live together?", ca: "Poden viure juntes?" } },
  { path: "/aula/seleccion", label: { es: "¿Quién sobrevive?", en: "Who survives?", ca: "Qui sobreviu?" } },
  { path: "/aula/laberinto", label: { es: "El laberinto", en: "The maze", ca: "El laberint" } },
  { path: "/aula/especies", label: { es: "¿Cómo nace una especie?", en: "How is a species born?", ca: "Com neix una espècie?" } },
  { path: "/aula/deriva", label: { es: "¿Azar o selección?", en: "Chance or selection?", ca: "Atzar o selecció?" } },
  { path: "/aula/genes", label: { es: "Genes y conducta", en: "Genes and behaviour", ca: "Gens i conducta" } },
];

const LINK = "text-[#2348c4] underline hover:no-underline";

const LANG_LINKS = { es: "Español", en: "English", ca: "Català" };
const NAV_LABEL = { es: "Experimentos", en: "Experiments", ca: "Experiments" };
const LANGS_LABEL = { es: "Idiomas", en: "Languages", ca: "Idiomes" };

/** the links between the experiments, at the top of each page, and the same page in the other languages */
export function AulaNav({ current }: { current: string }) {
  const lang = useAulaLang();
  const others = aulaPageLangs(current).filter((code) => code !== lang);
  return (
    <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
      <nav aria-label={NAV_LABEL[lang]} className="flex flex-wrap gap-x-4 gap-y-1">
        {EXPERIMENTS.filter(({ path }) => aulaPageLangs(path).includes(lang)).map(({ path, label }) =>
          path === current
            ? <span key={path} aria-current="page" className="font-bold">{label[lang]}</span>
            : <Link key={path} href={aulaHref(path, lang)} className={LINK}>{label[lang]}</Link>,
        )}
      </nav>
      <nav aria-label={LANGS_LABEL[lang]} className="flex flex-wrap gap-x-3">
        <span aria-hidden>🌐</span>
        {others.map((code) => (
          <Link key={code} href={aulaHref(current, code)} hrefLang={code} lang={code} className={LINK}>
            {LANG_LINKS[code]}
          </Link>
        ))}
      </nav>
    </div>
  );
}

const ACTIVITY_TEXT = {
  label: { es: "Tu predicción y lo que has visto", en: "Your prediction and what you saw", ca: "La teva predicció i el que has vist" },
  placeholder: {
    es: "Antes: qué crees que pasará. Después: qué ha pasado.",
    en: "Before: what you think will happen. After: what happened.",
    ca: "Abans: què creus que passarà. Després: què ha passat.",
  },
};

/** an activity of the guide: what to do, the questions, and a box to write in that is never saved */
export function Activity({ number, title, children, questions }: {
  number: number; title: string; children: ReactNode; questions: ReactNode[];
}) {
  const lang = useAulaLang();
  return (
    <li className="rounded-lg border border-[#ddd] bg-white p-4">
      <h3 className="font-bold">{number}. {title}</h3>
      <div className="mt-1">{children}</div>
      <ul className="mt-2 list-disc pl-5 text-[#333]">
        {questions.map((question, index) => <li key={index}>{question}</li>)}
      </ul>
      <label className="mt-3 block text-sm">
        <span className="font-bold">{ACTIVITY_TEXT.label[lang]}</span>
        <textarea
          rows={3}
          className="mt-1 block w-full rounded border border-[#9a9a9a] p-2 text-base"
          placeholder={ACTIVITY_TEXT.placeholder[lang]}
        />
      </label>
    </li>
  );
}
