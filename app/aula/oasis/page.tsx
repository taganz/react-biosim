import { Metadata } from "next";
import { aulaAlternates } from "@/components/aula/aulaRoutes";
import OasisApp from "@/components/aula/OasisApp";

export const metadata: Metadata = {
  title: "Desierto y oasis: ¿dónde hay vida?",
  description:
    "Simulación para Biología y Geología de la ESO: el agua como factor limitante, la distribución de los seres vivos, la fragmentación de los hábitats y la sequía, con actividades.",
  alternates: aulaAlternates("/aula/oasis"),
};

export default function OasisPage() {
  return <OasisApp />;
}
