import ControlBar from "@/components/simulation/controlbar/ControlBar";
import SimulationCanvas from "@/components/simulation/SimulationCanvas";
import OpenPendingSimulation from "@/components/simulation/OpenPendingSimulation";
import SimulationTabs from "@/components/simulation/SimulationTabs";
import LangSync from "@/components/i18n/LangSync";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Evolution Simulation in the Browser",
  description:
    'Evolution and natural selection simulation running in the browser. Inspired on the video "I programmed some creatures. They Evolved." (by David R. Miller).',
};

export default function Home() {
  return (
    <main className="bg-grey-dark text-white">
      <LangSync title={{
        en: "Evolution Simulation in the Browser",
        es: "Simulación de la evolución en el navegador",
        ca: "Simulació de l'evolució al navegador",
      }} />
      <ControlBar />
      <OpenPendingSimulation />

      <div className="min-h-screen">
        <div className="section-container py-5">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            {/* the world is sticky in two columns, so it never grows taller than the window,
                with its legend below */}
            <SimulationCanvas className="aspect-square w-full bg-grey-light lg:max-w-[calc(100vh-var(--control-bar-height)-2.5rem-var(--world-legend-height))]" />

            <div>
              <SimulationTabs />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
