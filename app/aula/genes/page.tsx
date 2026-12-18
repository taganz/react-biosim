import { Metadata } from "next";
import GenesApp from "@/components/aula/GenesApp";

export const metadata: Metadata = {
  title: "De los genes al comportamiento",
  description:
    "Simulación para Biología y Geología de la ESO: escribe los genes de una criatura, mira su cerebro y pruébala en un reto.",
  alternates: { languages: { en: "/en/aula/genes" } },
};

export default function GenesPage() {
  return <GenesApp />;
}
