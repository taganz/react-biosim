import { Metadata } from "next";
import SpeciationApp from "@/components/aula/SpeciationApp";
import { aulaAlternates } from "@/components/aula/aulaRoutes";

export const metadata: Metadata = {
  title: "Com neix una espècie?",
  description:
    "Simulació de l'especiació per a Biologia i Geologia de l'ESO: una espècie, una muntanya que la separa, dos ambients i activitats.",
  alternates: aulaAlternates("/aula/especies"),
};

export default function EspeciesCaPage() {
  return <SpeciationApp lang="ca" />;
}
