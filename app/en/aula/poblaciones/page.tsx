import { Metadata } from "next";
import { aulaAlternates } from "@/components/aula/aulaRoutes";
import GrowthApp from "@/components/aula/GrowthApp";

export const metadata: Metadata = {
  title: "How many fit? Population growth",
  description:
    "A population growth simulation for secondary-school biology: J curve, S curve and carrying capacity, with activities.",
  alternates: aulaAlternates("/aula/poblaciones"),
};

export default function PoblacionesEnPage() {
  return <GrowthApp lang="en" />;
}
