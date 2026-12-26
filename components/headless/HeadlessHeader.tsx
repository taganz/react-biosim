"use client";

import Link from "next/link";
import LangSelect from "@/components/i18n/LangSelect";
import LangSync from "@/components/i18n/LangSync";
import { useT } from "@/components/i18n/useLang";

const HELP_URL = "https://github.com/taganz/react-biosim/blob/main/docs/user/headless-launcher.md";

// The title and introduction of the launcher page, with the language selector
export default function HeadlessHeader() {
  const t = useT();
  return (
    <header className="flex flex-col gap-2">
      <LangSync title={{
        en: "Headless launcher · react-biosim",
        es: "Lanzador sin pantalla · react-biosim",
        ca: "Llançador sense pantalla · react-biosim",
      }} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-bold">
          {t({ en: "Headless launcher", es: "Lanzador sin pantalla", ca: "Llançador sense pantalla" })}
        </h1>
        <LangSelect />
      </div>
      <p className="max-w-3xl">
        {t({
          en: "Runs a simulation with several seeds at once, without drawing, as fast as this computer allows: the headless runner (npm run sim) in the browser. Each seed runs in its own thread until it reaches the target, stalls or uses up its generations. Keep this tab visible while it runs: browsers slow down hidden tabs. Then open any result in the",
          es: "Ejecuta una simulación con varias semillas a la vez, sin dibujar, tan rápido como permite este ordenador: el ejecutor sin pantalla (npm run sim) en el navegador. Cada semilla corre en su propio hilo hasta que alcanza el objetivo, se estanca o agota sus generaciones. Mantén esta pestaña visible mientras corre: los navegadores frenan las pestañas ocultas. Después abre cualquier resultado en el",
          ca: "Executa una simulació amb diverses llavors alhora, sense dibuixar, tan ràpid com permet aquest ordinador: l'executor sense pantalla (npm run sim) al navegador. Cada llavor corre en el seu propi fil fins que assoleix l'objectiu, s'estanca o esgota les seves generacions. Mantén aquesta pestanya visible mentre corre: els navegadors alenteixen les pestanyes amagades. Després obre qualsevol resultat al",
        })}{" "}
        <Link href="/" className="underline">
          {t({ en: "simulator", es: "simulador", ca: "simulador" })}
        </Link>{" "}
        {t({ en: "or download its files.", es: "o descarga sus archivos.", ca: "o baixa'n els fitxers." })}{" "}
        <a href={HELP_URL} target="_blank" rel="noopener" className="underline">
          {t({ en: "Help (in English)", es: "Ayuda (en inglés)", ca: "Ajuda (en anglès)" })}
        </a>
      </p>
    </header>
  );
}
