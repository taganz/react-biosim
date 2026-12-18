import { Metadata } from "next";
import SpeciationApp from "@/components/aula/SpeciationApp";

export const metadata: Metadata = {
  title: "How is a species born?",
  description:
    "A speciation simulation for secondary-school biology: one species, a mountain that splits it, two environments and activities.",
  alternates: { languages: { es: "/aula/especies" } },
};

export default function EspeciesEnPage() {
  return <SpeciationApp lang="en" />;
}
