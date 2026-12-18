"use client";

import Tab from "@/components/global/tabs/Tab";
import TabList from "@/components/global/tabs/TabList";
import TabPanel from "@/components/global/tabs/TabPanel";
import Tabs from "@/components/global/tabs/Tabs";
import FilesPanel from "@/components/simulation/tabs/files/FilesPanel";
import ScenarioPanel from "@/components/simulation/tabs/scenario/ScenarioPanel";
import SimulationPanel from "@/components/simulation/tabs/simulation/SimulationPanel";
import PopulationPanel from "@/components/simulation/tabs/population/PopulationPanel";
import LabPanel from "@/components/simulation/tabs/lab/LabPanel";
import { LAB_TAB_INDEX, POPULATION_TAB_INDEX } from "@/components/simulation/tabs/lab/labTab";
import AboutPanel from "./AboutPanel";
import { useT } from "@/components/i18n/useLang";

// The panels beside the world, with their names in the chosen language
export default function SimulationTabs() {
  const t = useT();
  return (
    <Tabs>
      <TabList label={t({ en: "Simulation panels", es: "Paneles de la simulación", ca: "Panells de la simulació" })}>
        <Tab index={0}>{t({ en: "Files", es: "Archivos", ca: "Fitxers" })}</Tab>
        <Tab index={1}>{t({ en: "Scenario", es: "Escenario", ca: "Escenari" })}</Tab>
        <Tab index={2}>{t({ en: "Simulation", es: "Simulación", ca: "Simulació" })}</Tab>
        <Tab index={POPULATION_TAB_INDEX}>{t({ en: "Population", es: "Población", ca: "Població" })}</Tab>
        <Tab index={LAB_TAB_INDEX}>{t({ en: "Lab", es: "Laboratorio", ca: "Laboratori" })}</Tab>
        <Tab index={5}>{t({ en: "About", es: "Acerca de", ca: "Quant a" })}</Tab>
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
        <AboutPanel />
      </TabPanel>
    </Tabs>
  );
}
