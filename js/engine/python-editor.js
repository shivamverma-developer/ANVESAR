const workerURL = new URL("./python-worker.js", import.meta.url);

let worker = null;
let runId = 0;
let executionTimer = null;
let bootTimer = null;
let currentRun = null;

function createWorker() {
  if (worker) worker.terminate();

  worker = new Worker(workerURL, { type: "module" });
  worker.onmessage = handleWorkerMessage;
  worker.onerror = event => {
    finishRun("Worker error: " + event.message, true, "Worker failed.");
  };

  return worker;
}

function isSupported(code) {
  const checks = [
    /^\s*(?:\$|%|>)\s/m,
    /^\s*(?:python3?|pip)\s/m,
    /^\s*(?:source|deactivate)\b/m,
    /^\s*(?:cd|mkdir|touch|sudo|npm|git)\s/m,
    /\btkinter\b|\bTk\s*\(|\.mainloop\s*\(/,
    /\brequests\b|\burllib\.request\b|\burlopen\s*\(/,
    /\b(?:socket|subprocess)\b/,
    /\b(?:pytest|ruff)\b/,
    /^\s*(?:my_package|project_name|src|tests)\/.*$/m
  ];

  return !checks.some(pattern => pattern.test(code));
}

function appendOutput(container, text, kind = "") {
  const output = container.querySelector(".python-output-text");
  const line = document.createElement("span");
  if (kind) line.className = kind;
  line.textContent = text;
  output.appendChild(line);
  output.appendChild(document.createTextNode("\n"));
}

function finishRun(message = "", isError = false, statusText = "") {
  clearTimeout(executionTimer);
  clearTimeout(bootTimer);

  if (!currentRun) return;

  const { panel, button } = currentRun;

  if (message) appendOutput(panel, message, isError ? "python-error" : "");
  if (statusText) {
    panel.querySelector(".python-status").textContent = statusText;
  }

  button.disabled = false;
  button.textContent = "Run Code";
  currentRun = null;
}

function handleWorkerMessage(event) {
  const data = event.data;
  if (!currentRun || data.runId !== currentRun.id) return;

  const panel = currentRun.panel;

  if (data.type === "loading") {
    panel.querySelector(".python-status").textContent =
      "Loading Python runtime...";
    return;
  }

  if (data.type === "stdout") {
    appendOutput(panel, data.text);
    return;
  }

  if (data.type === "stderr") {
    appendOutput(panel, data.text, "python-error");
    return;
  }

  if (data.type === "ready") {
    clearTimeout(bootTimer);
    panel.querySelector(".python-status").textContent = "Running...";
    executionTimer = setTimeout(() => {
      if (!currentRun) return;
      worker.terminate();
      worker = null;
      finishRun("Execution timed out. Infinite or very slow loops are stopped.", true, "Execution timed out.");
    }, 10000);
    return;
  }

  if (data.type === "complete") {
    if (data.result) appendOutput(panel, data.result);
    panel.querySelector(".python-status").textContent = "Execution finished.";
    finishRun();
    return;
  }

  if (data.type === "error") {
    panel.querySelector(".python-status").textContent = "Execution failed.";
    finishRun(data.error, true);
  }
}

function createEditor(pre) {
  const codeElement = pre.querySelector("code");
  if (!codeElement) return;

  const originalCode = codeElement.textContent;

  if (!isSupported(originalCode)) {
    const note = document.createElement("p");
    note.className = "python-editor-note";
    note.textContent =
      "This example requires a local Python environment, external tools, or features unavailable in the browser editor. You can still read and copy the code.";
    pre.insertAdjacentElement("afterend", note);
    return;
  }

  const panel = document.createElement("div");
  panel.className = "python-editor";

  const heading = document.createElement("div");
  heading.className = "python-editor-heading";
  heading.textContent = pre.closest(".lesson-practice-editor")
    ? "Python Practice Playground"
    : "Interactive Python Editor";

  const textarea = document.createElement("textarea");
  textarea.className = "python-code-input";
  textarea.spellcheck = false;
  textarea.setAttribute("aria-label", "Editable Python code");
  textarea.value = originalCode;

  const controls = document.createElement("div");
  controls.className = "python-editor-controls";

  const runButton = document.createElement("button");
  runButton.type = "button";
  runButton.className = "python-run-btn";
  runButton.textContent = "Run Code";

  const resetButton = document.createElement("button");
  resetButton.type = "button";
  resetButton.className = "python-reset-btn";
  resetButton.textContent = "Reset";

  const status = document.createElement("span");
  status.className = "python-status";
  status.setAttribute("role", "status");
  status.textContent = "Ready";

  const outputBox = document.createElement("div");
  outputBox.className = "python-output-box";

  const outputHeading = document.createElement("strong");
  outputHeading.textContent = "Your Output";

  const output = document.createElement("pre");
  output.className = "python-output-text";
  output.setAttribute("aria-live", "polite");
  output.setAttribute("aria-label", "Python execution output");
  output.textContent = "Click Run Code to execute your Python.";

  outputBox.append(outputHeading, output);
  controls.append(runButton, resetButton, status);
  panel.append(heading, textarea, controls, outputBox);
  const anchor = pre.nextElementSibling?.classList.contains("copy-btn") ? pre.nextElementSibling : pre;
  anchor.insertAdjacentElement("afterend", panel);

  resetButton.addEventListener("click", () => {
    textarea.value = originalCode;
    output.textContent = "Code reset. Click Run Code to execute.";
    status.textContent = "Ready";
  });

  runButton.addEventListener("click", () => {
    if (currentRun) return;

    output.textContent = "";
    status.textContent = "Starting...";
    runButton.disabled = true;
    runButton.textContent = "Running...";

    const id = ++runId;
    currentRun = { id, panel, button: runButton };

    const activeWorker = worker || createWorker();

    bootTimer = setTimeout(() => {
      if (!currentRun || currentRun.id !== id) return;
      activeWorker.terminate();
      worker = null;
      finishRun("Python runtime took too long to load. Check your internet and try again.", true, "Runtime unavailable.");
    }, 60000);

    activeWorker.postMessage({
      runId: id,
      code: textarea.value
    });
  });
}

function initializeEditors() {
  document.querySelectorAll(".lesson-section pre").forEach(pre => {
    if (pre.dataset.editorAdded) return;
    pre.dataset.editorAdded = "true";
    createEditor(pre);
  });

  document.querySelectorAll(".lesson-practice-editor").forEach(host => {
    if (host.dataset.editorAdded) return;
    host.dataset.editorAdded = "true";

    const starter = document.createElement("pre");
    const code = document.createElement("code");
    code.textContent = '# Write your Python code below.\\nprint("Hello, ANVESAR!")';
    starter.appendChild(code);
    starter.hidden = true;
    host.appendChild(starter);
    createEditor(starter);
  });
}

const lessonContent = document.querySelector("#lesson-content");

if (lessonContent) {
  new MutationObserver(initializeEditors).observe(lessonContent, {
    childList: true,
    subtree: true
  });
  initializeEditors();
}
