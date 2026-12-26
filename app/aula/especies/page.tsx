import { Metadata } from "next";
import { aulaAlternates } from "@/components/aula/aulaRoutes";
import SpeciationApp from "@/components/aula/SpeciationApp";

export const metadata: Metadata = {
  title: "¿Cómo nace una especie?",
  description:
    "Simulación de la especiación para Biología y Geología de la ESO: una especie, una montaña que la separa, dos ambientes y actividades.",
  alternates: aulaAlternates("/aula/especies"),
};

export default function EspeciesPage() {
  return <SpeciationApp />;
}
