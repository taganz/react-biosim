"use client";

import Link from "next/link";
import { AulaLangLinks, LANG_NAMES, LINK } from "./AulaUi";
import { AulaLang, AulaLangProvider, aulaHref, aulaPageLangs } from "./aulaLang";
import { AULA_THUMBNAILS, EXPERIMENTS } from "./experiments";

/*
/aula (and /en/aula, /ca/aula): the home of the classroom, a card for each experiment with its
thumbnail, name and sentence, in the format of the gallery (GalleryIndex). An experiment that is
not in the language of the page is shown too: its card says which language it opens in.
*/

const TEXT = {
  es: {
    back: "Ir al simulador",
    title: "Simuladores para el aula",
    intro: "Experimentos de biología para hacer en clase o por tu cuenta. Elige uno, haz tu predicción, ponlo en marcha y comprueba qué pasa. Cada uno trae sus actividades.",
  },
  en: {
    back: "Go to the simulator",
    title: "Classroom simulators",
    intro: "Biology experiments to do in class or on your own. Choose one, make your prediction, start it and see what happens. Each one comes with its activities.",
  },
  ca: {
    back: "Ves al simulador",
    title: "Simuladors per a l'aula",
    intro: "Experiments de biologia per fer a classe o pel teu compte. Tria'n un, fes la teva predicció, posa'l en marxa i comprova què passa. Cadascun porta les seves activitats.",
  },
};

export default function AulaHome({ lang = "es" }: { lang?: AulaLang }) {
  const t = TEXT[lang];
  return (
    <AulaLangProvider lang={lang}>
      <main lang={lang} className="min-h-screen bg-[#fafaf7] text-[#1a1a1a]">
        <header className="border-b border-[#ddd] bg-white">
          <div className="mx-auto max-w-6xl px-4 py-4">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
              <Link href="/" className={LINK}>← {t.back}</Link>
              <AulaLangLinks current="/aula" />
            </div>
            <h1 className="text-2xl font-bold">{t.title}</h1>
            <p className="mt-1 text-[#444]">{t.intro}</p>
          </div>
        </header>

        <ul className="mx-auto grid max-w-6xl gap-4 px-4 py-6 sm:grid-cols-2 lg:grid-cols-3">
          {EXPERIMENTS.map(({ path, label, summary, tags, thumbnail }) => {
            const langs = aulaPageLangs(path);
            const pageLang = langs.includes(lang) ? lang : langs[0];
            return (
              <li key={path}>
                <Link
                  href={aulaHref(path, pageLang)}
                  hrefLang={pageLang}
                  className="block h-full overflow-hidden rounded-lg no-underline border border-[#ddd] bg-white hover:border-[#2348c4] hover:shadow focus-visible:outline-2 focus-visible:outline-[#2348c4]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- a small static image, the same size for every card */}
                  <img
                    src={`${AULA_THUMBNAILS}/${thumbnail}`}
                    alt=""
                    className="aspect-square w-full bg-world object-cover"
                    loading="lazy"
                  />
                  <div className="p-4">
                    <h2 className="text-lg font-bold">{label[lang]}</h2>
                    <p className="mt-1 text-sm text-[#444]">{summary[lang]}</p>
                    <p className="mt-2 flex flex-wrap gap-1 text-xs">
                      {tags[lang].map((tag) => (
                        <span key={tag} className="rounded bg-[#eef1fb] px-2 py-0.5 text-[#2348c4]">{tag}</span>
                      ))}
                      {pageLang !== lang && (
                        <span lang={pageLang} className="rounded bg-[#fff6d6] px-2 py-0.5">🌐 {LANG_NAMES[pageLang]}</span>
                      )}
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </main>
    </AulaLangProvider>
  );
}
