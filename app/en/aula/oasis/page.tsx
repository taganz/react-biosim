import { Metadata } from "next";
import OasisApp from "@/components/aula/OasisApp";

export const metadata: Metadata = {
  title: "Desert and oases: where is there life?",
  description:
    "A simulation for secondary-school biology: water as a limiting factor, where living things live, habitat fragmentation and drought, with activities.",
  alternates: { languages: { es: "/aula/oasis" } },
};

export default function OasisEnPage() {
  return <OasisApp lang="en" />;
}
