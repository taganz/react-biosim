import { Metadata } from "next";
import SelectionApp from "@/components/aula/SelectionApp";
import { aulaAlternates } from "@/components/aula/aulaRoutes";

export const metadata: Metadata = {
  title: "Qui sobreviu? La selecció natural",
  description:
    "Simulació de la selecció natural per a Biologia i Geologia de l'ESO: criatures amb gens a l'atzar, una zona segura i activitats.",
  alternates: aulaAlternates("/aula/seleccion"),
};

export default function SeleccionCaPage() {
  return <SelectionApp lang="ca" />;
}
