import { Metadata } from "next";
import AulaHome from "@/components/aula/AulaHome";
import { aulaAlternates } from "@/components/aula/aulaRoutes";

export const metadata: Metadata = {
  title: "Simuladors de biologia per a l'aula",
  description:
    "Simulacions per a Biologia i Geologia de l'ESO, amb activitats: ecosistemes, poblacions, selecció natural, especiació i genètica.",
  alternates: aulaAlternates("/aula"),
};

export default function AulaCaPage() {
  return <AulaHome lang="ca" />;
}
