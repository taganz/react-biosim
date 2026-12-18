import Link from "next/link";
import Tab from "@/components/global/tabs/Tab";
import TabList from "@/components/global/tabs/TabList";
import TabPanel from "@/components/global/tabs/TabPanel";
import Tabs from "@/components/global/tabs/Tabs";
import ControlBar from "@/components/simulation/controlbar/ControlBar";
import SimulationCanvas from "@/components/simulation/SimulationCanvas";
import OpenPendingSimulation from "@/components/simulation/OpenPendingSimulation";
import FilesPanel from "@/components/simulation/tabs/files/FilesPanel";
import ScenarioPanel from "@/components/simulation/tabs/scenario/ScenarioPanel";
import SimulationPanel from "@/components/simulation/tabs/simulation/SimulationPanel";
import PopulationPanel from "@/components/simulation/tabs/population/PopulationPanel";
import LabPanel from "@/components/simulation/tabs/lab/LabPanel";
import { LAB_TAB_INDEX, POPULATION_TAB_INDEX } from "@/components/simulation/tabs/lab/labTab";
import { Metadata } from "next";
import { APP_VERSION, CHANGELOG_URL } from "@/simulation/appVersion";

export const metadata: Metadata = {
  title: "Evolution Simulation in the Browser",
  description:
    'Evolution and natural selection simulation running in the browser. Inspired on the video "I programmed some creatures. They Evolved." (by David R. Miller).',
};

export default function Home() {
  return (
    <main className="bg-grey-dark text-white">
      <ControlBar />
      <OpenPendingSimulation />

      <div className="min-h-screen">
        <div className="section-container py-5">
          <div className="grid gap-8 lg:grid-cols-2">
            {/* the world is sticky in two columns, so it never grows taller than the window,
                with its legend below */}
            <SimulationCanvas className="aspect-square w-full bg-grey-light lg:max-w-[calc(100vh-var(--control-bar-height)-2.5rem-var(--world-legend-height))]" />

            <div>
              <Tabs>
                <TabList label="Simulation panels">
                  <Tab index={0}>Files</Tab>
                  <Tab index={1}>Scenario</Tab>
                  <Tab index={2}>Simulation</Tab>
                  <Tab index={POPULATION_TAB_INDEX}>Population</Tab>
                  <Tab index={LAB_TAB_INDEX}>Lab</Tab>
                  <Tab index={5}>About</Tab>
                </TabList>

                <TabPanel index={0}>
                  <FilesPanel />
                </TabPanel>

                <TabPanel index={1}>
                  <ScenarioPanel />
                </TabPanel>

                <TabPanel index={2}>
                  <SimulationPanel />
                </TabPanel>

                <TabPanel index={POPULATION_TAB_INDEX}>
                  <PopulationPanel />
                </TabPanel>

                <TabPanel index={LAB_TAB_INDEX}>
                  <LabPanel />
                </TabPanel>

                <TabPanel index={5}>
                  <p>
                      This is an environment to create <b>evolutionary simulations</b> inspired in the great video&nbsp;
                      <a
                    href="https://www.youtube.com/watch?v=N3tRFayqVtk"
                    target="_blank"
                  >
                    &apos;I programmed some creatures. They Evolved&apos;
                  </a>
                  , by davidrandallmiller.
                  </p>
                  <br/>
                  <p>
                    Version {APP_VERSION} (
                    <a href={CHANGELOG_URL} target="_blank" rel="noopener" className="underline">changelog</a>
                    ). Saved files and exported species record it.
                  </p>
                  <br/>
                  <p>How to use:</p>
                  <ul className="list-disc pl-6">
                    <li>Start by loading one of the demo scenarios based on the video in the &apos;Files&apos;&nbsp;panel.</li>
                    <li>Adjust simulation speed and restart in the control bar at the top. Keyboard: Space plays or pauses, R restarts.</li>
                    <li>See fitness evolution in &apos;Simulation&apos;&nbsp;panel.</li>
                    <li>Modify scenario parameters in &apos;Scenario&apos;&nbsp;panel, and run options such as the seed in &apos;Simulation&apos;&nbsp;panel.</li>
                    <li>Edit the map in &apos;Scenario&apos;&nbsp;panel.</li>
                    <li>Create a gif or save an image of current generation in &apos;Files&apos;&nbsp;panel.</li>
                    <li>Save a copy of current simulation to a file and load it again in &apos;Files&apos;&nbsp;panel.</li>
                  </ul>
                  <br/>
                  <p>Other pages:</p>
                  <ul className="list-disc pl-6">
                    <li>
                      <a href="/log-analysis.html" target="_blank" rel="noopener" className="underline">Log analysis</a>
                      : charts from the log file of a run (Simulation panel).
                    </li>
                    <li>
                      <a href="/headless" target="_blank" rel="noopener" className="underline">Headless launcher</a>
                      : runs several seeds of a simulation at once, without drawing, until a target or a limit.
                    </li>
                    <li>
                      <Link href="/galeria" className="underline">Galería</Link>
                      : tested simulations, with what they show and how they develop, ready to open here.
                    </li>
                    <li>
                      <a href="/aula" target="_blank" rel="noopener" className="underline">Aula</a>
                      : classroom pages with guided biology experiments.
                    </li>
                  </ul>
                  <br/>
                  Source code:&nbsp;{" "}
                  <a
                    href="https://github.com/taganz/react-biosim"
                    target="_blank"
                  >
                    https://github.com/taganz/react-biosim
                  </a>
                  , by taganz. Feel free to leave your comments in the discussion section. 
                  <br/>
                  <br></br>This is a fork from the original port to react and typescript by carlo697:{" "}
                  <a
                    href="https://github.com/carlo697/react-biosim"
                    target="_blank"
                  >
                    https://github.com/carlo697/react-biosim
                  </a>
                  . Thanks to Carlos
                  <br/>
                </TabPanel>
              </Tabs>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
