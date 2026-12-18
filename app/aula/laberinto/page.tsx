import { Metadata } from "next";
import { aulaAlternates } from "@/components/aula/aulaRoutes";
import MazeApp from "@/components/aula/MazeApp";

export const metadata: Metadata = {
  title: "¿Puede la evolución resolver un laberinto?",
  description:
    "Simulación de evolución para Biología y Geología de la ESO: criaturas que, generación tras generación, aprenden a salir de un laberinto.",
  alternates: aulaAlternates("/aula/laberinto"),
};

export default function LaberintoPage() {
  return <MazeApp />;
}
