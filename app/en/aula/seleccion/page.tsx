import { Metadata } from "next";
import SelectionApp from "@/components/aula/SelectionApp";

export const metadata: Metadata = {
  title: "Who survives? Natural selection",
  description:
    "A natural selection simulation for secondary-school biology: creatures with random genes, a safe zone and activities.",
  alternates: { languages: { es: "/aula/seleccion" } },
};

export default function SeleccionEnPage() {
  return <SelectionApp lang="en" />;
}
