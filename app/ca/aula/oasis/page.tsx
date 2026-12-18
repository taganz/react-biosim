import { Metadata } from "next";
import OasisApp from "@/components/aula/OasisApp";
import { aulaAlternates } from "@/components/aula/aulaRoutes";

export const metadata: Metadata = {
  title: "Desert i oasis: on hi ha vida?",
  description:
    "Simulació per a Biologia i Geologia de l'ESO: l'aigua com a factor limitant, la distribució dels éssers vius, la fragmentació dels hàbitats i la sequera, amb activitats.",
  alternates: aulaAlternates("/aula/oasis"),
};

export default function OasisCaPage() {
  return <OasisApp lang="ca" />;
}
