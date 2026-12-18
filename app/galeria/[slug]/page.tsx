import { readFile } from "node:fs/promises";
import path from "node:path";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import GalleryViewer from "@/components/gallery/GalleryViewer";
import { GALLERY, galleryEntry } from "@/simulation/gallery/catalog";
import { describeSimulationTexts } from "@/simulation/gallery/describeSimulation";

type Params = { params: Promise<{ slug: string }> };

// one static page per simulation of the catalog, built with the app
export const dynamicParams = false;

export function generateStaticParams() {
  return GALLERY.map((entry) => ({ slug: entry.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const entry = galleryEntry((await params).slug);
  // the page is built once, so its metadata are in Spanish; the page itself follows the chosen language
  return entry ? { title: `${entry.title.es} · Galería de simulaciones`, description: entry.summary.es } : {};
}

export default async function GaleriaSimulationPage({ params }: Params) {
  const entry = galleryEntry((await params).slug);
  if (!entry) notFound();
  // the initial conditions come from the file of the first stage, read when the page is built, in each language
  const file = path.join(process.cwd(), "public", "galeria", entry.slug, entry.stages[0].file);
  const conditions = describeSimulationTexts(JSON.parse(await readFile(file, "utf8")));
  return <GalleryViewer entry={entry} conditions={conditions} />;
}
