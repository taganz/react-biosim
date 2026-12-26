import { Metadata } from "next";
import { aulaAlternates } from "@/components/aula/aulaRoutes";
import SpeciationApp from "@/components/aula/SpeciationApp";

export const metadata: Metadata = {
  title: "How is a species born?",
  description:
    "A speciation simulation for secondary-school biology: one species, a mountain that splits it, two environments and activities.",
  alternates: aulaAlternates("/aula/especies"),
};

export default function EspeciesEnPage() {
  return <SpeciationApp lang="en" />;
}
