"use client";

import Link from "next/link";
import { APP_VERSION, CHANGELOG_URL } from "@/simulation/appVersion";
import { useLang, useT } from "@/components/i18n/useLang";

const AULA_HREF = { en: "/en/aula", es: "/aula", ca: "/ca/aula" } as const;

// The About tab
export default function AboutPanel() {
  const t = useT();
  const lang = useLang();
  return (
    <>
      <p>
        {t({
          en: "This is an environment to create evolutionary simulations inspired in the great video",
          es: "Este es un entorno para crear simulaciones evolutivas inspirado en el gran vídeo",
          ca: "Aquest és un entorn per crear simulacions evolutives inspirat en el gran vídeo",
        })}{" "}
        <a href="https://www.youtube.com/watch?v=N3tRFayqVtk" target="_blank">
          &apos;I programmed some creatures. They Evolved&apos;
        </a>
        {t({ en: ", by davidrandallmiller.", es: ", de davidrandallmiller.", ca: ", de davidrandallmiller." })}
      </p>
      <br />
      <p>
        {t({ en: "Version {version}", es: "Versión {version}", ca: "Versió {version}" }, { version: APP_VERSION })} (
        <a href={CHANGELOG_URL} target="_blank" rel="noopener" className="underline">
          {t({ en: "changelog", es: "registro de cambios", ca: "registre de canvis" })}
        </a>
        ).{" "}
        {t({
          en: "Saved files and exported species record it.",
          es: "Los archivos guardados y las especies exportadas la registran.",
          ca: "Els fitxers desats i les espècies exportades la registren.",
        })}
      </p>
      <br />
      <p>{t({ en: "How to use:", es: "Cómo se usa:", ca: "Com es fa servir:" })}</p>
      <ul className="list-disc pl-6">
        <li>
          {t({
            en: "Start by loading one of the demo scenarios based on the video in the 'Files' panel.",
            es: "Empieza cargando uno de los escenarios de demostración basados en el vídeo en el panel 'Archivos'.",
            ca: "Comença carregant un dels escenaris de demostració basats en el vídeo al panell 'Fitxers'.",
          })}
        </li>
        <li>
          {t({
            en: "Adjust simulation speed and restart in the control bar at the top. Keyboard: Space plays or pauses, R restarts.",
            es: "Ajusta la velocidad de la simulación y reinicia en la barra de control de arriba. Teclado: Espacio reproduce o pausa, R reinicia.",
            ca: "Ajusta la velocitat de la simulació i reinicia a la barra de control de dalt. Teclat: Espai reprodueix o posa en pausa, R reinicia.",
          })}
        </li>
        <li>
          {t({
            en: "See fitness evolution in the 'Simulation' panel.",
            es: "Mira la evolución de la aptitud en el panel 'Simulación'.",
            ca: "Mira l'evolució de l'aptitud al panell 'Simulació'.",
          })}
        </li>
        <li>
          {t({
            en: "Modify scenario parameters in the 'Scenario' panel, and run options such as the seed in the 'Simulation' panel.",
            es: "Modifica los parámetros del escenario en el panel 'Escenario', y opciones de ejecución como la semilla en el panel 'Simulación'.",
            ca: "Modifica els paràmetres de l'escenari al panell 'Escenari', i opcions d'execució com la llavor al panell 'Simulació'.",
          })}
        </li>
        <li>
          {t({
            en: "Edit the map in the 'Scenario' panel.",
            es: "Edita el mapa en el panel 'Escenario'.",
            ca: "Edita el mapa al panell 'Escenari'.",
          })}
        </li>
        <li>
          {t({
            en: "Create a gif or save an image of the current generation in the 'Files' panel.",
            es: "Crea un gif o guarda una imagen de la generación actual en el panel 'Archivos'.",
            ca: "Crea un gif o desa una imatge de la generació actual al panell 'Fitxers'.",
          })}
        </li>
        <li>
          {t({
            en: "Save a copy of the current simulation to a file and load it again in the 'Files' panel.",
            es: "Guarda una copia de la simulación actual en un archivo y vuelve a cargarla en el panel 'Archivos'.",
            ca: "Desa una còpia de la simulació actual en un fitxer i torna-la a carregar al panell 'Fitxers'.",
          })}
        </li>
        <li>
          {t({
            en: "Choose the language of the app with the selector in the control bar.",
            es: "Elige el idioma de la aplicación con el selector de la barra de control.",
            ca: "Tria l'idioma de l'aplicació amb el selector de la barra de control.",
          })}
        </li>
      </ul>
      <br />
      <p>{t({ en: "Other pages:", es: "Otras páginas:", ca: "Altres pàgines:" })}</p>
      <ul className="list-disc pl-6">
        <li>
          <a href="/log-analysis.html" target="_blank" rel="noopener" className="underline">
            {t({ en: "Log analysis", es: "Análisis del registro", ca: "Anàlisi del registre" })}
          </a>
          {t({
            en: ": charts from the log file of a run (Simulation panel), in English.",
            es: ": gráficos del archivo de registro de una ejecución (panel Simulación), en inglés.",
            ca: ": gràfics del fitxer de registre d'una execució (panell Simulació), en anglès.",
          })}
        </li>
        <li>
          <a href="/headless" target="_blank" rel="noopener" className="underline">
            {t({ en: "Headless launcher", es: "Lanzador sin pantalla", ca: "Llançador sense pantalla" })}
          </a>
          {t({
            en: ": runs several seeds of a simulation at once, without drawing, until a target or a limit.",
            es: ": ejecuta varias semillas de una simulación a la vez, sin dibujar, hasta un objetivo o un límite.",
            ca: ": executa diverses llavors d'una simulació alhora, sense dibuixar, fins a un objectiu o un límit.",
          })}
        </li>
        <li>
          <Link href="/galeria" className="underline">
            {t({ en: "Gallery", es: "Galería", ca: "Galeria" })}
          </Link>
          {t({
            en: ": tested simulations, with what they show and how they develop, ready to open here.",
            es: ": simulaciones probadas, con lo que muestran y cómo se desarrollan, listas para abrir aquí.",
            ca: ": simulacions provades, amb el que mostren i com es desenvolupen, a punt per obrir aquí.",
          })}
        </li>
        <li>
          <a href={AULA_HREF[lang]} target="_blank" rel="noopener" className="underline">
            {t({ en: "Classroom", es: "Aula", ca: "Aula" })}
          </a>
          {t({
            en: ": classroom pages with guided biology experiments.",
            es: ": páginas para el aula con experimentos de biología guiados.",
            ca: ": pàgines per a l'aula amb experiments de biologia guiats.",
          })}
        </li>
      </ul>
      <br />
      {t({ en: "Source code:", es: "Código fuente:", ca: "Codi font:" })}{" "}
      <a href="https://github.com/taganz/react-biosim" target="_blank">
        https://github.com/taganz/react-biosim
      </a>
      {t({
        en: ", by taganz. Feel free to leave your comments in the discussion section.",
        es: ", de taganz. Puedes dejar tus comentarios en la sección de discusión.",
        ca: ", de taganz. Pots deixar els teus comentaris a la secció de discussió.",
      })}
      <br />
      <br />
      {t({
        en: "This is a fork from the original port to react and typescript by carlo697:",
        es: "Esto es un fork del port original a react y typescript de carlo697:",
        ca: "Això és un fork del port original a react i typescript de carlo697:",
      })}{" "}
      <a href="https://github.com/carlo697/react-biosim" target="_blank">
        https://github.com/carlo697/react-biosim
      </a>
      {t({ en: ". Thanks to Carlos", es: ". Gracias a Carlos", ca: ". Gràcies a Carlos" })}
      <br />
    </>
  );
}
