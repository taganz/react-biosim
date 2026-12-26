"use client";

import Link from "next/link";
import { GALLERY, galleryFolder } from "@/simulation/gallery/catalog";
import { useLang, useT } from "@/components/i18n/useLang";
import GalleryHeader from "./GalleryHeader";

/*
/galeria: a card for each simulation of the catalog, with its thumbnail, title and sentence. Each
card leads to the page of the simulation (GalleryViewer). It follows the language of the app.
*/

export default function GalleryIndex() {
  const t = useT();
  const lang = useLang();
  return (
    <main lang={lang} className="min-h-screen bg-[#fafaf7] text-[#1a1a1a]">
      <GalleryHeader
        back={{ href: "/", label: t({ en: "Back to the simulator", es: "Volver al simulador", ca: "Torna al simulador" }) }}
        title={t({ en: "Simulation gallery", es: "Galería de simulaciones", ca: "Galeria de simulacions" })}
        tabTitle={{ en: "Simulation gallery", es: "Galería de simulaciones", ca: "Galeria de simulacions" }}
      >
        <p className="mt-1 text-[#444]">
          {t({
            en: "Simulations that have been tried, to see what can happen in a world of evolving creatures. Open one to see how it develops and, if you like, load it in the simulator to go on working with it.",
            es: "Simulaciones ya probadas, para ver qué puede pasar en un mundo de criaturas que evolucionan. Abre una para ver cómo se desarrolla y, si te interesa, cárgala en el simulador para seguir trabajando con ella.",
            ca: "Simulacions ja provades, per veure què pot passar en un món de criatures que evolucionen. Obre'n una per veure com es desenvolupa i, si t'interessa, carrega-la al simulador per continuar-hi treballant.",
          })}
        </p>
      </GalleryHeader>

      <ul className="mx-auto grid max-w-6xl gap-4 px-4 py-6 sm:grid-cols-2 lg:grid-cols-3">
        {GALLERY.map((entry) => (
          <li key={entry.slug}>
            <Link
              href={`/galeria/${entry.slug}`}
              className="block h-full overflow-hidden rounded-lg no-underline border border-[#ddd] bg-white hover:border-[#2348c4] hover:shadow focus-visible:outline-2 focus-visible:outline-[#2348c4]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- a small static image, the same size for every card */}
              <img
                src={`${galleryFolder(entry.slug)}/${entry.thumbnail}`}
                alt=""
                className="aspect-square w-full bg-world object-cover [image-rendering:pixelated]"
                loading="lazy"
              />
              <div className="p-4">
                <h2 className="text-lg font-bold">{entry.title[lang]}</h2>
                <p className="mt-1 text-sm text-[#444]">{entry.summary[lang]}</p>
                <p className="mt-2 flex flex-wrap gap-1 text-xs">
                  {entry.tags[lang].map((tag) => (
                    <span key={tag} className="rounded bg-[#eef1fb] px-2 py-0.5 text-[#2348c4]">{tag}</span>
                  ))}
                  {entry.provisional && <span className="rounded bg-[#fff6d6] px-2 py-0.5">{t({ en: "provisional", es: "provisional", ca: "provisional" })}</span>}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
