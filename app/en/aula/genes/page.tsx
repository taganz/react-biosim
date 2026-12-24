import { Metadata } from "next";
import { aulaAlternates } from "@/components/aula/aulaRoutes";
import GenesApp from "@/components/aula/GenesApp";

export const metadata: Metadata = {
  title: "From genes to behaviour",
  description:
    "A simulation for secondary-school biology: write the genes of a creature, look at its brain and try it in a challenge.",
  alternates: aulaAlternates("/aula/genes"),
};

export default function GenesEnPage() {
  return <GenesApp lang="en" />;
}
