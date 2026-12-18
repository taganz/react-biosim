import { Metadata } from "next";
import { aulaAlternates } from "@/components/aula/aulaRoutes";
import MazeApp from "@/components/aula/MazeApp";

export const metadata: Metadata = {
  title: "Can evolution solve a maze?",
  description:
    "An evolution simulation for secondary-school biology: creatures that, generation after generation, learn to get out of a maze.",
  alternates: aulaAlternates("/aula/laberinto"),
};

export default function LaberintoEnPage() {
  return <MazeApp lang="en" />;
}
