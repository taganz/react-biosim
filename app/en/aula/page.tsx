import { Metadata } from "next";
import AulaHome from "@/components/aula/AulaHome";
import { aulaAlternates } from "@/components/aula/aulaRoutes";

export const metadata: Metadata = {
  title: "Biology simulators for the classroom",
  description:
    "Simulations for secondary-school biology, with activities: ecosystems, populations, natural selection, speciation and genetics.",
  alternates: aulaAlternates("/aula"),
};

export default function AulaEnPage() {
  return <AulaHome lang="en" />;
}
