const STORAGE_KEY = "phantom_layers_v2";
const SESSION_UNLOCK_KEY = "mytracker_unlocked_v1";
const PIN_PBKDF2_STORAGE_KEY = "mytracker_pin_pbkdf2_v1";
const PIN_SALT_STORAGE_KEY = "mytracker_pin_salt_v1";
const GEMINI_KEY_STORAGE = "mytracker_gemini_key_v1";
const WALLPAPERS_KEY = "phantom_wallpapers_v1";
const DEFAULT_PIN = "1234";
const PIN_ITERATIONS = 250000;
const GEMINI_MODEL = "gemini-3.5-flash-lite"; // Switch to gemini-4-hydrogen if your key has quota

const LAYER_META = {
  home: {
    title: "home",
    defaultWallpaper:
      "radial-gradient(circle at 20% 20%, #1d4ed8 0%, transparent 45%), radial-gradient(circle at 80% 30%, #7c3aed 0%, transparent 45%), linear-gradient(135deg, #050816, #0f172a)"
  },
  study: {
    title: "chaduvukondi firstuu",
    defaultWallpaper:
      "radial-gradient(circle at 15% 25%, #0284c7 0%, transparent 48%), radial-gradient(circle at 85% 75%, #0f766e 0%, transparent 48%), linear-gradient(135deg, #040914, #0c192c)"
  },
  reality: {
    title: "ivanni ayye panulla kanipinchatlede",
    defaultWallpaper:
      "radial-gradient(circle at 80% 20%, #be123c 0%, transparent 45%), radial-gradient(circle at 20% 80%, #4338ca 0%, transparent 48%), linear-gradient(135deg, #09040e, #181024)"
  },
  balance: {
    title: "adi undali danitho patu idi undali",
    defaultWallpaper:
      "radial-gradient(circle at 25% 20%, #059669 0%, transparent 45%), radial-gradient(circle at 75% 75%, #d97706 0%, transparent 45%), linear-gradient(135deg, #050d0a, #101d19)"
  }
};

// --- PBKDF2 PIN SECURITY ---
function bufferToHex(buffer) {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function getOrCreateSaltHex() {
  let salt = localStorage.getItem(PIN_SALT_STORAGE_KEY);
  if (!salt) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    salt = bufferToHex(bytes.buffer);
    localStorage.setItem(PIN_SALT_STORAGE_KEY, salt);
  }
  return salt;
}

async function derivePinHash(pin, saltHex, iterations = PIN_ITERATIONS) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(String(pin).trim()),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: hexToBytes(saltHex), iterations, hash: "SHA-256" },
    keyMaterial,
    256
  );
  return bufferToHex(bits);
}

async function setWorkspacePin(newPin) {
  const saltHex = getOrCreateSaltHex();
  const hashHex = await derivePinHash(newPin, saltHex, PIN_ITERATIONS);
  localStorage.setItem(
    PIN_PBKDF2_STORAGE_KEY,
    JSON.stringify({ v: 1, iter: PIN_ITERATIONS, hash: hashHex })
  );
}

async function verifyWorkspacePin(enteredPin) {
  const saltHex = getOrCreateSaltHex();
  let record = null;
  try {
    record = JSON.parse(localStorage.getItem(PIN_PBKDF2_STORAGE_KEY) || "null");
  } catch {
    record = null;
  }
  if (!record?.hash) {
    const initialHash = await derivePinHash(DEFAULT_PIN, saltHex, PIN_ITERATIONS);
    record = { v: 1, iter: PIN_ITERATIONS, hash: initialHash };
    localStorage.setItem(PIN_PBKDF2_STORAGE_KEY, JSON.stringify(record));
  }
  const candidate = await derivePinHash(enteredPin, saltHex, record.iter || PIN_ITERATIONS);
  return candidate === record.hash;
}

// --- STATE ---
function loadState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (parsed && parsed.layers) return parsed;
  } catch { /* fall through */ }
  return {
    layers: { study: [], reality: [], balance: [] },
    notes: ""
  };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function loadWallpapers() {
  try {
    return JSON.parse(localStorage.getItem(WALLPAPERS_KEY) || "{}") || {};
  } catch {
    return {};
  }
}

let state = loadState();
let activeLayer = "home";
let aiChatHistory = [];

// --- DOM ---
const wallpaperBg = document.getElementById("wallpaper-bg");
const lockScreen = document.getElementById("lock-screen");
const appShell = document.getElementById("app-shell");
const pinForm = document.getElementById("pin-form");
const pinInput = document.getElementById("pin-input");
const pinError = document.getElementById("pin-error");

const layerHome = document.getElementById("layer-home");
const layerDetail = document.getElementById("layer-detail");
const detailLayerTitle = document.getElementById("detail-layer-title");
const layerTaskForm = document.getElementById("layer-task-form");
const layerTaskInput = document.getElementById("layer-task-input");
const layerTaskList = document.getElementById("layer-task-list");
const layerCardsContainer = document.getElementById("layer-cards-container");
const layerEmptyHint = document.getElementById("layer-empty-hint");
const pdfDrawer = document.getElementById("pdf-drawer");

const settingsModal = document.getElementById("settings-modal");
const aiKeyInput = document.getElementById("ai-key-input");
const chatDrawer = document.getElementById("chat-drawer");
const aiMessages = document.getElementById("ai-messages");
const aiForm = document.getElementById("ai-form");
const aiInput = document.getElementById("ai-input");

// --- WALLPAPER & LAYER NAVIGATION ---
function applyWallpaper(layerKey) {
  const custom = loadWallpapers()[layerKey];
  if (custom) {
    wallpaperBg.style.backgroundImage = `url("${custom}")`;
  } else {
    wallpaperBg.style.backgroundImage = LAYER_META[layerKey]?.defaultWallpaper || LAYER_META.home.defaultWallpaper;
  }
}

function openLayer(layerKey) {
  activeLayer = layerKey;
  applyWallpaper(layerKey);

  if (layerKey === "home") {
    layerHome.classList.remove("hidden");
    layerDetail.classList.add("hidden");
    return;
  }

  layerHome.classList.add("hidden");
  layerDetail.classList.remove("hidden");
  detailLayerTitle.textContent = LAYER_META[layerKey]?.title || layerKey;
  renderLayerTasks();
}

document.querySelectorAll("[data-open-layer]").forEach((btn) => {
  btn.addEventListener("click", () => openLayer(btn.dataset.openLayer));
});

document.getElementById("back-home-btn")?.addEventListener("click", () => openLayer("home"));
document.getElementById("open-pdf-drawer-btn")?.addEventListener("click", () => {
  pdfDrawer.classList.toggle("hidden");
  renderPdfList();
});

// --- LIVE CLOCK & TIMER ---
function updateClock() {
  const now = new Date();
  document.getElementById("live-time").textContent = now.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
  document.getElementById("live-date").textContent = now.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short"
  });
}
setInterval(updateClock, 1000);
updateClock();

let timerSeconds = 0;
let timerInterval = null;
function renderTimer() {
  const mins = String(Math.floor(timerSeconds / 60)).padStart(2, "0");
  const secs = String(timerSeconds % 60).padStart(2, "0");
  document.getElementById("timer-display").textContent = `${mins}:${secs}`;
}
document.getElementById("timer-toggle")?.addEventListener("click", () => {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  } else {
    timerInterval = setInterval(() => {
      timerSeconds += 1;
      renderTimer();
    }, 1000);
  }
});
document.getElementById("timer-reset")?.addEventListener("click", () => {
  clearInterval(timerInterval);
  timerInterval = null;
  timerSeconds = 0;
  renderTimer();
});

// --- ADJUSTABLE TASKS & PROGRESS CARDS (Slide 2) ---
function renderLayerTasks() {
  if (activeLayer === "home") return;
  const tasks = state.layers[activeLayer] || [];
  layerTaskList.innerHTML = "";
  layerCardsContainer.innerHTML = "";
  layerEmptyHint.classList.toggle("hidden", tasks.length > 0);

  tasks.forEach((task) => {
    // Left To-Do List item
    const li = document.createElement("li");
    li.className = "todo-item";

    const left = document.createElement("div");
    left.className = "todo-left";

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = task.progress === 100;
    cb.addEventListener("change", () => {
      task.progress = cb.checked ? 100 : 0;
      saveState();
      renderLayerTasks();
    });

    const span = document.createElement("span");
    span.textContent = task.title;
    if (task.progress === 100) span.classList.add("task-done");
    left.append(cb, span);

    const del = document.createElement("button");
    del.type = "button";
    del.className = "btn-danger";
    del.textContent = "×";
    del.addEventListener("click", () => {
      state.layers[activeLayer] = state.layers[activeLayer].filter((t) => t.id !== task.id);
      saveState();
      renderLayerTasks();
    });

    li.append(left, del);
    layerTaskList.appendChild(li);

    // Right Floating Progress Card
    const card = document.createElement("div");
    card.className = "glass-card progress-card";

    const titleEl = document.createElement("div");
    titleEl.className = "progress-card-title";
    titleEl.textContent = task.title;

    const pillWrap = document.createElement("div");
    pillWrap.className = "progress-pill-wrap";
    const fill = document.createElement("div");
    fill.className = "progress-pill-fill";
    fill.style.width = `${task.progress}%`;
    const label = document.createElement("span");
    label.className = "progress-pill-label";
    label.textContent = `progress • ${task.progress}%`;
    pillWrap.append(fill, label);

    const slider = document.createElement("input");
    slider.type = "range";
    slider.min = "0";
    slider.max = "100";
    slider.value = task.progress;
    slider.className = "progress-slider";
    slider.addEventListener("input", () => {
      fill.style.width = `${slider.value}%`;
      label.textContent = `progress • ${slider.value}%`;
    });
    slider.addEventListener("change", () => {
      task.progress = Number(slider.value);
      saveState();
      renderLayerTasks();
    });

    card.append(titleEl, pillWrap, slider);
    layerCardsContainer.appendChild(card);
  });
}

layerTaskForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  const title = (layerTaskInput.value || "").trim();
  if (!title || activeLayer === "home") return;
  state.layers[activeLayer].push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    progress: 0
  });
  saveState();
  layerTaskInput.value = "";
  renderLayerTasks();
});

// --- PDF VAULT (IndexedDB) ---
const PDF_DB_NAME = "WorkspacePDFVault";
const PDF_STORE_NAME = "pdfs";
let currentPdfObjectUrl = null;

function openPdfDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(PDF_DB_NAME, 1);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(PDF_STORE_NAME)) {
        db.createObjectStore(PDF_STORE_NAME, { keyPath: "id", autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function savePdfToDb(file) {
  const db = await openPdfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PDF_STORE_NAME, "readwrite");
    tx.objectStore(PDF_STORE_NAME).add({ name: file.name, size: file.size, blob: file });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getAllPdfsFromDb() {
  const db = await openPdfDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PDF_STORE_NAME, "readonly");
    const req = tx.objectStore(PDF_STORE_NAME).getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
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
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(2)} MB`;
}

async function renderPdfList() {
  const listEl = document.getElementById("pdf-list");
  if (!listEl) return;
  const pdfs = await getAllPdfsFromDb();
  listEl.innerHTML = "";
  if (!pdfs.length) {
    listEl.innerHTML = `<li class="muted small-text">No PDFs saved yet.</li>`;
    return;
  }
  pdfs.forEach((pdf) => {
    const li = document.createElement("li");
    li.className = "todo-item";
    const name = document.createElement("span");
    name.textContent = `${pdf.name} (${formatBytes(pdf.size)})`;
    const actions = document.createElement("div");
    actions.style.display = "flex";
    actions.style.gap = "0.4rem";
    const openBtn = document.createElement("button");
    openBtn.className = "btn-glass";
    openBtn.textContent = "Open";
    openBtn.onclick = () => openPdfViewer(pdf);
    const delBtn = document.createElement("button");
    delBtn.className = "btn-danger";
    delBtn.textContent = "×";
    delBtn.onclick = async () => {
      await deletePdfFromDb(pdf.id);
      renderPdfList();
    };
    actions.append(openBtn, delBtn);
    li.append(name, actions);
    listEl.appendChild(li);
  });
}

function openPdfViewer(pdfRecord) {
  if (currentPdfObjectUrl) URL.revokeObjectURL(currentPdfObjectUrl);
  currentPdfObjectUrl = URL.createObjectURL(pdfRecord.blob);
  document.getElementById("pdf-viewer-title").textContent = pdfRecord.name;
  document.getElementById("pdf-frame").src = currentPdfObjectUrl;
  document.getElementById("pdf-open-tab").href = currentPdfObjectUrl;
  document.getElementById("pdf-viewer-container").classList.remove("hidden");
  pdfDrawer.classList.remove("hidden");
}

document.getElementById("pdf-upload")?.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  await savePdfToDb(file);
  e.target.value = "";
  renderPdfList();
});

document.getElementById("pdf-close-btn")?.addEventListener("click", () => {
  document.getElementById("pdf-viewer-container").classList.add("hidden");
  document.getElementById("pdf-frame").src = "";
});

// --- LOCAL RAG + MCP TOOL LAYER ---
async function retrieveRagContext(query) {
  const tokens = query.toLowerCase().split(/\W+/).filter((w) => w.length > 2);
  const chunks = [];

  for (const [layer, tasks] of Object.entries(state.layers)) {
    tasks.forEach((t) => {
      chunks.push({ source: `layer:${layer}`, text: `Task "${t.title}" (${t.progress}%)` });
    });
  }
  const pdfs = await getAllPdfsFromDb();
  pdfs.forEach((p) => {
    chunks.push({ source: "pdf_vault", text: `Saved PDF "${p.name}" (${formatBytes(p.size)})` });
  });

  if (!chunks.length) return "Workspace is currently empty.";
  const scored = chunks
    .map((c) => ({
      ...c,
      score: tokens.reduce((acc, tk) => acc + (c.text.toLowerCase().includes(tk) ? 1 : 0), 0)
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);

  return scored.map((c) => `[${c.source}] ${c.text}`).join("\n");
}

const MCP_TOOLS = [
  {
    functionDeclarations: [
      {
        name: "add_task",
        description: "Add a task to a layer ('study', 'reality', or 'balance').",
        parameters: {
          type: "OBJECT",
          properties: {
            layer: { type: "STRING", description: "'study', 'reality', or 'balance'" },
            title: { type: "STRING", description: "Task title" }
          },
          required: ["layer", "title"]
        }
      },
      {
        name: "set_progress",
        description: "Update a task's progress percentage (0-100).",
        parameters: {
          type: "OBJECT",
          properties: {
            title: { type: "STRING" },
            progress: { type: "NUMBER" }
          },
          required: ["title", "progress"]
        }
      },
      {
        name: "open_layer",
        description: "Navigate to 'home', 'study', 'reality', or 'balance'.",
        parameters: {
          type: "OBJECT",
          properties: { layer: { type: "STRING" } },
          required: ["layer"]
        }
      },
      {
        name: "open_pdf",
        description: "Open a saved PDF by partial filename.",
        parameters: {
          type: "OBJECT",
          properties: { name: { type: "STRING" } },
          required: ["name"]
        }
      }
    ]
  }
];

async function executeMcpTool(name, args = {}) {
  if (name === "add_task") {
    const layer = state.layers[args.layer] ? args.layer : (activeLayer === "home" ? "study" : activeLayer);
    state.layers[layer].push({ id: `${Date.now()}`, title: String(args.title).trim(), progress: 0 });
    saveState();
    if (activeLayer === layer) renderLayerTasks();
    return { ok: true, layer, title: args.title };
  }
  if (name === "set_progress") {
    const q = String(args.title || "").toLowerCase();
    for (const [layer, tasks] of Object.entries(state.layers)) {
      const match = tasks.find((t) => t.title.toLowerCase().includes(q));
      if (match) {
        match.progress = Math.max(0, Math.min(100, Number(args.progress) || 0));
        saveState();
        if (activeLayer === layer) renderLayerTasks();
        return { ok: true, layer, title: match.title, progress: match.progress };
      }
    }
    return { ok: false, error: "Task not found." };
  }
  if (name === "open_layer") {
    if (LAYER_META[args.layer]) {
      openLayer(args.layer);
      return { ok: true, opened: args.layer };
    }
    return { ok: false, error: "Unknown layer." };
  }
  if (name === "open_pdf") {
    const pdfs = await getAllPdfsFromDb();
    const match = pdfs.find((p) => p.name.toLowerCase().includes(String(args.name).toLowerCase()));
    if (!match) return { ok: false, error: "PDF not found." };
    openPdfViewer(match);
    return { ok: true, opened: match.name };
  }
  return { ok: false, error: `Unknown tool: ${name}` };
}

function appendAiMessage(role, text) {
  const div = document.createElement("div");
  div.className = `ai-msg ai-msg-${role}`;
  div.textContent = text;
  aiMessages.appendChild(div);
  aiMessages.scrollTop = aiMessages.scrollHeight;
  return div;
}

const QUICK_URLS = {
  google: "https://www.google.com",
  youtube: "https://www.youtube.com",
  "yt music": "https://music.youtube.com",
  jiosaavn: "https://jiosaavn.com"
};

function tryInstantLaunch(promptText) {
  const m = promptText.trim().match(/^(?:open|launch)\s+(.+)$/i);
  if (!m) return null;
  const target = m[1].trim().toLowerCase();
  const url =
    QUICK_URLS[target] ||
    (target.startsWith("http")
      ? target
      : `https://www.google.com/search?q=${encodeURIComponent(target)}`);
  window.open(url, "_blank", "noopener");
  return `Opened ${url}`;
}

async function sendToAssistant(promptText) {
  const apiKey = (aiKeyInput.value || "").trim() || localStorage.getItem(GEMINI_KEY_STORAGE) || "";
  if (!apiKey) {
    appendAiMessage("assistant", "Add your Gemini API key in Settings first.");
    return;
  }

  const ragContext = await retrieveRagContext(promptText);
  aiChatHistory.push({ role: "user", parts: [{ text: promptText }] });
  const thinking = appendAiMessage("assistant", "Thinking...");
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    for (let i = 0; i < 3; i++) {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: `You are Phantom's assistant. Current layer: ${activeLayer}. You can use commit_workspace_file to propose file edits to the user's GitHub repo branch (which opens a confirmation modal before writing).
\nRetrieved Workspace Context (RAG):\n${ragContext}` }]
          },
          contents: aiChatHistory,
          tools: MCP_TOOLS
        })
      });
      const data = await res.json();
      if (!res.ok) {
        thinking.remove();
        appendAiMessage("assistant", data?.error?.message || `API error (${res.status}).`);
        return;
      }
      const modelContent = data?.candidates?.[0]?.content;
      const parts = modelContent?.parts || [];
      if (modelContent) aiChatHistory.push(modelContent);

      const calls = parts.filter((p) => p.functionCall).map((p) => p.functionCall);
      if (calls.length) {
        const responses = [];
        for (const call of calls) {
          const out = await executeMcpTool(call.name, call.args);
          responses.push({ functionResponse: { name: call.name, response: out } });
        }
        aiChatHistory.push({ role: "user", parts: responses });
        continue;
      }

      thinking.remove();
      appendAiMessage("assistant", parts.filter((p) => p.text).map((p) => p.text).join("\n") || "Done.");
      return;
    }
  } catch {
    thinking.remove();
    appendAiMessage("assistant", "Network error.");
  }
}

aiForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const txt = (aiInput.value || "").trim();
  if (!txt) return;
  appendAiMessage("user", txt);
  aiInput.value = "";
  await sendToAssistant(txt);
});

// --- UI CONTROLS & SETTINGS ---
document.getElementById("chat-fab")?.addEventListener("click", () => chatDrawer.classList.toggle("hidden"));
document.getElementById("assistant-top-btn")?.addEventListener("click", () => chatDrawer.classList.remove("hidden"));
document.getElementById("chat-close")?.addEventListener("click", () => chatDrawer.classList.add("hidden"));

document.getElementById("settings-btn")?.addEventListener("click", () => {
  aiKeyInput.value = localStorage.getItem(GEMINI_KEY_STORAGE) || "";
  const wp = loadWallpapers();
  document.getElementById("wp-home").value = wp.home || "";
  document.getElementById("wp-study").value = wp.study || "";
  document.getElementById("wp-reality").value = wp.reality || "";
  document.getElementById("wp-balance").value = wp.balance || "";
  settingsModal.classList.remove("hidden");
});
document.getElementById("settings-close")?.addEventListener("click", () => settingsModal.classList.add("hidden"));

aiKeyInput?.addEventListener("change", () => {
  const val = aiKeyInput.value.trim();
  if (val) localStorage.setItem(GEMINI_KEY_STORAGE, val);
  else localStorage.removeItem(GEMINI_KEY_STORAGE);
});

document.getElementById("save-pin-btn")?.addEventListener("click", async () => {
  const nextPin = document.getElementById("new-pin-input").value.trim();
  const status = document.getElementById("pin-save-status");
  if (nextPin.length < 4) {
    status.textContent = "PIN must be at least 4 digits.";
    return;
  }
  await setWorkspacePin(nextPin);
  document.getElementById("new-pin-input").value = "";
  status.textContent = "PIN updated securely (PBKDF2).";
});

document.getElementById("save-wp-btn")?.addEventListener("click", () => {
  localStorage.setItem(
    WALLPAPERS_KEY,
    JSON.stringify({
      home: document.getElementById("wp-home").value.trim(),
      study: document.getElementById("wp-study").value.trim(),
      reality: document.getElementById("wp-reality").value.trim(),
      balance: document.getElementById("wp-balance").value.trim()
    })
  );
  applyWallpaper(activeLayer);
  settingsModal.classList.add("hidden");
});

document.getElementById("lock-btn")?.addEventListener("click", () => {
  sessionStorage.removeItem(SESSION_UNLOCK_KEY);
  settingsModal.classList.add("hidden");
  appShell.classList.add("hidden");
  lockScreen.classList.remove("hidden");
  pinInput.value = "";
  applyWallpaper("home");
});

pinForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  pinError.textContent = "";
  if (await verifyWorkspacePin(pinInput.value.trim())) {
    sessionStorage.setItem(SESSION_UNLOCK_KEY, "true");
    lockScreen.classList.add("hidden");
    appShell.classList.remove("hidden");
    openLayer("home");
  } else {
    pinError.textContent = "Incorrect PIN. Try again.";
  }
});

// Boot
applyWallpaper("home");
if (sessionStorage.getItem(SESSION_UNLOCK_KEY) === "true") {
  lockScreen.classList.add("hidden");
  appShell.classList.remove("hidden");
  openLayer("home");
}

const GH_TOKEN_KEY = "phantom_gh_pat_v1";
const GH_REPO_KEY = "phantom_gh_repo_v1";

async function githubUpsertFile(path, content, message) {
  const token = localStorage.getItem(GH_TOKEN_KEY)?.trim();
  const repo = (localStorage.getItem(GH_REPO_KEY) || "spidey4u/workspace").trim();
  if (!token) throw new Error("Add a fine-grained GitHub PAT in Settings first.");

  const base = `https://api.github.com/repos/${repo}/contents/${path}`;
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "Content-Type": "application/json"
  };

  let sha;
  const existing = await fetch(base, { headers });
  if (existing.ok) {
    const meta = await existing.json();
    sha = meta.sha;
  }

  const bytes = new TextEncoder().encode(content);
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  const b64 = btoa(binary);

  const res = await fetch(base, {
    method: "PUT",
    headers,
    body: JSON.stringify({ message, content: b64, ...(sha ? { sha } : {}) })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `GitHub write failed (${res.status})`);
  }
  return res.json();
}



const GH_TOKEN_KEY = "phantom_gh_pat_v1";
const GH_REPO_KEY = "phantom_gh_repo_v1";
const GH_BRANCH_KEY = "phantom_gh_branch_v1";
const PROTECTED_MAIN_FILES = new Set(["phantom.html", "phantom.css", "app.js"]);
let pendingGhCommit = null;

function getGhConfig() {
  return {
    token: (localStorage.getItem(GH_TOKEN_KEY) || "").trim(),
    repo: (localStorage.getItem(GH_REPO_KEY) || "spidey4u/workspace").trim(),
    branch: (localStorage.getItem(GH_BRANCH_KEY) || "ai-edits").trim()
  };
}

function getOrCreateGhConfirmModal() {
  let modal = document.getElementById("gh-confirm-modal");
  if (modal) return modal;

  modal = document.createElement("div");
  modal.id = "gh-confirm-modal";
  modal.className = "modal hidden";
  modal.innerHTML = `
    <div class="glass-card modal-card">
      <div class="card-header">
        <h3>Confirm GitHub Commit</h3>
        <button id="gh-confirm-close" class="btn-glass" type="button">×</button>
      </div>
      <p id="gh-confirm-meta" class="muted small-text"></p>
      <textarea id="gh-confirm-preview" rows="10" style="font-family: ui-monospace, monospace; font-size: 0.78rem;"></textarea>
      <div style="display: flex; gap: 0.5rem; justify-content: flex-end;">
        <button id="gh-confirm-cancel" class="btn-glass" type="button">Cancel</button>
        <button id="gh-confirm-send" class="btn-primary" type="button">Commit File</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  const close = (val) => {
    modal.classList.add("hidden");
    const resolve = pendingGhCommit;
    pendingGhCommit = null;
    if (resolve) resolve(val);
  };

  modal.querySelector("#gh-confirm-close").onclick = () => close(null);
  modal.querySelector("#gh-confirm-cancel").onclick = () => close(null);
  modal.querySelector("#gh-confirm-send").onclick = () =>
    close(modal.querySelector("#gh-confirm-preview").value);

  return modal;
}

async function githubGetFile(path, branch) {
  const { token, repo } = getGhConfig();
  const url = `https://api.github.com/repos/${repo}/contents/${path}?ref=${encodeURIComponent(branch)}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json"
    }
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub read failed (${res.status})`);
  const data = await res.json();
  const decoded = new TextDecoder().decode(
    Uint8Array.from(atob(data.content.replace(/\n/g, "")), (c) => c.charCodeAt(0))
  );
  return { sha: data.sha, content: decoded };
}

async function ensureBranchExists(branch) {
  const { token, repo } = getGhConfig();
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json"
  };
  const refRes = await fetch(
    `https://api.github.com/repos/${repo}/git/ref/heads/${encodeURIComponent(branch)}`,
    { headers }
  );
  if (refRes.ok) return;

  const repoRes = await fetch(`https://api.github.com/repos/${repo}`, { headers });
  if (!repoRes.ok) throw new Error("Could not inspect repo default branch.");
  const defaultBranch = (await repoRes.json()).default_branch || "main";

  const baseRes = await fetch(
    `https://api.github.com/repos/${repo}/git/ref/heads/${encodeURIComponent(defaultBranch)}`,
    { headers }
  );
  if (!baseRes.ok) throw new Error("Could not read base branch SHA.");
  const baseSha = (await baseRes.json()).object.sha;

  const createRes = await fetch(`https://api.github.com/repos/${repo}/git/refs`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: baseSha })
  });
  if (!createRes.ok) throw new Error(`Could not create branch "${branch}".`);
}

async function handleCommitWorkspaceFile(args = {}) {
  const cfg = getGhConfig();
  if (!cfg.token) return { ok: false, error: "Add a fine-grained GitHub PAT in localStorage (phantom_gh_pat_v1) or Settings first." };

  const path = String(args.path || "").replace(/^\/+/, "").trim();
  const message = String(args.message || "Update from Phantom").trim();
  if (!path) return { ok: false, error: "File path is required." };

  const branch =
    PROTECTED_MAIN_FILES.has(path) && (cfg.branch === "main" || cfg.branch === "master")
      ? "ai-edits"
      : cfg.branch || "ai-edits";

  await ensureBranchExists(branch);
  const existing = await githubGetFile(path, branch);

  const modal = getOrCreateGhConfirmModal();
  const approvedContent = await new Promise((resolve) => {
    pendingGhCommit = resolve;
    modal.querySelector("#gh-confirm-meta").textContent =
      `${cfg.repo} • ${branch}/${path} — "${message}"`;
    modal.querySelector("#gh-confirm-preview").value = String(args.content ?? existing?.content ?? "");
    modal.classList.remove("hidden");
  });

  if (approvedContent === null) {
    return { ok: false, cancelled: true, error: "Commit cancelled by user." };
  }

  const bytes = new TextEncoder().encode(approvedContent);
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  const b64 = btoa(binary);

  const res = await fetch(`https://api.github.com/repos/${cfg.repo}/contents/${path}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      message,
      content: b64,
      branch,
      ...(existing?.sha ? { sha: existing.sha } : {})
    })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    return { ok: false, error: err.message || `GitHub write failed (${res.status}).` };
  }
  const data = await res.json();
  return { ok: true, branch, path, commit: data.commit?.sha?.slice(0, 7) };
}

const MCP_TOOLS = [
  {
    functionDeclarations: [
      {
        name: "add_task",
        description: "Add a task to a layer ('study', 'reality', or 'balance').",
        parameters: {
          type: "OBJECT",
          properties: {
            layer: { type: "STRING", description: "'study', 'reality', or 'balance'" },
            title: { type: "STRING", description: "Task title" }
          },
          required: ["layer", "title"]
        }
      },
      {
        name: "set_progress",
        description: "Update a task's progress percentage (0-100).",
        parameters: {
          type: "OBJECT",
          properties: {
            title: { type: "STRING" },
            progress: { type: "NUMBER" }
          },
          required: ["title", "progress"]
        }
      },
      {
        name: "open_layer",
        description: "Navigate to 'home', 'study', 'reality', or 'balance'.",
        parameters: {
          type: "OBJECT",
          properties: { layer: { type: "STRING" } },
          required: ["layer"]
        }
      },
      {
        name: "open_pdf",
        description: "Open a saved PDF by partial filename.",
        parameters: {
          type: "OBJECT",
          properties: { name: { type: "STRING" } },
          required: ["name"]
        }
      },
      {
        name: "commit_workspace_file",
        description: "Create or update a file in the configured GitHub repository branch after user confirmation.",
        parameters: {
          type: "OBJECT",
          properties: {
            path: { type: "STRING", description: "Repo path, e.g. shortcuts.json" },
            content: { type: "STRING", description: "Full file content" },
            message: { type: "STRING", description: "Commit message" }
          },
          required: ["path", "content", "message"]
        }
      }
    ]
  }
];

async function executeMcpTool(name, args = {}) {
  if (name === "add_task") {
    const layer = state.layers[args.layer] ? args.layer : (activeLayer === "home" ? "study" : activeLayer);
    state.layers[layer].push({ id: `${Date.now()}`, title: String(args.title).trim(), progress: 0 });
    saveState();
    if (activeLayer === layer) renderLayerTasks();
    return { ok: true, layer, title: args.title };
  }
  if (name === "set_progress") {
    const q = String(args.title || "").toLowerCase();
    for (const [layer, tasks] of Object.entries(state.layers)) {
      const match = tasks.find((t) => t.title.toLowerCase().includes(q));
      if (match) {
        match.progress = Math.max(0, Math.min(100, Number(args.progress) || 0));
        saveState();
        if (activeLayer === layer) renderLayerTasks();
        return { ok: true, layer, title: match.title, progress: match.progress };
      }
    }
    return { ok: false, error: "Task not found." };
  }
  if (name === "open_layer") {
    if (LAYER_META[args.layer]) {
      openLayer(args.layer);
      return { ok: true, opened: args.layer };
    }
    return { ok: false, error: "Unknown layer." };
  }
  if (name === "open_pdf") {
    const pdfs = await getAllPdfsFromDb();
    const match = pdfs.find((p) => p.name.toLowerCase().includes(String(args.name).toLowerCase()));
    if (!match) return { ok: false, error: "PDF not found." };
    openPdfViewer(match);
    return { ok: true, opened: match.name };
  }
  if (name === "commit_workspace_file") {
    return handleCommitWorkspaceFile(args);
  }
  return { ok: false, error: `Unknown tool: ${name}` };
}

aiForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const txt = (aiInput.value || "").trim();
  if (!txt) return;
  appendAiMessage("user", txt);
  aiInput.value = "";

  const instant = tryInstantLaunch(txt);
  if (instant) {
    appendAiMessage("assistant", instant);
    return;
  }

  await sendToAssistant(txt);
});
