import { Metadata } from "next";
import MazeApp from "@/components/aula/MazeApp";

export const metadata: Metadata = {
  title: "¿Puede la evolución resolver un laberinto?",
  description:
    "Simulación de evolución para Biología y Geología de la ESO: criaturas que, generación tras generación, aprenden a salir de un laberinto.",
  alternates: { languages: { en: "/en/aula/laberinto" } },
};

export default function LaberintoPage() {
  return <MazeApp />;
}
