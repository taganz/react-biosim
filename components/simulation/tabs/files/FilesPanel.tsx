"use client";

import ScenariosSelection from "./ScenarioSelection";
import LoadSimFile from "./LoadSimFile";
import SavePanel from "./SavePanel";
import CanvasToGIF from "./CanvasToGif";

export default function FilesPanel() {
  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-3">
        <h3 className="text-2xl font-bold">Load scenario</h3>
        <div className="flex flex-col gap-6">
          <ScenariosSelection />
          <LoadSimFile />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="text-2xl font-bold">Save</h3>
        <SavePanel />
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="text-2xl font-bold">Images and GIFs</h3>
        <CanvasToGIF />
      </section>
    </div>
  );
}
