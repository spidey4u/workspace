const STORAGE_KEY = "mytracker_data_v1";
const SESSION_UNLOCK_KEY = "mytracker_unlocked_v1";
const PIN_STORAGE_KEY = "mytracker_pin_v1";
const GEMINI_KEY_STORAGE = "mytracker_gemini_key_v1";
const DEFAULT_PIN = "1234"; // Change this to your preferred PIN

const lockScreen = document.getElementById("lock-screen");
const dashboard = document.getElementById("dashboard");
const pinForm = document.getElementById("pin-form");
const pinInput = document.getElementById("pin-input");
const pinError = document.getElementById("pin-error");
const lockBtn = document.getElementById("lock-btn");
const refreshBtn = document.getElementById("refresh-btn");

const taskForm = document.getElementById("task-form");
const taskInput = document.getElementById("task-input");
const taskList = document.getElementById("task-list");
const taskStats = document.getElementById("task-stats");

const learningForm = document.getElementById("learning-form");
const topicInput = document.getElementById("topic-input");
const progressInput = document.getElementById("progress-input");
const learningList = document.getElementById("learning-list");

const interestTag = document.getElementById("interest-tag");
const personalNote = document.getElementById("personal-note");
const saveNoteBtn = document.getElementById("save-note-btn");
const noteStatus = document.getElementById("note-status");

const dateHeading = document.getElementById("date-heading");
if (dateHeading) {
  dateHeading.textContent = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "short"
  });
}

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return { tasks: [], learning: [] };
  }
  try {
    const parsed = JSON.parse(raw);
    return {
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      learning: Array.isArray(parsed.learning) ? parsed.learning : []
    };
  } catch (err) {
    console.error("Could not parse saved data:", err);
    return { tasks: [], learning: [] };
  }
}

function saveState(nextState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
}

let state = loadState();

function getActivePin() {
  return localStorage.getItem(PIN_STORAGE_KEY) || DEFAULT_PIN;
}

function showLock() {
  sessionStorage.removeItem(SESSION_UNLOCK_KEY);
  dashboard?.classList.add("hidden");
  lockScreen?.classList.remove("hidden");
  if (pinInput) {
    pinInput.value = "";
    pinInput.focus();
  }
}

function showDashboard() {
  sessionStorage.setItem(SESSION_UNLOCK_KEY, "true");
  lockScreen?.classList.add("hidden");
  dashboard?.classList.remove("hidden");
  if (pinError) pinError.textContent = "";
  loadLocalNotes();
  loadAllData();
  renderPdfList();
}

pinForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  if (pinError) pinError.textContent = "";
  const enteredPin = (pinInput?.value || "").trim();

  if (enteredPin === getActivePin()) {
    showDashboard();
  } else if (pinError) {
    pinError.textContent = "Incorrect PIN. Try again.";
  }
});

lockBtn?.addEventListener("click", () => {
  showLock();
});

refreshBtn?.addEventListener("click", () => {
  state = loadState();
  loadAllData();
  renderPdfList();
});

// --- TASKS ---
function loadTasks() {
  if (!taskList || !taskStats) return;
  taskList.innerHTML = "";
  let completed = 0;

  state.tasks.forEach((t) => {
    if (t.done) completed += 1;

    const li = document.createElement("li");
    li.className = "task-item";

    const left = document.createElement("div");
    left.className = "task-left";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = Boolean(t.done);
    checkbox.addEventListener("change", () => {
      t.done = checkbox.checked;
      saveState(state);
      loadTasks();
    });

    const span = document.createElement("span");
    span.textContent = t.title;
    if (t.done) span.classList.add("task-done");

    left.append(checkbox, span);

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn-danger";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", () => {
      state.tasks = state.tasks.filter((item) => item.id !== t.id);
      saveState(state);
      loadTasks();
    });

    li.append(left, delBtn);
    taskList.appendChild(li);
  });

  taskStats.textContent = `${completed} / ${state.tasks.length} done`;
}

taskForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  const title = (taskInput?.value || "").trim();
  if (!title) return;

  state.tasks.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    done: false
  });

  saveState(state);
  if (taskInput) taskInput.value = "";
  loadTasks();
});

// --- LEARNING ---
function loadLearning() {
  if (!learningList) return;
  learningList.innerHTML = "";

  state.learning.forEach((item) => {
    const wrap = document.createElement("div");
    wrap.className = "learning-item";

    const top = document.createElement("div");
    top.className = "learning-top";

    const topicSpan = document.createElement("span");
    topicSpan.textContent = item.topic;

    const pctSpan = document.createElement("span");
    pctSpan.textContent = `${item.progress}%`;

    top.append(topicSpan, pctSpan);

    const track = document.createElement("div");
    track.className = "progress-track";
    const fill = document.createElement("div");
    fill.className = "progress-fill";
    fill.style.width = `${item.progress}%`;
    track.appendChild(fill);

    const controls = document.createElement("div");
    controls.className = "learning-controls";

    const slider = document.createElement("input");
    slider.type = "range";
    slider.min = "0";
    slider.max = "100";
    slider.value = item.progress;

    slider.addEventListener("input", () => {
      pctSpan.textContent = `${slider.value}%`;
      fill.style.width = `${slider.value}%`;
    });
    slider.addEventListener("change", () => {
      item.progress = Number(slider.value);
      saveState(state);
    });

    controls.appendChild(slider);
    wrap.append(top, track, controls);
    learningList.appendChild(wrap);
  });
}

learningForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  const topic = (topicInput?.value || "").trim();
  const progress = Math.max(0, Math.min(100, Number(progressInput?.value) || 0));
  if (!topic) return;

  state.learning.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    topic,
    progress
  });

  saveState(state);
  if (topicInput) topicInput.value = "";
  if (progressInput) progressInput.value = "0";
  loadLearning();
});

// --- PERSONAL NOTES (Device localStorage) ---
function loadLocalNotes() {
  if (interestTag) interestTag.value = localStorage.getItem("tracker_interest_tag") || "";
  if (personalNote) personalNote.value = localStorage.getItem("tracker_personal_note") || "";
}

saveNoteBtn?.addEventListener("click", () => {
  localStorage.setItem("tracker_interest_tag", (interestTag?.value || "").trim());
  localStorage.setItem("tracker_personal_note", personalNote?.value || "");
  if (noteStatus) {
    noteStatus.textContent = "Saved locally.";
    setTimeout(() => {
      noteStatus.textContent = "";
    }, 2000);
  }
});

function loadAllData() {
  loadTasks();
  loadLearning();
}

// --- ASSISTANT UI & LOCAL COMMAND EXECUTOR ---
const aiForm = document.getElementById("ai-form");
const aiInput = document.getElementById("ai-input");
const aiMessages = document.getElementById("ai-messages");
const aiKeyInput = document.getElementById("ai-key-input");

if (aiKeyInput) {
  aiKeyInput.value = localStorage.getItem(GEMINI_KEY_STORAGE) || "";
  aiKeyInput.addEventListener("change", () => {
    const val = aiKeyInput.value.trim();
    if (val) {
      localStorage.setItem(GEMINI_KEY_STORAGE, val);
    } else {
      localStorage.removeItem(GEMINI_KEY_STORAGE);
    }
  });
}

function appendAiMessage(role, text) {
  if (!aiMessages) return;
  const bubble = document.createElement("div");
  bubble.className = `ai-msg ai-msg-${role}`;
  bubble.textContent = text;
  aiMessages.appendChild(bubble);
  aiMessages.scrollTop = aiMessages.scrollHeight;
}

function runAppCommand(name, args = {}) {
  if (name === "add_task") {
    const title = String(args.title || "").trim();
    if (!title) return { ok: false, error: "Task title is required." };

    state.tasks.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title,
      done: false
    });
    saveState(state);
    loadTasks();
    return { ok: true, action: "add_task", title };
  }

  if (name === "toggle_task") {
    const query = String(args.title || "").trim().toLowerCase();
    const task =
      state.tasks.find((t) => t.id === args.id) ||
      state.tasks.find((t) => t.title.toLowerCase().includes(query));

    if (!task) return { ok: false, error: "Matching task not found." };

    task.done = !task.done;
    saveState(state);
    loadTasks();
    return { ok: true, action: "toggle_task", id: task.id, title: task.title, done: task.done };
  }

  if (name === "set_learning_progress") {
    const topic = String(args.topic || "").trim();
    if (!topic) return { ok: false, error: "Learning topic is required." };

    const progress = Math.max(0, Math.min(100, Number(args.progress) || 0));
    const existing = state.learning.find(
      (item) => item.topic.toLowerCase() === topic.toLowerCase()
    );

    if (existing) {
      existing.progress = progress;
    } else {
      state.learning.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        topic,
        progress
      });
    }
    saveState(state);
    loadLearning();
    return { ok: true, action: "set_learning_progress", topic, progress };
  }

  if (name === "save_note") {
    const noteText = String(args.note ?? "");
    const tagText = args.tag !== undefined ? String(args.tag).trim() : (interestTag?.value.trim() || "");

    localStorage.setItem("tracker_personal_note", noteText);
    localStorage.setItem("tracker_interest_tag", tagText);
    loadLocalNotes();
    return { ok: true, action: "save_note", tag: tagText };
  }

  return { ok: false, error: `Unknown command: ${name}` };
}

const GEMINI_TOOLS = [
  {
    functionDeclarations: [
      {
        name: "add_task",
        description: "Add a new to-do task to the user's task list.",
        parameters: {
          type: "OBJECT",
          properties: {
            title: { type: "STRING", description: "Short description of the task to add." }
          },
          required: ["title"]
        }
      },
      {
        name: "toggle_task",
        description: "Toggle completion status (done/undone) of an existing task by title or ID.",
        parameters: {
          type: "OBJECT",
          properties: {
            title: { type: "STRING", description: "Task title or part of the task title to match." },
            id: { type: "STRING", description: "Exact task ID if known." }
          }
        }
      },
      {
        name: "set_learning_progress",
        description: "Create a learning topic or update its completion percentage from 0 to 100.",
        parameters: {
          type: "OBJECT",
          properties: {
            topic: { type: "STRING", description: "Name of the subject or learning topic." },
            progress: { type: "NUMBER", description: "Completion percentage between 0 and 100." }
          },
          required: ["topic", "progress"]
        }
      },
      {
        name: "save_note",
        description: "Save the user's personal note and optional interest tag.",
        parameters: {
          type: "OBJECT",
          properties: {
            note: { type: "STRING", description: "Full personal note text to save." },
            tag: { type: "STRING", description: "Optional interest tag." }
          },
          required: ["note"]
        }
      }
    ]
  }
];

async function sendToGemini(promptText) {
  const apiKey =
    (aiKeyInput?.value || "").trim() ||
    localStorage.getItem(GEMINI_KEY_STORAGE) ||
    "";

  if (!apiKey) {
    appendAiMessage("assistant", "Paste your Gemini API key in the Assistant key field first.");
    return;
  }

  localStorage.setItem(GEMINI_KEY_STORAGE, apiKey);

  const contents = [
    {
      role: "user",
      parts: [{ text: promptText }]
    }
  ];

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents,
        tools: GEMINI_TOOLS
      })
    });

    const data = await res.json();
    if (!res.ok) {
      appendAiMessage("assistant", data?.error?.message || `API error (${res.status}).`);
      return;
    }

    const candidate = data?.candidates?.[0];
    const parts = candidate?.content?.parts || [];
    const fnCall = parts.find((p) => p.functionCall)?.functionCall;

    if (fnCall) {
      const result = runAppCommand(fnCall.name, fnCall.args || {});
      contents.push({
        role: "model",
        parts: [{ functionCall: fnCall }]
      });
      contents.push({
        role: "user",
        parts: [
          {
            functionResponse: {
              name: fnCall.name,
              response: result
            }
          }
        ]
      });

      const followUpRes = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents, tools: GEMINI_TOOLS })
      });
      const followUpData = await followUpRes.json();
      const followUpText =
        followUpData?.candidates?.[0]?.content?.parts?.find((p) => p.text)?.text ||
        (result.ok ? `Done: ${fnCall.name}.` : `Error: ${result.error}`);
      appendAiMessage("assistant", followUpText);
      return;
    }

    const replyText = parts.find((p) => p.text)?.text || "No response received.";
    appendAiMessage("assistant", replyText);
  } catch (err) {
    console.error(err);
    appendAiMessage("assistant", "Network error while contacting Gemini.");
  }
}

aiForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const promptText = (aiInput?.value || "").trim();
  if (!promptText) return;

  appendAiMessage("user", promptText);
  if (aiInput) aiInput.value = "";
  await sendToGemini(promptText);
});

// --- STAGE 2: PDF VAULT & READER (IndexedDB) ---
const PDF_DB_NAME = "WorkspacePDFVault";
const PDF_STORE_NAME = "pdfs";
let currentPdfObjectUrl = null;

function openPdfDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(PDF_DB_NAME, 1);
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(PDF_STORE_NAME)) {
        db.createObjectStore(PDF_STORE_NAME, { keyPath: "id", autoIncrement: true });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function savePdfToDb(file) {
  const db = await openPdfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PDF_STORE_NAME, "readwrite");
    const store = tx.objectStore(PDF_STORE_NAME);
    store.add({
      name: file.name,
      size: file.size,
      addedAt: new Date().toISOString(),
      blob: file
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getAllPdfsFromDb() {
  const db = await openPdfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PDF_STORE_NAME, "readonly");
    const store = tx.objectStore(PDF_STORE_NAME);
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function deletePdfFromDb(id) {
  const db = await openPdfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PDF_STORE_NAME, "readwrite");
    tx.objectStore(PDF_STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function formatBytes(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(2) + " MB";
}

async function renderPdfList() {
  const listEl = document.getElementById("pdf-list");
  if (!listEl) return;

  const pdfs = await getAllPdfsFromDb();
  listEl.innerHTML = "";

  if (pdfs.length === 0) {
    listEl.innerHTML = `<li class="muted small-text">No PDFs saved yet. Tap "+ Upload PDF" to store one.</li>`;
    return;
  }

  pdfs.forEach((pdf) => {
    const li = document.createElement("li");
    li.className = "pdf-item";

    const meta = document.createElement("div");
    meta.className = "pdf-meta";

    const nameEl = document.createElement("span");
    nameEl.className = "pdf-name";
    nameEl.title = pdf.name;
    nameEl.textContent = pdf.name;

    const sizeEl = document.createElement("span");
    sizeEl.className = "pdf-size";
    sizeEl.textContent = formatBytes(pdf.size);

    meta.append(nameEl, sizeEl);

    const actions = document.createElement("div");
    actions.className = "pdf-actions";

    const openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.className = "btn-secondary";
    openBtn.textContent = "Open";
    openBtn.addEventListener("click", () => openPdfViewer(pdf));

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn-danger";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", async () => {
      await deletePdfFromDb(pdf.id);
      closePdfViewer();
      renderPdfList();
    });

    actions.append(openBtn, delBtn);
    li.append(meta, actions);
    listEl.appendChild(li);
  });
}

function openPdfViewer(pdfRecord) {
  const container = document.getElementById("pdf-viewer-container");
  const titleEl = document.getElementById("pdf-viewer-title");
  const frameEl = document.getElementById("pdf-frame");
  const openTabEl = document.getElementById("pdf-open-tab");

  if (currentPdfObjectUrl) {
    URL.revokeObjectURL(currentPdfObjectUrl);
  }

  currentPdfObjectUrl = URL.createObjectURL(pdfRecord.blob);
  if (titleEl) titleEl.textContent = pdfRecord.name;
  if (frameEl) frameEl.src = currentPdfObjectUrl;
  if (openTabEl) openTabEl.href = currentPdfObjectUrl;
  container?.classList.remove("hidden");
  container?.scrollIntoView({ behavior: "smooth" });
}

function closePdfViewer() {
  const container = document.getElementById("pdf-viewer-container");
  const frameEl = document.getElementById("pdf-frame");
  container?.classList.add("hidden");
  if (frameEl) frameEl.src = "";
  if (currentPdfObjectUrl) {
    URL.revokeObjectURL(currentPdfObjectUrl);
    currentPdfObjectUrl = null;
  }
}

const pdfUploadInput = document.getElementById("pdf-upload");
const pdfCloseBtn = document.getElementById("pdf-close-btn");

pdfUploadInput?.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    alert("Please select a valid PDF file.");
    pdfUploadInput.value = "";
    return;
  }
  await savePdfToDb(file);
  pdfUploadInput.value = "";
  renderPdfList();
});

pdfCloseBtn?.addEventListener("click", closePdfViewer);

// --- INITIAL BOOT ---
if (sessionStorage.getItem(SESSION_UNLOCK_KEY) === "true") {
  showDashboard();
} else {
  showLock();
}


// --- QUICK LAUNCH SHORTCUTS ---
const SHORTCUTS_KEY = "mytracker_shortcuts_v1";
const shortcutForm = document.getElementById("shortcut-form");
const shortcutLabel = document.getElementById("shortcut-label");
const shortcutUrl = document.getElementById("shortcut-url");
const customShortcutsEl = document.getElementById("custom-shortcuts");

function loadShortcuts() {
  try {
    const parsed = JSON.parse(localStorage.getItem(SHORTCUTS_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveShortcuts(list) {
  localStorage.setItem(SHORTCUTS_KEY, JSON.stringify(list));
}

function renderShortcuts() {
  if (!customShortcutsEl) return;
  customShortcutsEl.innerHTML = "";

  loadShortcuts().forEach((item, idx) => {
    const link = document.createElement("a");
    link.href = item.url;
    link.target = "_blank";
    link.rel = "noopener";
    link.className = "btn-secondary";
    link.textContent = item.label;

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "btn-ghost";
    removeBtn.textContent = "×";
    removeBtn.title = `Remove ${item.label}`;
    removeBtn.addEventListener("click", () => {
      const next = loadShortcuts().filter((_, i) => i !== idx);
      saveShortcuts(next);
      renderShortcuts();
    });

    customShortcutsEl.append(link, removeBtn);
  });
}

shortcutForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  const label = (shortcutLabel?.value || "").trim();
  const rawUrl = (shortcutUrl?.value || "").trim();
  if (!label || !rawUrl) return;

  const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
  const next = [...loadShortcuts(), { label, url: normalizedUrl }];
  saveShortcuts(next);

  if (shortcutLabel) shortcutLabel.value = "";
  if (shortcutUrl) shortcutUrl.value = "";
  renderShortcuts();
});

renderShortcuts();

// --- ASSISTANT UI & LOCAL COMMAND EXECUTOR ---
const aiForm = document.getElementById("ai-form");
const aiInput = document.getElementById("ai-input");
const aiMessages = document.getElementById("ai-messages");
const aiKeyInput = document.getElementById("ai-key-input");

// Choose "gemini-4-hydrogen" (fast + smart) or "gemini-4-carbon" (deepest reasoning)
const GEMINI_MODEL = "gemini-4-hydrogen";
let aiChatHistory = [];

if (aiKeyInput) {
  aiKeyInput.value = localStorage.getItem(GEMINI_KEY_STORAGE) || "";
  aiKeyInput.addEventListener("change", () => {
    const val = aiKeyInput.value.trim();
    if (val) {
      localStorage.setItem(GEMINI_KEY_STORAGE, val);
    } else {
      localStorage.removeItem(GEMINI_KEY_STORAGE);
    }
  });
}

function appendAiMessage(role, text, sources = []) {
  if (!aiMessages) return;
  const bubble = document.createElement("div");
  bubble.className = `ai-msg ai-msg-${role}`;
  bubble.textContent = text;

  if (sources.length > 0) {
    const srcWrap = document.createElement("div");
    srcWrap.className = "small-text muted";
    srcWrap.style.marginTop = "0.4rem";
    srcWrap.textContent = "Sources: ";
    sources.forEach((s, i) => {
      const a = document.createElement("a");
      a.href = s.uri;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = s.title || `Source ${i + 1}`;
      a.style.marginRight = "0.6rem";
      srcWrap.appendChild(a);
    });
    bubble.appendChild(srcWrap);
  }

  aiMessages.appendChild(bubble);
  aiMessages.scrollTop = aiMessages.scrollHeight;
  return bubble;
}

function buildSystemInstruction() {
  const now = new Date().toLocaleString("en-IN", {
    dateStyle: "full",
    timeStyle: "short"
  });
  const tasksSummary = state.tasks.length
    ? state.tasks.map((t) => `- [${t.done ? "x" : " "}] ${t.title}`).join("\n")
    : "No tasks yet.";
  const learningSummary = state.learning.length
    ? state.learning.map((l) => `- ${l.topic}: ${l.progress}%`).join("\n")
    : "No learning topics yet.";
  const currentNote = localStorage.getItem("tracker_personal_note") || "";
  const currentTag = localStorage.getItem("tracker_interest_tag") || "";

  return `You are a sharp, warm, direct personal AI peer built into the user's private workspace app.
Current local date & time: ${now}.

Rules:
- Be direct, practical, and helpful—answer first without filler or lecturing.
- Default to Indian English, ₹/INR, and metric units unless asked otherwise.
- You have full control over the user's workspace via function tools AND live web access via Google Search.
- When the user asks to add/complete/delete a task, update study progress, save notes, open a website/app (YouTube, Google, music, etc.), or list/open a saved PDF, call the appropriate tool immediately.

Live Workspace Snapshot:
Tasks:
${tasksSummary}

Learning Progress:
${learningSummary}

Focus Tag: ${currentTag || "None"}
Saved Note: ${currentNote || "Empty"}`;
}

async function runAppCommand(name, args = {}) {
  if (name === "add_task") {
    const title = String(args.title || "").trim();
    if (!title) return { ok: false, error: "Task title is required." };
    state.tasks.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title,
      done: false
    });
    saveState(state);
    loadTasks();
    return { ok: true, action: "add_task", title };
  }

  if (name === "toggle_task") {
    const query = String(args.title || "").trim().toLowerCase();
    const task =
      state.tasks.find((t) => t.id === args.id) ||
      state.tasks.find((t) => t.title.toLowerCase().includes(query));
    if (!task) return { ok: false, error: "Matching task not found." };
    task.done = !task.done;
    saveState(state);
    loadTasks();
    return { ok: true, action: "toggle_task", title: task.title, done: task.done };
  }

  if (name === "delete_task") {
    const query = String(args.title || "").trim().toLowerCase();
    const idx = state.tasks.findIndex((t) => t.title.toLowerCase().includes(query));
    if (idx === -1) return { ok: false, error: "Matching task not found." };
    const [removed] = state.tasks.splice(idx, 1);
    saveState(state);
    loadTasks();
    return { ok: true, action: "delete_task", title: removed.title };
  }

  if (name === "set_learning_progress") {
    const topic = String(args.topic || "").trim();
    if (!topic) return { ok: false, error: "Learning topic is required." };
    const progress = Math.max(0, Math.min(100, Number(args.progress) || 0));
    const existing = state.learning.find(
      (item) => item.topic.toLowerCase() === topic.toLowerCase()
    );
    if (existing) {
      existing.progress = progress;
    } else {
      state.learning.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        topic,
        progress
      });
    }
    saveState(state);
    loadLearning();
    return { ok: true, action: "set_learning_progress", topic, progress };
  }

  if (name === "save_note") {
    const noteText = String(args.note ?? "");
    const tagText =
      args.tag !== undefined ? String(args.tag).trim() : (interestTag?.value.trim() || "");
    localStorage.setItem("tracker_personal_note", noteText);
    localStorage.setItem("tracker_interest_tag", tagText);
    loadLocalNotes();
    return { ok: true, action: "save_note", tag: tagText };
  }

  if (name === "open_url") {
    const rawUrl = String(args.url || "").trim();
    if (!rawUrl) return { ok: false, error: "URL is required." };
    const url = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    window.open(url, "_blank", "noopener");
    return { ok: true, action: "open_url", url };
  }

  if (name === "manage_pdfs") {
    const pdfs = await getAllPdfsFromDb();
    if (args.action === "list") {
      return {
        ok: true,
        pdfs: pdfs.map((p) => ({ id: p.id, name: p.name, size: formatBytes(p.size) }))
      };
    }
    if (args.action === "open") {
      const q = String(args.name || "").trim().toLowerCase();
      const match = pdfs.find((p) => p.name.toLowerCase().includes(q));
      if (!match) return { ok: false, error: "PDF not found in vault." };
      openPdfViewer(match);
      return { ok: true, opened: match.name };
    }
    return { ok: false, error: "Use action 'list' or 'open'." };
  }

  return { ok: false, error: `Unknown command: ${name}` };
}

const GEMINI_TOOLS = [
  { googleSearch: {} },
  {
    functionDeclarations: [
      {
        name: "add_task",
        description: "Add a new to-do task to the user's daily task list.",
        parameters: {
          type: "OBJECT",
          properties: {
            title: { type: "STRING", description: "Short task description." }
          },
          required: ["title"]
        }
      },
      {
        name: "toggle_task",
        description: "Mark an existing task done or undone by title.",
        parameters: {
          type: "OBJECT",
          properties: {
            title: { type: "STRING", description: "Full or partial task title." }
          },
          required: ["title"]
        }
      },
      {
        name: "delete_task",
        description: "Delete a task from the daily task list by title.",
        parameters: {
          type: "OBJECT",
          properties: {
            title: { type: "STRING", description: "Full or partial task title to remove." }
          },
          required: ["title"]
        }
      },
      {
        name: "set_learning_progress",
        description: "Add or update a learning topic's completion percentage (0-100).",
        parameters: {
          type: "OBJECT",
          properties: {
            topic: { type: "STRING", description: "Subject or skill name." },
            progress: { type: "NUMBER", description: "Percentage from 0 to 100." }
          },
          required: ["topic", "progress"]
        }
      },
      {
        name: "save_note",
        description: "Save text to the user's personal scratchpad note and optional focus tag.",
        parameters: {
          type: "OBJECT",
          properties: {
            note: { type: "STRING", description: "Note text to save." },
            tag: { type: "STRING", description: "Optional focus tag." }
          },
          required: ["note"]
        }
      },
      {
        name: "open_url",
        description: "Open any website, search query, YouTube, or music app in a new tab.",
        parameters: {
          type: "OBJECT",
          properties: {
            url: { type: "STRING", description: "Full HTTPS URL to open." }
          },
          required: ["url"]
        }
      },
      {
        name: "manage_pdfs",
        description: "List saved PDFs in the user's vault or open one by filename.",
        parameters: {
          type: "OBJECT",
          properties: {
            action: { type: "STRING", description: "'list' or 'open'" },
            name: { type: "STRING", description: "Partial filename when action is 'open'." }
          },
          required: ["action"]
        }
      }
    ]
  }
];

async function sendToGemini(promptText) {
  const apiKey =
    (aiKeyInput?.value || "").trim() ||
    localStorage.getItem(GEMINI_KEY_STORAGE) ||
    "";

  if (!apiKey) {
    appendAiMessage("assistant", "Paste your Gemini API key in the Assistant key field first.");
    return;
  }

  localStorage.setItem(GEMINI_KEY_STORAGE, apiKey);
  aiChatHistory.push({ role: "user", parts: [{ text: promptText }] });
  if (aiChatHistory.length > 20) aiChatHistory = aiChatHistory.slice(-20);

  const thinkingBubble = appendAiMessage("assistant", "Thinking...");
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    // Loop up to 4 tool turns if the model chains multiple commands
    for (let step = 0; step < 4; step++) {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: buildSystemInstruction() }] },
          contents: aiChatHistory,
          tools: GEMINI_TOOLS
        })
      });

      const data = await res.json();
      if (!res.ok) {
        thinkingBubble?.remove();
        appendAiMessage("assistant", data?.error?.message || `API error (${res.status}).`);
        return;
      }

      const candidate = data?.candidates?.[0];
      const modelContent = candidate?.content;
      const parts = modelContent?.parts || [];
      if (modelContent) aiChatHistory.push(modelContent);

      const fnCalls = parts.filter((p) => p.functionCall).map((p) => p.functionCall);

      if (fnCalls.length > 0) {
        const responseParts = [];
        for (const call of fnCalls) {
          const result = await runAppCommand(call.name, call.args || {});
          responseParts.push({
            functionResponse: {
              name: call.name,
              response: result
            }
          });
        }
        aiChatHistory.push({ role: "user", parts: responseParts });
        continue;
      }

      const replyText =
        parts.filter((p) => p.text).map((p) => p.text).join("\n").trim() ||
        "Done.";

      const chunks = candidate?.groundingMetadata?.groundingChunks || [];
      const sources = chunks
        .filter((c) => c.web?.uri)
        .map((c) => ({ title: c.web.title, uri: c.web.uri }))
        .slice(0, 4);

      thinkingBubble?.remove();
      appendAiMessage("assistant", replyText, sources);
      return;
    }

    thinkingBubble?.remove();
    appendAiMessage("assistant", "Completed actions.");
  } catch (err) {
    console.error(err);
    thinkingBubble?.remove();
    appendAiMessage("assistant", "Network error while contacting Gemini.");
  }
}

aiForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const promptText = (aiInput?.value || "").trim();
  if (!promptText) return;

  appendAiMessage("user", promptText);
  if (aiInput) aiInput.value = "";
  await sendToGemini(promptText);
});
