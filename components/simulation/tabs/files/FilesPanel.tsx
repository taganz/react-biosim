"use client";

import ScenariosSelection from "./ScenarioSelection";
import LoadSimFile from "./LoadSimFile";
import SavePanel from "./SavePanel";
import CanvasToGIF from "./CanvasToGif";
import { useT } from "@/components/i18n/useLang";

export default function FilesPanel() {
  const t = useT();
  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-3">
        <h3 className="text-2xl font-bold">{t({ en: "Load scenario", es: "Cargar escenario", ca: "Carrega un escenari" })}</h3>
        <div className="flex flex-col gap-6">
          <ScenariosSelection />
          <LoadSimFile />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="text-2xl font-bold">{t({ en: "Save", es: "Guardar", ca: "Desa" })}</h3>
        <SavePanel />
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="text-2xl font-bold">{t({ en: "Images and GIFs", es: "Imágenes y GIF", ca: "Imatges i GIF" })}</h3>
        <CanvasToGIF />
      </section>
    </div>
  );
}
