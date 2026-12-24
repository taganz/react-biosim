import { Metadata } from "next";
import { aulaAlternates } from "@/components/aula/aulaRoutes";
import GenesApp from "@/components/aula/GenesApp";

export const metadata: Metadata = {
  title: "De los genes al comportamiento",
  description:
    "Simulación para Biología y Geología de la ESO: escribe los genes de una criatura, mira su cerebro y pruébala en un reto.",
  alternates: aulaAlternates("/aula/genes"),
};

export default function GenesPage() {
  return <GenesApp />;
}
