import { Metadata } from "next";
import CompetitionApp from "@/components/aula/CompetitionApp";
import { aulaAlternates } from "@/components/aula/aulaRoutes";

export const metadata: Metadata = {
  title: "Poden viure juntes? La competència",
  description:
    "Simulació de la competència entre dues espècies per a Biologia i Geologia de l'ESO: el mateix menjar o menjars diferents, l'exclusió competitiva i activitats.",
  alternates: aulaAlternates("/aula/competencia"),
};

export default function CompetenciaCaPage() {
  return <CompetitionApp lang="ca" />;
}
