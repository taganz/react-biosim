import { Metadata } from "next";
import AulaApp from "@/components/aula/AulaApp";

export const metadata: Metadata = {
  title: "Ecosistema virtual: plantas, herbívoros y carnívoros",
  description:
    "Simulación de una cadena trófica para Biología y Geología de la ESO: plantas, herbívoros y carnívoros, con actividades.",
  alternates: { languages: { en: "/en/aula" } },
};

export default function AulaPage() {
  return <AulaApp />;
}
