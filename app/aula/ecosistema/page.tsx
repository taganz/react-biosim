import { Metadata } from "next";
import { aulaAlternates } from "@/components/aula/aulaRoutes";
import AulaApp from "@/components/aula/AulaApp";

export const metadata: Metadata = {
  title: "Ecosistema virtual: plantas, herbívoros y carnívoros",
  description:
    "Simulación de una cadena trófica para Biología y Geología de la ESO: plantas, herbívoros y carnívoros, con actividades.",
  alternates: aulaAlternates("/aula/ecosistema"),
};

export default function EcosistemaPage() {
  return <AulaApp />;
}
