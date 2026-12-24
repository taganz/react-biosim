import { Metadata } from "next";
import DriftApp from "@/components/aula/DriftApp";
import { aulaAlternates } from "@/components/aula/aulaRoutes";

export const metadata: Metadata = {
  title: "Atzar o selecció? La deriva genètica",
  description:
    "Simulació de la deriva genètica per a Biologia i Geologia de l'ESO: quatre colors, un sorteig o una zona segura, i activitats.",
  alternates: aulaAlternates("/aula/deriva"),
};

export default function DerivaCaPage() {
  return <DriftApp lang="ca" />;
}
