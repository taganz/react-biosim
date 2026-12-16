import { Metadata } from "next";
import SelectionApp from "@/components/aula/SelectionApp";

export const metadata: Metadata = {
  title: "¿Quién sobrevive? La selección natural",
  description:
    "Simulación de la selección natural para Biología y Geología de la ESO: criaturas con genes al azar, una zona segura y actividades.",
  alternates: { languages: { en: "/en/aula/seleccion" } },
};

export default function SeleccionPage() {
  return <SelectionApp />;
}
