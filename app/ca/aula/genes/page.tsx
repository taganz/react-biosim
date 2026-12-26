import { Metadata } from "next";
import GenesApp from "@/components/aula/GenesApp";
import { aulaAlternates } from "@/components/aula/aulaRoutes";

export const metadata: Metadata = {
  title: "Dels gens al comportament",
  description:
    "Simulació per a Biologia i Geologia de l'ESO: escriu els gens d'una criatura, mira el seu cervell i posa-la a prova en un repte.",
  alternates: aulaAlternates("/aula/genes"),
};

export default function GenesCaPage() {
  return <GenesApp lang="ca" />;
}
