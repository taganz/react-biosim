import { Metadata } from "next";
import { aulaAlternates } from "@/components/aula/aulaRoutes";
import GrowthApp from "@/components/aula/GrowthApp";

export const metadata: Metadata = {
  title: "¿Cuántos caben? El crecimiento de las poblaciones",
  description:
    "Simulación del crecimiento de las poblaciones para Biología y Geología de la ESO: curva J, curva S y capacidad de carga, con actividades.",
  alternates: aulaAlternates("/aula/poblaciones"),
};

export default function PoblacionesPage() {
  return <GrowthApp />;
}
