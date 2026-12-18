import { Metadata } from "next";
import GrowthApp from "@/components/aula/GrowthApp";
import { aulaAlternates } from "@/components/aula/aulaRoutes";

export const metadata: Metadata = {
  title: "Quants n'hi caben? El creixement de les poblacions",
  description:
    "Simulació del creixement de les poblacions per a Biologia i Geologia de l'ESO: corba J, corba S i capacitat de càrrega, amb activitats.",
  alternates: aulaAlternates("/aula/poblaciones"),
};

export default function PoblacionesCaPage() {
  return <GrowthApp lang="ca" />;
}
