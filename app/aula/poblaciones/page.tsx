import { Metadata } from "next";
import GrowthApp from "@/components/aula/GrowthApp";

export const metadata: Metadata = {
  title: "¿Cuántos caben? El crecimiento de las poblaciones",
  description:
    "Simulación del crecimiento de las poblaciones para Biología y Geología de la ESO: curva J, curva S y capacidad de carga, con actividades.",
  alternates: { languages: { en: "/en/aula/poblaciones" } },
};

export default function PoblacionesPage() {
  return <GrowthApp />;
}
