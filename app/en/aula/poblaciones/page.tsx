import { Metadata } from "next";
import GrowthApp from "@/components/aula/GrowthApp";

export const metadata: Metadata = {
  title: "How many fit? Population growth",
  description:
    "A population growth simulation for secondary-school biology: J curve, S curve and carrying capacity, with activities.",
  alternates: { languages: { es: "/aula/poblaciones" } },
};

export default function PoblacionesEnPage() {
  return <GrowthApp lang="en" />;
}
