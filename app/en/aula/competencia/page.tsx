import { Metadata } from "next";
import { aulaAlternates } from "@/components/aula/aulaRoutes";
import CompetitionApp from "@/components/aula/CompetitionApp";

export const metadata: Metadata = {
  title: "Can they live together? Competition",
  description:
    "A simulation of competition between two species for secondary-school biology: the same food or different food, competitive exclusion, and activities.",
  alternates: aulaAlternates("/aula/competencia"),
};

export default function CompetenciaEnPage() {
  return <CompetitionApp lang="en" />;
}
