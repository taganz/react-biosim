import { Metadata } from "next";
import AulaApp from "@/components/aula/AulaApp";
import { aulaAlternates } from "@/components/aula/aulaRoutes";

export const metadata: Metadata = {
  title: "Ecosistema virtual: plantes, herbívors i carnívors",
  description:
    "Simulació d'una cadena tròfica per a Biologia i Geologia de l'ESO: plantes, herbívors i carnívors, amb activitats.",
  alternates: aulaAlternates("/aula/ecosistema"),
};

export default function EcosistemaCaPage() {
  return <AulaApp lang="ca" />;
}
