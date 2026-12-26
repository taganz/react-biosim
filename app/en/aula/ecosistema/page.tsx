import { Metadata } from "next";
import { aulaAlternates } from "@/components/aula/aulaRoutes";
import AulaApp from "@/components/aula/AulaApp";

export const metadata: Metadata = {
  title: "Virtual ecosystem: plants, herbivores and carnivores",
  description:
    "A food chain simulation for secondary-school biology: plants, herbivores and carnivores, with activities.",
  alternates: aulaAlternates("/aula/ecosistema"),
};

export default function EcosistemaEnPage() {
  return <AulaApp lang="en" />;
}
