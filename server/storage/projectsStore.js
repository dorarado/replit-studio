import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(__dirname, "../data");
const STORE_PATH = path.join(DATA_DIR, "projects.json");

export const TEMPLATES = {
  "react-tailwind": {
    label: "React + Tailwind CSS",
    files: {
      "index.html": `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>My Replit App</title>
    <script src="https://cdn.tailwindcss.com"></script>
  </head>
  <body class="bg-slate-950 text-slate-100 min-h-screen">
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>`,
      "src/main.jsx": `import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);`,
      "src/index.css": `body {
  font-family: Inter, system-ui, -apple-system, sans-serif;
  margin: 0;
}`,
      "src/App.jsx": `import React, { useState } from "react";
import { Sparkles, Rocket, CheckCircle2, ArrowRight } from "lucide-react";

export default function App() {
  const [count, setCount] = useState(0);
  const [tasks, setTasks] = useState([
    { id: 1, text: "Type what you want in the Agent chat", done: true },
    { id: 2, text: "Watch files update in real time", done: false },
    { id: 3, text: "Iterate with follow-up prompts", done: false },
  ]);

  const toggleTask = (id) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white p-6 flex items-center justify-center">
      <div className="max-w-xl w-full bg-slate-900/80 border border-slate-800 rounded-2xl p-8 shadow-2xl backdrop-blur">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-400/30 text-indigo-300 text-xs font-medium mb-4">
          <Sparkles className="w-3.5 h-3.5" />
          Live Preview Ready
        </div>
        <h1 className="text-3xl font-bold tracking-tight mb-2">
          Welcome to Your App
        </h1>
        <p className="text-slate-400 text-sm mb-6">
          Describe any app on the left—like a Kanban board, Pomodoro timer,
          expense tracker, or arcade game—and watch it build here.
        </p>

        <div className="space-y-2.5 mb-6">
          {tasks.map((task) => (
            <button
              key={task.id}
              onClick={() => toggleTask(task.id)}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 text-left transition"
            >
              <CheckCircle2
                className={\`w-5 h-5 shrink-0 \${
                  task.done ? "text-emerald-400" : "text-slate-500"
                }\`}
              />
              <span
                className={\`text-sm \${
                  task.done ? "line-through text-slate-400" : "text-slate-100"
                }\`}
              >
                {task.text}
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-slate-800">
          <button
            onClick={() => {
              const next = count + 1;
              setCount(next);
              console.log("Interactive counter clicked:", next);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-medium text-sm transition cursor-pointer"
          >
            <Rocket className="w-4 h-4" />
            Clicks: {count}
            <ArrowRight className="w-4 h-4" />
          </button>
          <span className="text-xs text-slate-500">
            React + Tailwind + Lucide
          </span>
        </div>
      </div>
    </div>
  );
}`,
    },
  },
  "html-js": {
    label: "HTML / CSS / JS",
    files: {
      "index.html": `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Vanilla Web App</title>
    <link rel="stylesheet" href="./styles.css" />
  </head>
  <body>
    <main class="card">
      <span class="badge">HTML + CSS + JS</span>
      <h1>Instant Web Sandbox</h1>
      <p>Edit any file or ask the AI Agent to transform this page.</p>
      <button id="counterBtn">Clicked 0 times</button>
    </main>
    <script src="./app.js"></script>
  </body>
</html>`,
      "styles.css": `* {
  box-sizing: border-box;
}

body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at top, #1e293b, #0f172a);
  color: #f8fafc;
  font-family: system-ui, -apple-system, sans-serif;
}

.card {
  width: min(460px, 92vw);
  padding: 2rem;
  border-radius: 1rem;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(148, 163, 184, 0.2);
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.4);
}

.badge {
  display: inline-block;
  font-size: 0.75rem;
  font-weight: 600;
  padding: 0.25rem 0.75rem;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.15);
  color: #38bdf8;
}

button {
  margin-top: 1rem;
  padding: 0.75rem 1.25rem;
  border: 0;
  border-radius: 0.75rem;
  background: #0284c7;
  color: white;
  font-weight: 600;
  cursor: pointer;
}

button:hover {
  background: #0369a1;
}`,
      "app.js": `let clicks = 0;
const btn = document.getElementById("counterBtn");

btn.addEventListener("click", () => {
  clicks += 1;
  btn.textContent = \`Clicked \${clicks} time\${clicks === 1 ? "" : "s"}\`;
  console.log("Counter updated:", clicks);
});`,
    },
  },
};

function makeId(prefix = "id") {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function createInitialProject(name = "Starter Studio App", template = "react-tailwind") {
  const tpl = TEMPLATES[template] || TEMPLATES["react-tailwind"];
  const now = new Date().toISOString();
  const files = { ...tpl.files };
  return {
    id: makeId("proj"),
    name,
    template: TEMPLATES[template] ? template : "react-tailwind",
    files,
    messages: [
      {
        id: makeId("msg"),
        role: "assistant",
        content:
          "Welcome! Tell me what app you want to build—I'll write the code across your project files and stream it straight to the live preview. You can also ask follow-up edits anytime.",
        timestamp: now,
      },
    ],
    snapshots: [
      {
        id: makeId("snap"),
        label: "Initial template",
        timestamp: now,
        files: { ...files },
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
}

async function ensureStore() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed.projects) && parsed.projects.length > 0) {
      return parsed;
    }
  } catch {
    // Initialize store below
  }
  const initial = { projects: [createInitialProject()] };
  await fs.writeFile(STORE_PATH, JSON.stringify(initial, null, 2), "utf8");
  return initial;
}

async function writeStore(data) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(STORE_PATH, JSON.stringify(data, null, 2), "utf8");
}

export async function listProjects() {
  const store = await ensureStore();
  return store.projects.map(({ id, name, template, createdAt, updatedAt, files }) => ({
    id,
    name,
    template,
    fileCount: Object.keys(files || {}).length,
    createdAt,
    updatedAt,
  }));
}

export async function getProject(id) {
  const store = await ensureStore();
  return store.projects.find((p) => p.id === id) || null;
}

export async function createProject({ name, template = "react-tailwind" }) {
  const store = await ensureStore();
  const project = createInitialProject(name || "Untitled App", template);
  store.projects.unshift(project);
  await writeStore(store);
  return project;
}

export async function updateProject(id, patch) {
  const store = await ensureStore();
  const idx = store.projects.findIndex((p) => p.id === id);
  if (idx === -1) return null;
  const current = store.projects[idx];
  const updated = {
    ...current,
    ...patch,
    id: current.id,
    updatedAt: new Date().toISOString(),
  };
  store.projects[idx] = updated;
  await writeStore(store);
  return updated;
}

export async function createSnapshot(id, label, files) {
  const store = await ensureStore();
  const idx = store.projects.findIndex((p) => p.id === id);
  if (idx === -1) return null;
  const project = store.projects[idx];
  const snapshot = {
    id: makeId("snap"),
    label: label || "Checkpoint",
    timestamp: new Date().toISOString(),
    files: { ...(files || project.files) },
  };
  const snapshots = [snapshot, ...(project.snapshots || [])].slice(0, 25);
  project.snapshots = snapshots;
  project.updatedAt = snapshot.timestamp;
  await writeStore(store);
  return snapshot;
}

export async function deleteProject(id) {
  const store = await ensureStore();
  const filtered = store.projects.filter((p) => p.id !== id);
  if (filtered.length === store.projects.length) return false;
  if (filtered.length === 0) {
    filtered.push(createInitialProject());
  }
  await writeStore({ projects: filtered });
  return true;
}
