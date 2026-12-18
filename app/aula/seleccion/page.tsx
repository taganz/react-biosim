import { Metadata } from "next";
import { aulaAlternates } from "@/components/aula/aulaRoutes";
import SelectionApp from "@/components/aula/SelectionApp";

export const metadata: Metadata = {
  title: "¿Quién sobrevive? La selección natural",
  description:
    "Simulación de la selección natural para Biología y Geología de la ESO: criaturas con genes al azar, una zona segura y actividades.",
  alternates: aulaAlternates("/aula/seleccion"),
};

export default function SeleccionPage() {
  return <SelectionApp />;
}
