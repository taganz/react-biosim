import { Metadata } from "next";
import GalleryIndex from "@/components/gallery/GalleryIndex";

export const metadata: Metadata = {
  title: "Galería de simulaciones",
  description: "Simulaciones de evolución ya probadas: qué quieren mostrar, cómo empiezan y cómo se desarrollan, listas para abrir en el simulador.",
};

export default function GaleriaPage() {
  return <GalleryIndex />;
}
