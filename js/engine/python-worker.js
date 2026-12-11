import { loadPyodide } from "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.mjs";

let pyodidePromise = null;
let activeRunId = null;

async function getPyodide() {
  if (!pyodidePromise) {
    pyodidePromise = loadPyodide({
      indexURL: "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/"
    }).then(runtime => {
      // Restrict network APIs inside the dedicated execution worker.
      self.fetch = undefined;
      self.XMLHttpRequest = undefined;
      self.WebSocket = undefined;
      self.EventSource = undefined;

      runtime.setStdout({
        batched: text => self.postMessage({
          type: "stdout",
          runId: activeRunId,
          text
        })
      });

      runtime.setStderr({
        batched: text => self.postMessage({
          type: "stderr",
          runId: activeRunId,
          text
        })
      });

      return runtime;
    });
  }

  return pyodidePromise;
}

self.onmessage = async event => {
  const { runId, code } = event.data;
  activeRunId = runId;

  try {
    self.postMessage({ type: "loading", runId });

    const runtime = await getPyodide();
    self.postMessage({ type: "ready", runId });
    const result = await runtime.runPythonAsync(code);

    self.postMessage({
      type: "complete",
      runId,
      result: result === undefined || result === null ? "" : String(result)
    });
  } catch (error) {
    self.postMessage({
      type: "error",
      runId,
      error: error?.message || String(error)
    });
  } finally {
    activeRunId = null;
  }
};
