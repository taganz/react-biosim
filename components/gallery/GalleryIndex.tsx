import Link from "next/link";
import { GALLERY, galleryFolder } from "@/simulation/gallery/catalog";

/*
/galeria: a card for each simulation of the catalog, with its thumbnail, title and sentence. Each
card leads to the page of the simulation (GalleryViewer).
*/

export default function GalleryIndex() {
  return (
    <main lang="es" className="min-h-screen bg-[#fafaf7] text-[#1a1a1a]">
      <header className="border-b border-[#ddd] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-4">
          <nav className="mb-2 text-sm">
            <Link href="/" className="text-[#2348c4] underline hover:no-underline">← Volver al simulador</Link>
          </nav>
          <h1 className="text-2xl font-bold">Galería de simulaciones</h1>
          <p className="mt-1 text-[#444]">
            Simulaciones ya probadas, para ver qué puede pasar en un mundo de criaturas que evolucionan. Abre una para
            ver cómo se desarrolla y, si te interesa, cárgala en el simulador para seguir trabajando con ella.
          </p>
        </div>
      </header>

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
                <h2 className="text-lg font-bold">{entry.title}</h2>
                <p className="mt-1 text-sm text-[#444]">{entry.summary}</p>
                <p className="mt-2 flex flex-wrap gap-1 text-xs">
                  {entry.tags.map((tag) => (
                    <span key={tag} className="rounded bg-[#eef1fb] px-2 py-0.5 text-[#2348c4]">{tag}</span>
                  ))}
                  {entry.provisional && <span className="rounded bg-[#fff6d6] px-2 py-0.5">provisional</span>}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
