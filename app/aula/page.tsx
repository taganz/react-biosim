import { Metadata } from "next";
import AulaHome from "@/components/aula/AulaHome";
import { aulaAlternates } from "@/components/aula/aulaRoutes";

export const metadata: Metadata = {
  title: "Simuladores de biología para el aula",
  description:
    "Simulaciones para Biología y Geología de la ESO, con actividades: ecosistemas, poblaciones, selección natural, especiación y genética.",
  alternates: aulaAlternates("/aula"),
};

export default function AulaPage() {
  return <AulaHome />;
}
