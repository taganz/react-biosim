import { Metadata } from "next";
import { aulaAlternates } from "@/components/aula/aulaRoutes";
import DriftApp from "@/components/aula/DriftApp";

export const metadata: Metadata = {
  title: "Chance or selection? Genetic drift",
  description:
    "A genetic drift simulation for secondary-school biology: four colours, a random draw or a safe zone, and activities.",
  alternates: aulaAlternates("/aula/deriva"),
};

export default function DerivaEnPage() {
  return <DriftApp lang="en" />;
}
