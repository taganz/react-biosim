import { Metadata } from "next";
import DriftApp from "@/components/aula/DriftApp";

export const metadata: Metadata = {
  title: "¿Azar o selección? La deriva genética",
  description:
    "Simulación de la deriva genética para Biología y Geología de la ESO: cuatro colores, un sorteo o una zona segura, y actividades.",
  alternates: { languages: { en: "/en/aula/deriva" } },
};

export default function DerivaPage() {
  return <DriftApp />;
}
