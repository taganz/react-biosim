import { Metadata } from "next";
import { aulaAlternates } from "@/components/aula/aulaRoutes";
import CompetitionApp from "@/components/aula/CompetitionApp";

export const metadata: Metadata = {
  title: "¿Pueden vivir juntas? La competencia",
  description:
    "Simulación de la competencia entre dos especies para Biología y Geología de la ESO: la misma comida o comidas distintas, la exclusión competitiva y actividades.",
  alternates: aulaAlternates("/aula/competencia"),
};

export default function CompetenciaPage() {
  return <CompetitionApp />;
}
