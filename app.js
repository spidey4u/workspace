const STORAGE_KEY = "mytracker_data_v1";
const SESSION_UNLOCK_KEY = "mytracker_unlocked_v1";
const PIN_STORAGE_KEY = "mytracker_pin_v1";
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

document.getElementById("date-heading").textContent = new Date().toLocaleDateString("en-IN", {
  weekday: "long",
  day: "numeric",
  month: "short"
});

// Why: localStorage stores strings only, so JSON.parse converts saved text back into JS objects/arrays.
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

// Why: JSON.stringify serializes JS state into text so the browser can persist it locally.
function saveState(nextState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
}

let state = loadState();

function getActivePin() {
  return localStorage.getItem(PIN_STORAGE_KEY) || DEFAULT_PIN;
}

function showLock() {
  sessionStorage.removeItem(SESSION_UNLOCK_KEY);
  dashboard.classList.add("hidden");
  lockScreen.classList.remove("hidden");
  pinInput.value = "";
  pinInput.focus();
}

function showDashboard() {
  sessionStorage.setItem(SESSION_UNLOCK_KEY, "true");
  lockScreen.classList.add("hidden");
  dashboard.classList.remove("hidden");
  pinError.textContent = "";
  loadLocalNotes();
  loadAllData();
}

pinForm.addEventListener("submit", (e) => {
  e.preventDefault();
  pinError.textContent = "";
  const enteredPin = pinInput.value.trim();

  if (enteredPin === getActivePin()) {
    showDashboard();
  } else {
    pinError.textContent = "Incorrect PIN. Try again.";
  }
});

lockBtn.addEventListener("click", () => {
  showLock();
});

refreshBtn.addEventListener("click", () => {
  state = loadState();
  loadAllData();
});

// --- TASKS ---
function loadTasks() {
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

taskForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const title = taskInput.value.trim();
  if (!title) return;

  // Why: A unique ID lets checkboxes and Delete buttons target the exact task object.
  state.tasks.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    done: false
  });

  saveState(state);
  taskInput.value = "";
  loadTasks();
});

// --- LEARNING ---
function loadLearning() {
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

    // Why: "input" updates the UI smoothly while dragging; "change" saves once released.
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

learningForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const topic = topicInput.value.trim();
  const progress = Math.max(0, Math.min(100, Number(progressInput.value) || 0));
  if (!topic) return;

  state.learning.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    topic,
    progress
  });

  saveState(state);
  topicInput.value = "";
  progressInput.value = "0";
  loadLearning();
});

// --- PERSONAL NOTES (Device localStorage) ---
function loadLocalNotes() {
  interestTag.value = localStorage.getItem("tracker_interest_tag") || "";
  personalNote.value = localStorage.getItem("tracker_personal_note") || "";
}

saveNoteBtn.addEventListener("click", () => {
  localStorage.setItem("tracker_interest_tag", interestTag.value.trim());
  localStorage.setItem("tracker_personal_note", personalNote.value);
  noteStatus.textContent = "Saved locally.";
  setTimeout(() => {
    noteStatus.textContent = "";
  }, 2000);
});

function loadAllData() {
  loadTasks();
  loadLearning();
}

// Why: On page load, restore the dashboard if unlocked in this browser tab, otherwise show the PIN screen.
if (sessionStorage.getItem(SESSION_UNLOCK_KEY) === "true") {
  showDashboard();
} else {
  showLock();
}

// --- ASSISTANT UI REFERENCES ---
// Why: Querying once gives us direct handles to append chat bubbles, read prompts, and clear the input.
const aiForm = document.getElementById("ai-form");
const aiInput = document.getElementById("ai-input");
const aiMessages = document.getElementById("ai-messages");

function appendAiMessage(role, text) {
  if (!aiMessages) return;
  const bubble = document.createElement("div");
  bubble.className = `ai-msg ai-msg-${role}`;
  bubble.textContent = text; // Why: textContent prevents untrusted strings from injecting raw HTML tags.
  aiMessages.appendChild(bubble);
  aiMessages.scrollTop = aiMessages.scrollHeight; // Why: Keeps newest replies visible automatically.
}

// --- LOCAL COMMAND EXECUTOR ---
// Why: Centralizing mutations here keeps state, localStorage, and UI rendering in sync after every command.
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
    if (typeof loadLocalNotes === "function") {
      loadLocalNotes();
    }
    return { ok: true, action: "save_note", tag: tagText };
  }

  return { ok: false, error: `Unknown command: ${name}` };
}

// --- GEMINI FUNCTION DECLARATIONS ---
// Why: Tells the Gemini model what functions exist, what each one does, and what argument types it expects.
const GEMINI_TOOLS = [
  {
    functionDeclarations: [
      {
        name: "add_task",
        description: "Add a new to-do task to the user's task list.",
        parameters: {
          type: "OBJECT",
          properties: {
            title: {
              type: "STRING",
              description: "Short description of the task to add."
            }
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
            title: {
              type: "STRING",
              description: "Task title or part of the task title to match."
            },
            id: {
              type: "STRING",
              description: "Exact task ID if known."
            }
          }
        }
      },
      {
        name: "set_learning_progress",
        description: "Create a learning topic or update its completion percentage from 0 to 100.",
        parameters: {
          type: "OBJECT",
          properties: {
            topic: {
              type: "STRING",
              description: "Name of the subject or learning topic."
            },
            progress: {
              type: "NUMBER",
              description: "Completion percentage between 0 and 100."
            }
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
            note: {
              type: "STRING",
              description: "Full personal note text to save."
            },
            tag: {
              type: "STRING",
              description: "Optional interest tag."
            }
          },
          required: ["note"]
        }
      }
    ]
  }
];


runAppCommand("add_task", { title: "Check command gate" })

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
    listEl.innerHTML = `<li style="opacity: 0.7; font-size: 0.9rem;">No PDFs saved yet. Tap "+ Upload PDF" to store one.</li>`;
    return;
  }

  pdfs.forEach((pdf) => {
    const li = document.createElement("li");
    li.className = "pdf-item";
    li.innerHTML = `
      <div class="pdf-meta">
        <span class="pdf-name" title="${pdf.name}">${pdf.name}</span>
        <span class="pdf-size">${formatBytes(pdf.size)}</span>
      </div>
      <div class="pdf-actions">
        <button type="button" class="btn open-pdf-btn">Open</button>
        <button type="button" class="btn delete-pdf-btn">Delete</button>
      </div>
    `;

    li.querySelector(".open-pdf-btn").addEventListener("click", () => openPdfViewer(pdf));
    li.querySelector(".delete-pdf-btn").addEventListener("click", async () => {
      await deletePdfFromDb(pdf.id);
      closePdfViewer();
      renderPdfList();
    });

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
  titleEl.textContent = pdfRecord.name;
  frameEl.src = currentPdfObjectUrl;
  openTabEl.href = currentPdfObjectUrl;
  container.classList.remove("hidden");
  container.scrollIntoView({ behavior: "smooth" });
}

function closePdfViewer() {
  const container = document.getElementById("pdf-viewer-container");
  const frameEl = document.getElementById("pdf-frame");
  if (container) container.classList.add("hidden");
  if (frameEl) frameEl.src = "";
  if (currentPdfObjectUrl) {
    URL.revokeObjectURL(currentPdfObjectUrl);
    currentPdfObjectUrl = null;
  }
}

// Wire up PDF events
const pdfUploadInput = document.getElementById("pdf-upload");
const pdfCloseBtn = document.getElementById("pdf-close-btn");

if (pdfUploadInput) {
  pdfUploadInput.addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.type !== "application/pdf") {
      alert("Please select a valid PDF file.");
      return;
    }
    await savePdfToDb(file);
    pdfUploadInput.value = "";
    renderPdfList();
  });
}

if (pdfCloseBtn) {
  pdfCloseBtn.addEventListener("click", closePdfViewer);
}

renderPdfList();
