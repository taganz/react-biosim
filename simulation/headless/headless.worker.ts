import { FromWorker, runHeadlessJob, ToWorker } from "@/simulation/headless/headlessJob";

/*
 * Web Worker of the launcher page (/headless): runs one headless job, sends a row per generation
 * and the files at the end. "stop" ends the run at the next step, with its files.
 */

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<ToWorker>) => void) | null;
  postMessage: (message: FromWorker) => void;
};

const controller = new AbortController();

scope.onmessage = (event) => {
  const message = event.data;
  if (message.type === "stop") {
    controller.abort();
    return;
  }
  // the engine prints a line on every extinction
  console.log = () => {};
  runHeadlessJob(message.job, (row) => scope.postMessage({ type: "row", row }), controller.signal)
    .then((result) => scope.postMessage({ type: "done", result }))
    .catch((error: unknown) => scope.postMessage({ type: "error", message: error instanceof Error ? error.message : String(error) }));
};
