import { Metadata } from "next";
import CompetitionApp from "@/components/aula/CompetitionApp";

export const metadata: Metadata = {
  title: "¿Pueden vivir juntas? La competencia",
  description:
    "Simulación de la competencia entre dos especies para Biología y Geología de la ESO: la misma comida o comidas distintas, la exclusión competitiva y actividades.",
  alternates: { languages: { en: "/en/aula/competencia" } },
};

export default function CompetenciaPage() {
  return <CompetitionApp />;
}
