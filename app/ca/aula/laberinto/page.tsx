import { Metadata } from "next";
import MazeApp from "@/components/aula/MazeApp";
import { aulaAlternates } from "@/components/aula/aulaRoutes";

export const metadata: Metadata = {
  title: "Pot l'evolució resoldre un laberint?",
  description:
    "Simulació d'evolució per a Biologia i Geologia de l'ESO: criatures que, generació rere generació, aprenen a sortir d'un laberint.",
  alternates: aulaAlternates("/aula/laberinto"),
};

export default function LaberintoCaPage() {
  return <MazeApp lang="ca" />;
}
