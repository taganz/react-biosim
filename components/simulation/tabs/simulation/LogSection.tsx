"use client";

import { useState } from "react";
import { useAtomValue } from "jotai";
import { saveAs } from "file-saver";
import Button from "@/components/global/Button";
import CheckboxInput from "@/components/global/inputs/CheckboxInput";
import NumberInput from "@/components/global/inputs/NumberInput";
import SelectInput from "@/components/global/inputs/SelectInput";
import useWorldValue from "@/hooks/useWorldValue";
import { LogFile, LogScope, LogState, LOG_OPTIONS_DEFAULT, simFileName, zipFileName } from "@/simulation/log/SimulationLog";
import { createZip, ZipEntry } from "@/simulation/log/zip";
import { serializeSimulationData } from "@/simulation/serialization/formatters/simulationDataSerialization";
import type WorldController from "@/simulation/world/WorldController";
import type { SavedSimulationData } from "@/simulation/serialization/data/SavedSimulationData";
import { checkWaterSettings } from "@/simulation/water/checkWaterSettings";
import { simulationDataAtom, worldControllerAtom } from "../../store";
import CollapsibleSection from "../CollapsibleSection";
import { FIELDS_GRID } from "../Section";
import useSetLogOptions from "./useSetLogOptions";
import { useT } from "@/components/i18n/useLang";
import { waterErrorText } from "@/components/i18n/waterText";

const LOCALES: [string, string][] = [
  ["es-ES", "es-ES (1234,5)"],
  ["en-US", "en-US (1234.5)"],
];

// the files of the log in one .zip, with a simulation (as Files → Save saves it, without stats) named as them.
// The content is copied before the first await, so the recording can go on while it compresses.
// Returns the name of the zip and of the files in it
async function saveZip(
  worldController: WorldController,
  files: LogFile[],
  saved: SavedSimulationData | null,
): Promise<{ zip: string; names: string[] }> {
  const entries: ZipEntry[] = files.map((file) => ({ name: file.name, parts: file.lines }));
  const simName = simFileName(files);
  if (simName && saved) {
    entries.push({ name: simName, parts: [JSON.stringify(saved, null, 2)] });
  }
  const zip = zipFileName(files) ?? "log.zip";
  saveAs(await createZip(entries), zip);
  return { zip, names: entries.map((entry) => entry.name) };
}

// The log of species and creatures: tables with one row per species or creature, saved as CSV
export default function LogSection() {
  const worldController = useAtomValue(worldControllerAtom);
  const simulationData = useAtomValue(simulationDataAtom);
  const setLogOptions = useSetLogOptions();
  const [fromStart, setFromStart] = useState(false);
  const [message, setMessage] = useState("");
  const t = useT();

  const state = useWorldValue((world) => world.simulationLog.state, LogState.IDLE);
  const waitingForRun = useWorldValue((world) => world.simulationLog.isWaitingForRun, false);
  const rowCount = useWorldValue((world) => world.simulationLog.rowCount, 0);
  const maxRows = useWorldValue((world) => world.simulationLog.maxRows, 0);
  const hasUnsavedRows = useWorldValue((world) => world.simulationLog.hasUnsavedRows, false);
  const firstGen = useWorldValue((world) => world.simulationLog.firstGeneration, 0);
  const lastGen = useWorldValue((world) => world.simulationLog.lastGeneration, 0);
  const scope = useWorldValue<LogScope>((world) => world.simulationLog.scope, "all");
  // the marks are sets: the version tells when to read them again
  useWorldValue((world) => world.simulationLog.version, 0);
  const constants = useWorldValue((world) => world.simData.constants, simulationData.constants);
  const options = { ...LOG_OPTIONS_DEFAULT, ...constants };

  const log = worldController?.simulationLog;
  const markedSpecies = log ? Array.from(log.markedSpecies) : [];
  const markedCreatures = log ? Array.from(log.markedCreatures) : [];
  const isRecording = state === LogState.RECORDING;
  const nothingToWrite = !options.LOG_SPECIES && !options.LOG_CREATURES;
  const nothingMarked = scope === "marked" && markedSpecies.length === 0 && markedCreatures.length === 0;

  // runs a log action and lets the UI know, since it can happen while the simulation is paused
  const run = (action: () => void) => {
    if (!worldController) return;
    setMessage("");
    action();
    worldController.notifyStateChange();
  };

  // starting a recording or deleting drops the rows: ask first if they have not been saved
  const confirmDiscard = () =>
    !hasUnsavedRows || window.confirm(t({ en: "The recording has {rows} rows that are not saved. Delete them?", es: "La grabación tiene {rows} filas sin guardar. ¿Eliminarlas?", ca: "L'enregistrament té {rows} files sense desar. Vols eliminar-les?" }, { rows: rowCount }));

  // during the pause between generations the world is half way: the .sim waits until it is between
  // two steps, like Files → Save
  const untilBetweenSteps = async () => {
    if (worldController!.isWaiting) await worldController!.untilBetweenSteps();
  };

  // saves the files and a .sim in a zip: the simulation now, or for a recording stopped by a restart or a load,
  // the one it recorded as it was then. The zip is made in the background: the message says when it is saved
  const saveWithSim = (files: LogFile[], saved: SavedSimulationData | null) => {
    const zipping = saveZip(worldController!, files, saved);
    setMessage(t({ en: "Compressing…", es: "Comprimiendo…", ca: "Comprimint…" }));
    zipping.then(
      ({ zip, names }) => setMessage(t({ en: "Saved {zip}, with {names}.", es: "Guardado {zip}, con {names}.", ca: "S'ha desat {zip}, amb {names}." }, { zip, names: names.join(", ") })),
      (error: unknown) => setMessage(t({ en: "Cannot save the log: {error}", es: "No se puede guardar el registro: {error}", ca: "No es pot desar el registre: {error}" }, { error: error instanceof Error ? error.message : String(error) })),
    );
  };

  const handleSnapshot = async () => {
    if (!worldController) return;
    await untilBetweenSteps();
    run(() => saveWithSim(worldController.simulationLog.snapshot(), serializeSimulationData(worldController, false)));
  };

  const handleStart = () => {
    if (!worldController || !confirmDiscard()) return;
    if (!fromStart) {
      run(() => worldController.simulationLog.startRecording());
      return;
    }
    const waterError = checkWaterSettings(simulationData).errorIssues[0];
    if (waterError) {
      setMessage(t({ en: "Cannot restart: {error}", es: "No se puede reiniciar: {error}", ca: "No es pot reiniciar: {error}" }, { error: t(waterErrorText(waterError)) }));
      return;
    }
    run(() => {
      // like the Restart button, with a recording that starts at its step 1
      worldController.simulationLog.startRecordingWithNextRun();
      worldController.startRun(simulationData, worldController.restartSimCode(simulationData), true, true);
    });
  };

  const handleSave = async () => {
    if (!worldController) return;
    await untilBetweenSteps();
    run(() => {
      const log = worldController.simulationLog;
      saveWithSim(log.recordedFiles(), log.recordedSim());
      worldController.simulationLog.markSaved();
    });
  };

  const describeState = (): string => {
    switch (state) {
      case LogState.IDLE:
        return rowCount > 0 ? t({ en: "Stopped", es: "Detenida", ca: "Aturat" }) : t({ en: "Not recording", es: "Sin grabar", ca: "Sense enregistrar" });
      case LogState.RECORDING:
        return waitingForRun
          ? t({ en: "Recording: waiting for the first step", es: "Grabando: esperando el primer paso", ca: "Enregistrant: esperant el primer pas" })
          : t({ en: "Recording", es: "Grabando", ca: "Enregistrant" });
      case LogState.FULL:
        return t({ en: "Stopped: the recording reached Maximum rows", es: "Detenida: la grabación ha llegado a Máximo de filas", ca: "Aturat: l'enregistrament ha arribat a Màxim de files" });
      case LogState.RUN_REPLACED:
        return t({ en: "Stopped: the simulation was restarted, loaded or died out", es: "Detenida: la simulación se ha reiniciado, se ha cargado otra o se ha extinguido", ca: "Aturat: la simulació s'ha reiniciat, se n'ha carregat una altra o s'ha extingit" });
    }
  };

  return (
    <CollapsibleSection
      title={t({ en: "Log", es: "Registro", ca: "Registre" })}
      storageKey="simulation.log"
      description={t({ en: "Tables of species and creatures, one row each, saved as CSV files in a .zip with a file of settings, a file of the world (population and water) and a .sim of the simulation.", es: "Tablas de especies y criaturas, una fila por cada una, guardadas como archivos CSV en un .zip con un archivo de ajustes, un archivo del mundo (población y agua) y un .sim de la simulación.", ca: "Taules d'espècies i criatures, una fila per cadascuna, desades com a fitxers CSV en un .zip amb un fitxer d'ajustos, un fitxer del món (població i aigua) i un .sim de la simulació." })}
    >
      <div className="flex flex-col gap-4">
        <div className={FIELDS_GRID}>
          <div className="flex flex-col gap-1">
            <span className="text-sm">{t({ en: "Files", es: "Archivos", ca: "Fitxers" })}</span>
            <CheckboxInput
              id="log-species"
              label={t({ en: "Species", es: "Especies", ca: "Espècies" })}
              checked={options.LOG_SPECIES}
              onChange={(checked) => setLogOptions({ LOG_SPECIES: checked })}
            />
            <CheckboxInput
              id="log-creatures"
              label={t({ en: "Creatures", es: "Criaturas", ca: "Criatures" })}
              checked={options.LOG_CREATURES}
              onChange={(checked) => setLogOptions({ LOG_CREATURES: checked })}
            />
          </div>
          <div className="flex flex-col gap-1">
            <SelectInput
              label={t({ en: "Which ones", es: "Cuáles", ca: "Quines" })}
              value={scope}
              onChange={(value: string) => run(() => worldController!.simulationLog.setScope(value as LogScope))}
            >
              <option value="all">{t({ en: "All", es: "Todas", ca: "Totes" })}</option>
              <option value="marked">{t({ en: "Marked in Population", es: "Marcadas en Población", ca: "Marcades a Població" })}</option>
            </SelectInput>
            <p className="text-xs">
              {t({ en: "Mark species and creatures with \"Mark for log\" in the Population tab. With marked species, the file of creatures has their creatures too.", es: "Marca especies y criaturas con «Marcar para el registro» en la pestaña Población. Con especies marcadas, el archivo de criaturas también tiene sus criaturas.", ca: "Marca espècies i criatures amb «Marca per al registre» a la pestanya Població. Amb espècies marcades, el fitxer de criatures també té les seves criatures." })}
            </p>
          </div>
        </div>

        {scope === "marked" && (
          <div className="flex flex-col gap-1 text-sm">
            {nothingMarked ? (
              <p role="status">{t({ en: "Nothing is marked: the files would be empty.", es: "No hay nada marcado: los archivos estarían vacíos.", ca: "No hi ha res marcat: els fitxers serien buits." })}</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {markedSpecies.map((id) => (
                  <MarkedItem key={`s-${id}`} label={t({ en: "Species {id}", es: "Especie {id}", ca: "Espècie {id}" }, { id })}
                    onRemove={() => run(() => log!.setSpeciesMarked(id, false))} />
                ))}
                {markedCreatures.map((key) => (
                  <MarkedItem key={`c-${key}`} label={t({ en: "Creature {key}", es: "Criatura {key}", ca: "Criatura {key}" }, { key })}
                    onRemove={() => run(() => log!.setCreatureKeyMarked(key, false))} />
                ))}
              </ul>
            )}
            {!nothingMarked && (
              <div>
                <Button onClick={() => run(() => log!.clearMarks())}>{t({ en: "Clear marks", es: "Quitar las marcas", ca: "Treu les marques" })}</Button>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <Button onClick={handleSnapshot} disabled={nothingToWrite}>{t({ en: "Save snapshot", es: "Guardar instantánea", ca: "Desa una instantània" })}</Button>
          </div>
          <p className="text-xs">
            {t({ en: "A snapshot saves the species and creatures alive now (and the ones that died in this generation) at once. A recording adds their rows at the end of every generation, and every \"Also every\" steps if set, until it is stopped.", es: "Una instantánea guarda al momento las especies y criaturas vivas ahora (y las que han muerto en esta generación). Una grabación añade sus filas al final de cada generación, y cada «También cada» pasos si se indica, hasta que se detiene.", ca: "Una instantània desa a l'instant les espècies i criatures vives ara (i les que han mort en aquesta generació). Un enregistrament afegeix les seves files al final de cada generació, i cada «També cada» passos si s'indica, fins que s'atura." })}
          </p>
        </div>

        <dl className="grid grid-cols-[auto_1fr] gap-x-4 text-sm">
          <dt>{t({ en: "Recording", es: "Grabación", ca: "Enregistrament" })}</dt>
          <dd role="status">{describeState()}</dd>
          <dt>{t({ en: "Rows", es: "Filas", ca: "Files" })}</dt>
          <dd>{t({ en: "{rows} of {max}", es: "{rows} de {max}", ca: "{rows} de {max}" }, { rows: rowCount, max: maxRows })}{hasUnsavedRows ? " " + t({ en: "(not saved)", es: "(sin guardar)", ca: "(sense desar)" }) : ""}</dd>
          {lastGen > 0 && (
            <>
              <dt>{t({ en: "Generations", es: "Generaciones", ca: "Generacions" })}</dt>
              <dd>{firstGen === lastGen ? firstGen : t({ en: "{first} to {last}", es: "{first} a {last}", ca: "{first} a {last}" }, { first: firstGen, last: lastGen })}</dd>
            </>
          )}
        </dl>

        <div className="flex flex-wrap items-end gap-2">
          {!isRecording && (
            <SelectInput
              label={t({ en: "From", es: "Desde", ca: "Des de" })}
              value={fromStart ? "start" : "now"}
              onChange={(value: string) => setFromStart(value === "start")}
            >
              <option value="now">{t({ en: "Now", es: "Ahora", ca: "Ara" })}</option>
              <option value="start">{t({ en: "Generation 1 (restarts the simulation)", es: "Generación 1 (reinicia la simulación)", ca: "Generació 1 (reinicia la simulació)" })}</option>
            </SelectInput>
          )}
          {isRecording ? (
            <Button onClick={() => run(() => log!.stopRecording())}>{t({ en: "Stop recording", es: "Detener la grabación", ca: "Atura l'enregistrament" })}</Button>
          ) : (
            <Button onClick={handleStart} disabled={nothingToWrite}>{t({ en: "Start recording", es: "Empezar a grabar", ca: "Comença a enregistrar" })}</Button>
          )}
          {state === LogState.RUN_REPLACED && (
            <Button
              onClick={() => run(() => log!.resumeRecording())}
              title={t({ en: "Add the rows of the new run to this recording; its generations start again at 1", es: "Añadir las filas de la nueva ejecución a esta grabación; sus generaciones vuelven a empezar en 1", ca: "Afegeix les files de la nova execució a aquest enregistrament; les seves generacions tornen a començar a 1" })}
            >
              {t({ en: "Continue recording", es: "Seguir grabando", ca: "Continua enregistrant" })}
            </Button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={handleSave} disabled={rowCount === 0}>{t({ en: "Save recording", es: "Guardar la grabación", ca: "Desa l'enregistrament" })}</Button>
          <Button
            variant="danger"
            disabled={rowCount === 0 && !isRecording}
            onClick={() => confirmDiscard() && run(() => log!.clear())}
          >
            {t({ en: "Delete recording", es: "Eliminar la grabación", ca: "Elimina l'enregistrament" })}
          </Button>
        </div>
        <p className="text-xs">
          {t({ en: "Saving a snapshot or a recording downloads one .zip with the CSV files and the simulation as it is then, as a .sim file with the same name. For a recording stopped by a restart, a load or an extinction, it is the recorded simulation as it was just before. Open the zip in the", es: "Guardar una instantánea o una grabación descarga un .zip con los archivos CSV y la simulación tal como está entonces, como un archivo .sim con el mismo nombre. Para una grabación detenida por un reinicio, una carga o una extinción, es la simulación grabada tal como estaba justo antes. Abre el zip en la página de", ca: "Desar una instantània o un enregistrament baixa un .zip amb els fitxers CSV i la simulació tal com és llavors, com un fitxer .sim amb el mateix nom. Per a un enregistrament aturat per un reinici, una càrrega o una extinció, és la simulació enregistrada tal com era just abans. Obre el zip a la pàgina d'" })}{" "}
          <a className="underline" href="/log-analysis.html" target="_blank" rel="noopener">{t({ en: "log analysis", es: "análisis del registro", ca: "anàlisi del registre" })}</a>{t({ en: " page: its Report shows why some species do better than others, how complex their brains get and which settings to change, its Species tree draws how the species branch, and its Energy lab simulates the mass of their creatures with the .sim. The .sim can also be loaded in the Files tab, once taken out of the zip.", es: " (en inglés): su Report muestra por qué a unas especies les va mejor que a otras, qué complejidad alcanzan sus cerebros y qué ajustes cambiar, su Species tree dibuja cómo se ramifican las especies, y su Energy lab simula la masa de sus criaturas con el .sim. El .sim también puede cargarse en la pestaña Archivos, una vez sacado del zip.", ca: " (en anglès): el seu Report mostra per què a unes espècies els va millor que a d'altres, quina complexitat assoleixen els seus cervells i quins ajustos cal canviar, el seu Species tree dibuixa com es ramifiquen les espècies, i el seu Energy lab simula la massa de les seves criatures amb el .sim. El .sim també es pot carregar a la pestanya Fitxers, un cop tret del zip." })}
        </p>
        <p className="text-xs">
          {t({ en: "To draw the tree of species, record the species from generation 1 with \"All\": every species seen in a generation gets a row at its end, also the ones that died out, with the species it came from. A recording keeps the options it started with.", es: "Para dibujar el árbol de especies, graba las especies desde la generación 1 con «Todas»: cada especie vista en una generación tiene una fila al final de esta, también las que se han extinguido, con la especie de la que procede. Una grabación conserva las opciones con que empezó.", ca: "Per dibuixar l'arbre d'espècies, enregistra les espècies des de la generació 1 amb «Totes»: cada espècie vista en una generació té una fila al final d'aquesta, també les que s'han extingit, amb l'espècie de la qual procedeix. Un enregistrament conserva les opcions amb què va començar." })}
        </p>
        {message && <p role="status" className="text-sm">{message}</p>}

        <CollapsibleSection title={t({ en: "Options", es: "Opciones", ca: "Opcions" })} storageKey="simulation.log.options">
          <div className={FIELDS_GRID}>
            <div className="flex flex-col gap-1">
              <NumberInput
                label={t({ en: "Also every (steps)", es: "También cada (pasos)", ca: "També cada (passos)" })}
                value={options.LOG_EVERY_N_STEPS}
                onChange={(value) => setLogOptions({ LOG_EVERY_N_STEPS: value })}
                integer
                min={0}
              />
              <p className="text-xs">{t({ en: "0: only at the end of each generation.", es: "0: solo al final de cada generación.", ca: "0: només al final de cada generació." })}</p>
            </div>
            <div className="flex flex-col gap-1">
              <CheckboxInput
                id="log-include-dead"
                label={t({ en: "Creatures: also the dead", es: "Criaturas: también las muertas", ca: "Criatures: també les mortes" })}
                checked={options.LOG_INCLUDE_DEAD}
                onChange={(checked) => setLogOptions({ LOG_INCLUDE_DEAD: checked })}
              />
              <CheckboxInput
                id="log-creature-genome"
                label={t({ en: "Creatures: genome", es: "Criaturas: genoma", ca: "Criatures: genoma" })}
                checked={options.LOG_CREATURE_GENOME}
                onChange={(checked) => setLogOptions({ LOG_CREATURE_GENOME: checked })}
              />
              <CheckboxInput
                id="log-species-creature-list"
                label={t({ en: "Species: list of living creatures", es: "Especies: lista de criaturas vivas", ca: "Espècies: llista de criatures vives" })}
                checked={options.LOG_SPECIES_CREATURE_LIST}
                onChange={(checked) => setLogOptions({ LOG_SPECIES_CREATURE_LIST: checked })}
              />
            </div>
            <div className="flex flex-col gap-1">
              <SelectInput
                label={t({ en: "Number format", es: "Formato de los números", ca: "Format dels nombres" })}
                value={options.LOG_LOCALE_STRING}
                onChange={(value: string) => setLogOptions({ LOG_LOCALE_STRING: value })}
              >
                {!LOCALES.some(([locale]) => locale === options.LOG_LOCALE_STRING) && (
                  <option value={options.LOG_LOCALE_STRING}>{options.LOG_LOCALE_STRING}</option>
                )}
                {LOCALES.map(([locale, label]) => (
                  <option key={locale} value={locale}>{label}</option>
                ))}
              </SelectInput>
              <NumberInput
                label={t({ en: "Maximum rows", es: "Máximo de filas", ca: "Màxim de files" })}
                value={options.LOG_MAX_ROWS}
                onChange={(value) => setLogOptions({ LOG_MAX_ROWS: value })}
                integer
                min={1}
              />
            </div>
          </div>
        </CollapsibleSection>
      </div>
    </CollapsibleSection>
  );
}

function MarkedItem({ label, onRemove }: { label: string; onRemove: () => void }) {
  const t = useT();
  const unmark = t({ en: "Unmark {label}", es: "Desmarcar {label}", ca: "Desmarca {label}" }, { label });
  return (
    <li className="flex items-center gap-1 border border-grey-mid px-2 py-1 font-mono text-xs">
      {label}
      <button className="px-1 hover:bg-grey-mid" aria-label={unmark} title={unmark} onClick={onRemove}>
        ×
      </button>
    </li>
  );
}
