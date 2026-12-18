function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function titleFromPrompt(prompt) {
  const cleaned = prompt
    .replace(/^(build|create|make|generate|design|write)\s+(me\s+)?(a|an|the)?\s*/i, "")
    .replace(/^(simple|modern|clean|interactive|responsive)\s+/i, "")
    .trim();
  if (!cleaned) return "Studio App";
  return cleaned
    .split(/\s+/)
    .slice(0, 4)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function applyIterativeModification(prompt, files, template) {
  const lower = prompt.toLowerCase();
  const nextFiles = { ...files };
  const changes = [];
  const notes = [];

  if (template === "react-tailwind" && nextFiles["src/App.jsx"]) {
    const originalCode = nextFiles["src/App.jsx"];
    let code = originalCode;

    // Theme swaps
    if (/\b(light\s*mode|light\s*theme|white\s*background)\b/i.test(lower)) {
      const updated = code
        .replace(/bg-slate-950/g, "bg-slate-50")
        .replace(/bg-slate-900\/80/g, "bg-white/95")
        .replace(/bg-slate-900/g, "bg-white")
        .replace(/bg-slate-800\/60/g, "bg-slate-100")
        .replace(/bg-slate-800/g, "bg-slate-100")
        .replace(/text-white/g, "text-slate-900")
        .replace(/text-slate-100/g, "text-slate-900")
        .replace(/text-slate-400/g, "text-slate-600")
        .replace(/border-slate-800/g, "border-slate-200")
        .replace(/border-slate-700\/60/g, "border-slate-200")
        .replace(/from-slate-950 via-slate-900 to-indigo-950/g, "from-slate-50 via-white to-indigo-50");
      if (updated !== code) {
        code = updated;
        notes.push("Switched the palette to a crisp light theme");
        changes.push("src/App.jsx");
      }
    } else if (/\b(dark\s*mode|dark\s*theme)\b/i.test(lower)) {
      const updated = code
        .replace(/bg-slate-50/g, "bg-slate-950")
        .replace(/bg-white\/95/g, "bg-slate-900/80")
        .replace(/bg-white/g, "bg-slate-900")
        .replace(/text-slate-900/g, "text-white")
        .replace(/border-slate-200/g, "border-slate-800");
      if (updated !== code) {
        code = updated;
        notes.push("Switched the palette to dark mode");
        changes.push("src/App.jsx");
      }
    }

    // Accent color swaps
    const colorMap = [
      [/\b(emerald|green)\b/i, "emerald"],
      [/\b(purple|violet)\b/i, "purple"],
      [/\b(rose|pink|red)\b/i, "rose"],
      [/\b(amber|orange|gold)\b/i, "amber"],
      [/\b(cyan|teal|blue|sky)\b/i, "cyan"],
    ];
    for (const [regex, targetColor] of colorMap) {
      if (regex.test(lower)) {
        const updated = code.replace(
          /\b(indigo|emerald|purple|rose|amber|cyan|sky|blue)-(400|500|600|950)\b/g,
          `${targetColor}-$2`
        );
        if (updated !== code) {
          code = updated;
          notes.push(`Updated primary accent color to ${targetColor}`);
          if (!changes.includes("src/App.jsx")) changes.push("src/App.jsx");
        }
        break;
      }
    }

    // Title rename
    const titleMatch = prompt.match(/(?:title|heading|name)\s+(?:to|=|:)\s*["']?([^"'\n]+)["']?/i);
    if (titleMatch) {
      const newTitle = titleMatch[1].trim();
      const updated = code.replace(/<h1([^>]*)>[\s\S]*?<\/h1>/, `<h1$1>${newTitle}</h1>`);
      if (updated !== code) {
        code = updated;
        notes.push(`Renamed heading to "${newTitle}"`);
        if (!changes.includes("src/App.jsx")) changes.push("src/App.jsx");
      }
    }

    // Neon glow effect
    if (/\b(neon|glow|cyberpunk)\b/i.test(lower)) {
      const updated = code.replace(
        /shadow-2xl/g,
        "shadow-[0_0_45px_rgba(99,102,241,0.35)]"
      );
      if (updated !== code) {
        code = updated;
        notes.push("Added neon ambient glow styling");
        if (!changes.includes("src/App.jsx")) changes.push("src/App.jsx");
      }
    }

    if (changes.length > 0 && code !== originalCode) {
      return {
        matched: true,
        plan: notes.map((n) => `- ${n}`).join("\n"),
        files: Object.fromEntries(changes.map((p) => [p, code])),
        summary: `**Completed:** ${notes.join(". ")}.\n\n- **Updated:** ${changes.map((c) => `\`${c}\``).join(", ")}`,
      };
    }
  }

  return { matched: false };
}

function buildPomodoroFiles() {
  return {
    "src/App.jsx": `import React, { useState, useEffect } from "react";
import { Play, Pause, RotateCcw, Coffee, Flame, Plus, CheckCircle2, Trash2 } from "lucide-react";

const MODES = {
  focus: { label: "Focus", minutes: 25, color: "text-rose-400", ring: "stroke-rose-500", bg: "bg-rose-500" },
  short: { label: "Short Break", minutes: 5, color: "text-emerald-400", ring: "stroke-emerald-500", bg: "bg-emerald-500" },
  long: { label: "Long Break", minutes: 15, color: "text-sky-400", ring: "stroke-sky-500", bg: "bg-sky-500" },
};

export default function App() {
  const [mode, setMode] = useState("focus");
  const [secondsLeft, setSecondsLeft] = useState(MODES.focus.minutes * 60);
  const [running, setRunning] = useState(false);
  const [sessions, setSessions] = useState(2);
  const [taskInput, setTaskInput] = useState("");
  const [tasks, setTasks] = useState([
    { id: 1, title: "Design app architecture", done: true },
    { id: 2, title: "Implement live preview pipeline", done: false },
  ]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          if (mode === "focus") setSessions((s) => s + 1);
          console.log("Timer completed:", mode);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, mode]);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setRunning(false);
    setSecondsLeft(MODES[nextMode].minutes * 60);
    console.log("Switched mode to:", nextMode);
  };

  const total = MODES[mode].minutes * 60;
  const progress = ((total - secondsLeft) / total) * 100;
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");
  const circumference = 2 * Math.PI * 88;
  const dashOffset = circumference * (1 - progress / 100);

  const addTask = (e) => {
    e.preventDefault();
    if (!taskInput.trim()) return;
    setTasks((prev) => [...prev, { id: Date.now(), title: taskInput.trim(), done: false }]);
    setTaskInput("");
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 flex items-center justify-center">
      <div className="max-w-3xl w-full grid md:grid-cols-2 gap-6">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col items-center">
          <div className="flex gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800 mb-6">
            {Object.entries(MODES).map(([key, cfg]) => (
              <button
                key={key}
                onClick={() => switchMode(key)}
                className={\`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer \${
                  mode === key ? "bg-slate-800 text-white" : "text-slate-400 hover:text-slate-200"
                }\`}
              >
                {cfg.label}
              </button>
            ))}
          </div>

          <div className="relative w-52 h-52 flex items-center justify-center mb-6">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 200 200">
              <circle cx="100" cy="100" r="88" className="stroke-slate-800" strokeWidth="10" fill="none" />
              <circle
                cx="100"
                cy="100"
                r="88"
                className={\`\${MODES[mode].ring} transition-all duration-500\`}
                strokeWidth="10"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
              />
            </svg>
            <div className="absolute text-center">
              <div className="text-4xl font-mono font-bold tracking-tight">{mins}:{secs}</div>
              <div className={\`text-xs font-medium mt-1 \${MODES[mode].color}\`}>{MODES[mode].label}</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setRunning((r) => !r)}
              className={\`inline-flex items-center gap-2 px-6 py-2.5 rounded-xl font-semibold text-sm text-white transition cursor-pointer \${MODES[mode].bg} hover:opacity-90\`}
            >
              {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {running ? "Pause" : "Start"}
            </button>
            <button
              onClick={() => {
                setRunning(false);
                setSecondsLeft(MODES[mode].minutes * 60);
              }}
              className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
              title="Reset timer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-6 flex items-center gap-4 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-amber-400" />
              {sessions} focus sessions completed
            </span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-lg flex items-center gap-2">
              <Coffee className="w-5 h-5 text-rose-400" />
              Session Tasks
            </h2>
            <span className="text-xs text-slate-400">
              {tasks.filter((t) => t.done).length}/{tasks.length} done
            </span>
          </div>

          <form onSubmit={addTask} className="flex gap-2 mb-4">
            <input
              value={taskInput}
              onChange={(e) => setTaskInput(e.target.value)}
              placeholder="Add focus task..."
              className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-rose-500"
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </form>

          <div className="space-y-2 flex-1 overflow-auto">
            {tasks.map((task) => (
              <div
                key={task.id}
                className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-950/70 border border-slate-800/80"
              >
                <button
                  onClick={() =>
                    setTasks((prev) =>
                      prev.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t))
                    )
                  }
                  className="flex items-center gap-2.5 text-left flex-1 cursor-pointer"
                >
                  <CheckCircle2
                    className={\`w-4 h-4 shrink-0 \${task.done ? "text-emerald-400" : "text-slate-600"}\`}
                  />
                  <span className={\`text-sm \${task.done ? "line-through text-slate-500" : "text-slate-200"}\`}>
                    {task.title}
                  </span>
                </button>
                <button
                  onClick={() => setTasks((prev) => prev.filter((t) => t.id !== task.id))}
                  className="text-slate-500 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}`,
  };
}

function buildKanbanFiles() {
  return {
    "src/App.jsx": `import React, { useState } from "react";
import { Plus, ArrowRight, ArrowLeft, Trash2, Kanban, Search } from "lucide-react";

const COLUMNS = [
  { id: "todo", title: "To Do", dot: "bg-slate-400" },
  { id: "doing", title: "In Progress", dot: "bg-amber-400" },
  { id: "done", title: "Done", dot: "bg-emerald-400" },
];

const INITIAL_CARDS = [
  { id: 1, title: "Design database schema", tag: "Backend", col: "todo" },
  { id: 2, title: "Build responsive navbar", tag: "UI", col: "doing" },
  { id: 3, title: "Set up project workspace", tag: "Setup", col: "done" },
];

export default function App() {
  const [cards, setCards] = useState(INITIAL_CARDS);
  const [title, setTitle] = useState("");
  const [tag, setTag] = useState("Feature");
  const [query, setQuery] = useState("");

  const addCard = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    const item = { id: Date.now(), title: title.trim(), tag, col: "todo" };
    setCards((prev) => [item, ...prev]);
    setTitle("");
    console.log("Added Kanban card:", item.title);
  };

  const moveCard = (id, dir) => {
    const order = ["todo", "doing", "done"];
    setCards((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const idx = order.indexOf(c.col) + dir;
        if (idx < 0 || idx >= order.length) return c;
        return { ...c, col: order[idx] };
      })
    );
  };

  const filtered = cards.filter((c) =>
    c.title.toLowerCase().includes(query.toLowerCase()) ||
    c.tag.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6">
      <div className="max-w-5xl mx-auto">
        <header className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-500/20 text-indigo-400">
              <Kanban className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Sprint Kanban Board</h1>
              <p className="text-xs text-slate-400">{cards.length} total tasks</p>
            </div>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter cards..."
              className="pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>
        </header>

        <form onSubmit={addCard} className="flex flex-wrap gap-2 mb-6 bg-slate-900/70 p-3 rounded-2xl border border-slate-800">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="New task title..."
            className="flex-1 min-w-[200px] bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:border-indigo-500"
          />
          <select
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
          >
            <option>Feature</option>
            <option>UI</option>
            <option>Backend</option>
            <option>Bug</option>
          </select>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-medium cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Task
          </button>
        </form>

        <div className="grid md:grid-cols-3 gap-4">
          {COLUMNS.map((col, colIdx) => {
            const colCards = filtered.filter((c) => c.col === col.id);
            return (
              <div key={col.id} className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 min-h-[340px]">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <span className={\`w-2.5 h-2.5 rounded-full \${col.dot}\`} />
                    {col.title}
                  </div>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">
                    {colCards.length}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {colCards.map((card) => (
                    <div
                      key={card.id}
                      className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition"
                    >
                      <span className="inline-block text-[11px] font-medium px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-300 mb-2">
                        {card.tag}
                      </span>
                      <p className="text-sm font-medium mb-3">{card.title}</p>
                      <div className="flex items-center justify-between text-slate-500">
                        <div className="flex gap-1">
                          {colIdx > 0 && (
                            <button
                              onClick={() => moveCard(card.id, -1)}
                              className="p-1 rounded hover:bg-slate-800 hover:text-slate-200 cursor-pointer"
                              title="Move left"
                            >
                              <ArrowLeft className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {colIdx < COLUMNS.length - 1 && (
                            <button
                              onClick={() => moveCard(card.id, 1)}
                              className="p-1 rounded hover:bg-slate-800 hover:text-slate-200 cursor-pointer"
                              title="Move right"
                            >
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <button
                          onClick={() => setCards((prev) => prev.filter((c) => c.id !== card.id))}
                          className="p-1 rounded hover:bg-slate-800 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}`,
  };
}

function buildExpenseFiles() {
  return {
    "src/App.jsx": `import React, { useState } from "react";
import { Wallet, TrendingUp, TrendingDown, Plus, Trash2 } from "lucide-react";

export default function App() {
  const [items, setItems] = useState([
    { id: 1, title: "Client Freelance Project", amount: 1800, type: "income", category: "Income" },
    { id: 2, title: "Cloud Hosting & API", amount: 48, type: "expense", category: "Infra" },
    { id: 3, title: "Coffee & Workspace", amount: 24, type: "expense", category: "Food" },
  ]);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState("expense");
  const [category, setCategory] = useState("Food");

  const income = items.filter((i) => i.type === "income").reduce((a, b) => a + b.amount, 0);
  const expense = items.filter((i) => i.type === "expense").reduce((a, b) => a + b.amount, 0);
  const balance = income - expense;

  const addItem = (e) => {
    e.preventDefault();
    const num = parseFloat(amount);
    if (!title.trim() || isNaN(num) || num <= 0) return;
    setItems((prev) => [
      { id: Date.now(), title: title.trim(), amount: num, type, category },
      ...prev,
    ]);
    setTitle("");
    setAmount("");
    console.log("Recorded transaction:", title, num, type);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-400">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Expense & Budget Tracker</h1>
            <p className="text-xs text-slate-400">Real-time cashflow overview</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <span className="text-xs text-slate-400">Net Balance</span>
            <div className="text-2xl font-bold mt-1">\${balance.toFixed(2)}</div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <span className="text-xs text-slate-400 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" /> Income
            </span>
            <div className="text-2xl font-bold text-emerald-400 mt-1">+\${income.toFixed(2)}</div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <span className="text-xs text-slate-400 flex items-center gap-1">
              <TrendingDown className="w-3.5 h-3.5 text-rose-400" /> Expenses
            </span>
            <div className="text-2xl font-bold text-rose-400 mt-1">-\${expense.toFixed(2)}</div>
          </div>
        </div>

        <form onSubmit={addItem} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 grid sm:grid-cols-4 gap-2.5">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Description"
            className="sm:col-span-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
          />
          <input
            type="number"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Amount"
            className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm"
          />
          <div className="flex gap-2">
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-2 py-2 text-sm"
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
            <button
              type="submit"
              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </form>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl divide-y divide-slate-800">
          {items.map((item) => (
            <div key={item.id} className="flex items-center justify-between px-4 py-3">
              <div>
                <div className="text-sm font-medium">{item.title}</div>
                <div className="text-xs text-slate-500">{item.category}</div>
              </div>
              <div className="flex items-center gap-3">
                <span
                  className={\`font-mono font-semibold text-sm \${
                    item.type === "income" ? "text-emerald-400" : "text-rose-400"
                  }\`}
                >
                  {item.type === "income" ? "+" : "-"}\${item.amount.toFixed(2)}
                </span>
                <button
                  onClick={() => setItems((prev) => prev.filter((i) => i.id !== item.id))}
                  className="text-slate-500 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}`,
  };
}

function buildSnakeFiles() {
  return {
    "src/App.jsx": `import React, { useState, useEffect, useCallback } from "react";
import {
  Gamepad2,
  RotateCcw,
  Play,
  Pause,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";

const GRID = 16;
const INIT_SNAKE = [{ x: 8, y: 8 }, { x: 7, y: 8 }];

export default function App() {
  const [snake, setSnake] = useState(INIT_SNAKE);
  const [dir, setDir] = useState({ x: 1, y: 0 });
  const [food, setFood] = useState({ x: 12, y: 8 });
  const [running, setRunning] = useState(true);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);

  const steer = useCallback((next) => {
    setDir((prev) => {
      if (next.x === -prev.x && next.y === -prev.y) return prev;
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    setSnake(INIT_SNAKE);
    setDir({ x: 1, y: 0 });
    setFood({ x: 12, y: 8 });
    setScore(0);
    setGameOver(false);
    setRunning(true);
    console.log("Neon Snake restarted");
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowUp") steer({ x: 0, y: -1 });
      if (e.key === "ArrowDown") steer({ x: 0, y: 1 });
      if (e.key === "ArrowLeft") steer({ x: -1, y: 0 });
      if (e.key === "ArrowRight") steer({ x: 1, y: 0 });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [steer]);

  useEffect(() => {
    if (!running || gameOver) return;
    const id = setInterval(() => {
      setSnake((prev) => {
        const head = { x: prev[0].x + dir.x, y: prev[0].y + dir.y };
        if (
          head.x < 0 ||
          head.y < 0 ||
          head.x >= GRID ||
          head.y >= GRID ||
          prev.some((s) => s.x === head.x && s.y === head.y)
        ) {
          setGameOver(true);
          setRunning(false);
          console.log("Game over! Final score:", score);
          return prev;
        }
        const next = [head, ...prev];
        if (head.x === food.x && head.y === food.y) {
          setScore((s) => s + 10);
          setFood({
            x: Math.floor(Math.random() * GRID),
            y: Math.floor(Math.random() * GRID),
          });
        } else {
          next.pop();
        }
        return next;
      });
    }, 135);
    return () => clearInterval(id);
  }, [running, gameOver, dir, food, score]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 flex flex-col items-center justify-center">
      <div className="bg-slate-900/95 border border-emerald-500/30 rounded-2xl p-5 shadow-[0_0_45px_rgba(16,185,129,0.22)]">
        <div className="flex items-center justify-between mb-4 gap-4">
          <div className="flex items-center gap-2 font-bold text-emerald-300">
            <Gamepad2 className="w-5 h-5 text-emerald-400" />
            Neon Snake
          </div>
          <div className="font-mono text-sm px-3 py-1 rounded-lg bg-slate-950 border border-emerald-500/30 text-emerald-400">
            Score: {score}
          </div>
        </div>

        <div
          className="grid bg-slate-950 border border-emerald-500/25 rounded-xl overflow-hidden mx-auto"
          style={{
            gridTemplateColumns: \`repeat(\${GRID}, 18px)\`,
            gridTemplateRows: \`repeat(\${GRID}, 18px)\`,
          }}
        >
          {Array.from({ length: GRID * GRID }).map((_, idx) => {
            const x = idx % GRID;
            const y = Math.floor(idx / GRID);
            const isHead = snake[0].x === x && snake[0].y === y;
            const isBody = snake.some((s, i) => i > 0 && s.x === x && s.y === y);
            const isFood = food.x === x && food.y === y;
            return (
              <div
                key={idx}
                className={
                  isHead
                    ? "bg-emerald-400 rounded-sm shadow-[0_0_10px_#34d399]"
                    : isBody
                    ? "bg-emerald-500/75 rounded-sm"
                    : isFood
                    ? "bg-rose-500 rounded-full scale-75 shadow-[0_0_10px_#f43f5e]"
                    : "border border-slate-900/60"
                }
              />
            );
          })}
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <button
            onClick={() => (gameOver ? reset() : setRunning((r) => !r))}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-sm font-medium cursor-pointer"
          >
            {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {gameOver ? "Play Again" : running ? "Pause" : "Resume"}
          </button>
          <button
            onClick={reset}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            title="Restart"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        {/* Touch D-Pad for Mobile Phones */}
        <div className="mt-4 grid grid-cols-3 gap-1.5 w-36 mx-auto">
          <div />
          <button
            onClick={() => steer({ x: 0, y: -1 })}
            className="p-2.5 rounded-xl bg-slate-800 active:bg-emerald-600 flex items-center justify-center cursor-pointer"
            aria-label="Up"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
          <div />
          <button
            onClick={() => steer({ x: -1, y: 0 })}
            className="p-2.5 rounded-xl bg-slate-800 active:bg-emerald-600 flex items-center justify-center cursor-pointer"
            aria-label="Left"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => steer({ x: 0, y: 1 })}
            className="p-2.5 rounded-xl bg-slate-800 active:bg-emerald-600 flex items-center justify-center cursor-pointer"
            aria-label="Down"
          >
            <ArrowDown className="w-4 h-4" />
          </button>
          <button
            onClick={() => steer({ x: 1, y: 0 })}
            className="p-2.5 rounded-xl bg-slate-800 active:bg-emerald-600 flex items-center justify-center cursor-pointer"
            aria-label="Right"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[11px] text-slate-500 mt-3 text-center">
          Use Arrow Keys or the touch D-pad to steer
        </p>
      </div>
    </div>
  );
}`,
  };
}

function buildGenericCustomFiles(prompt) {
  const title = titleFromPrompt(prompt);
  return {
    "src/components/StatsBar.jsx": `import React from "react";
import { Layers, CheckCircle2, Clock } from "lucide-react";

export default function StatsBar({ items }) {
  const completed = items.filter((i) => i.completed).length;
  const active = items.length - completed;

  return (
    <div className="grid grid-cols-3 gap-3 mb-6">
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3.5">
        <div className="text-xs text-slate-400 flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-indigo-400" /> Total
        </div>
        <div className="text-xl font-bold mt-1">{items.length}</div>
      </div>
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3.5">
        <div className="text-xs text-slate-400 flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-amber-400" /> Active
        </div>
        <div className="text-xl font-bold mt-1">{active}</div>
      </div>
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3.5">
        <div className="text-xs text-slate-400 flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Completed
        </div>
        <div className="text-xl font-bold mt-1">{completed}</div>
      </div>
    </div>
  );
}`,
    "src/App.jsx": `import React, { useState } from "react";
import { Sparkles, Plus, Search, CheckCircle2, Trash2 } from "lucide-react";
import StatsBar from "./components/StatsBar.jsx";

export default function App() {
  const [items, setItems] = useState([
    { id: 1, title: "Core workflow initialized", tag: "High", completed: true },
    { id: 2, title: "Customize layout & interactions", tag: "Medium", completed: false },
    { id: 3, title: "Connect AI provider key for custom codegen", tag: "Tip", completed: false },
  ]);
  const [input, setInput] = useState("");
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");

  const addItem = (e) => {
    e.preventDefault();
    if (!input.trim()) return;
    const next = { id: Date.now(), title: input.trim(), tag: "New", completed: false };
    setItems((prev) => [next, ...prev]);
    setInput("");
    console.log("Created item:", next.title);
  };

  const visible = items.filter((item) => {
    const matchFilter =
      filter === "all" ||
      (filter === "active" && !item.completed) ||
      (filter === "done" && item.completed);
    const matchQuery = item.title.toLowerCase().includes(query.toLowerCase());
    return matchFilter && matchQuery;
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-slate-100 p-6">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-400/20 mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              Generated App
            </span>
            <h1 className="text-2xl font-bold tracking-tight">${title}</h1>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search..."
              className="pl-9 pr-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <StatsBar items={items} />

        <form onSubmit={addItem} className="flex gap-2 mb-4">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Add a new entry..."
            className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-medium text-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </form>

        <div className="flex gap-2 mb-4">
          {["all", "active", "done"].map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={\`px-3 py-1 rounded-lg text-xs font-medium capitalize cursor-pointer \${
                filter === tab ? "bg-indigo-600 text-white" : "bg-slate-900 text-slate-400 hover:text-white"
              }\`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          {visible.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-900/80 border border-slate-800"
            >
              <button
                onClick={() =>
                  setItems((prev) =>
                    prev.map((i) => (i.id === item.id ? { ...i, completed: !i.completed } : i))
                  )
                }
                className="flex items-center gap-3 text-left flex-1 cursor-pointer"
              >
                <CheckCircle2
                  className={\`w-5 h-5 shrink-0 \${
                    item.completed ? "text-emerald-400" : "text-slate-600"
                  }\`}
                />
                <span className={\`text-sm \${item.completed ? "line-through text-slate-500" : ""}\`}>
                  {item.title}
                </span>
              </button>
              <button
                onClick={() => setItems((prev) => prev.filter((i) => i.id !== item.id))}
                className="text-slate-500 hover:text-rose-400 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}`,
  };
}

function buildConversationalReply(prompt, currentFiles, template) {
  const lower = prompt.toLowerCase().trim();
  const fileNames = Object.keys(currentFiles || {});
  const fileListText = fileNames.length > 0 ? fileNames.map((f) => `\`${f}\``).join(", ") : "none yet";

  if (/^(hi|hello|hey|yo|sup|good\s*(morning|afternoon|evening)|how\s+are\s+you)\b[!.?]*$/i.test(lower)) {
    return {
      steps: [
        "Checking workspace context",
        "Preparing assistant response",
      ],
      summary:
        `Hi! I'm **Replit Agent**, ready to help you build, edit, and debug your **${template}** project.\n\n` +
        `- **Current files:** ${fileListText}\n` +
        `- **What I can do:** Build full apps from a prompt, tweak themes/colors/headings, explain or review your project files, and auto-fix runtime errors.\n\n` +
        `Try asking me to build something (like *"Build a Pomodoro timer"* or *"Switch to light mode"*) or ask any question about your app!`,
    };
  }

  if (/\b(what\s+(files|code)|list\s+files|project\s+structure|explain|summarize|summary|overview|review)\b/i.test(lower)) {
    const details = fileNames.map((name) => {
      const lines = String(currentFiles[name] || "").split("\n").length;
      return `- \`${name}\` (${lines} lines)`;
    });
    return {
      steps: [
        `Inspecting ${fileNames.length} project file(s)`,
        "Analyzing project structure and stack",
        "Summarizing findings",
      ],
      summary:
        `Here is a summary of your current **${template}** project:\n\n` +
        (details.length > 0 ? details.join("\n") : "- No files in workspace yet.") +
        `\n\nAsk me to modify any of these files, add a new component, or explain a specific feature.`,
    };
  }

  if (/\b(help|what\s+can\s+you\s+do|how\s+do\s+i|capabilities|connect\s+ai|api\s+key)\b/i.test(lower)) {
    return {
      steps: [
        "Reviewing available agent capabilities",
        "Preparing usage guide",
      ],
      summary:
        `**How to work with me:**\n\n` +
        `1. **Build & Edit:** Describe an app or UI change and I'll plan it, show each step, update your files, and refresh the Live Preview.\n` +
        `2. **Live Debugging:** If the preview hits a compile or runtime error, tap **Fix Bug** (or keep **Auto-Fix ON**) and I'll diagnose and patch it.\n` +
        `3. **Full Frontier AI:** Open **Settings** (gear icon) to connect **Gemini, OpenAI, Anthropic, OpenRouter, Groq, Together, or Local Ollama** for unrestricted custom code generation.\n\n` +
        `Current workspace files: ${fileListText}.`,
    };
  }

  if (/\b(deploy|phone|mobile|host|launch|publish)\b/i.test(lower) && !/\b(build|create|make|generate)\b/i.test(lower)) {
    return {
      steps: [
        "Checking project deployment readiness",
        "Summarizing mobile launch options",
      ],
      summary:
        `To launch your app on your phone:\n\n` +
        `- **Same Wi-Fi:** Tap the **Phone** icon in the top bar for your local LAN URL.\n` +
        `- **24/7 Cloud URL:** Push to GitHub and deploy with \`render.yaml\` (Render) or \`Dockerfile\` (Railway / Fly.io).\n` +
        `- **Install on Home Screen:** Open the live URL in **Safari (iOS)** or **Chrome (Android)** and choose **Add to Home Screen**.\n\n` +
        `You can also tap the **Download** button to export a standalone HTML bundle of your current preview!`,
    };
  }

  return null;
}

function selectDemoPlanAndFiles(prompt, currentFiles, template) {
  const lower = prompt.toLowerCase();

  // Handle conversational queries without overwriting project files
  const conversational = buildConversationalReply(prompt, currentFiles, template);
  if (conversational) {
    return {
      isConversation: true,
      steps: conversational.steps,
      files: {},
      summary: conversational.summary,
    };
  }

  // Only treat as an iterative tweak when the user is NOT asking to build/create a new app
  const isNewBuildIntent = /\b(build|create|make|generate|new|design|write)\b/i.test(lower);
  if (!isNewBuildIntent) {
    const iterative = applyIterativeModification(prompt, currentFiles, template);
    if (iterative.matched) {
      return {
        ...iterative,
        steps: [
          "Inspecting existing project files",
          "Applying requested style & content updates",
          "Verifying updated code structure",
        ],
      };
    }
  }

  if (/\b(pomodoro|timer|countdown|focus)\b/i.test(lower)) {
    return {
      plan: "- Create circular SVG Pomodoro timer with Focus, Short Break, and Long Break modes\n- Add session counter and integrated task checklist\n- Wire live preview interactions and console logs",
      steps: [
        "Designing Pomodoro state machine and timer intervals",
        "Creating SVG progress ring & task checklist UI in src/App.jsx",
        "Verifying responsive mobile layout",
      ],
      files: buildPomodoroFiles(),
      summary:
        `**Completed:** Built a Pomodoro Focus Timer app.\n\n` +
        `- **Updated:** \`src/App.jsx\`\n` +
        `- **Features:** Animated circular SVG progress ring, Focus / Short Break / Long Break modes, session counter, and an interactive task checklist.\n` +
        `- **Next:** Tap **Preview** (or **Run**) to start the timer. *(Tip: Connect Gemini, OpenAI, Anthropic, or OpenRouter in Settings for custom AI code generation on any prompt.)*`,
    };
  }

  if (/\b(kanban|board|trello|sprint|columns)\b/i.test(lower)) {
    return {
      plan: "- Build 3-column Kanban board (To Do, In Progress, Done)\n- Support adding tagged cards, moving across columns, filtering, and deleting\n- Style with dark Tailwind UI",
      steps: [
        "Setting up board columns and card state",
        "Implementing search filter, tag selector, and column transitions",
        "Writing src/App.jsx and checking responsive grid",
      ],
      files: buildKanbanFiles(),
      summary:
        `**Completed:** Built an interactive Sprint Kanban Board.\n\n` +
        `- **Updated:** \`src/App.jsx\`\n` +
        `- **Features:** To Do / In Progress / Done columns, card creation with category tags, search filtering, and one-tap column movement.\n` +
        `- **Next:** Open **Preview** to add and move cards.`,
    };
  }

  if (/\b(expense|budget|finance|money|tracker|spending)\b/i.test(lower)) {
    return {
      plan: "- Compute live net balance, total income, and expenses\n- Add transaction entry form and itemized ledger\n- Log recorded transactions to the console",
      steps: [
        "Modeling income & expense ledger state",
        "Building balance summary cards and transaction form",
        "Writing src/App.jsx and verifying calculations",
      ],
      files: buildExpenseFiles(),
      summary:
        `**Completed:** Built an Expense & Budget Tracker.\n\n` +
        `- **Updated:** \`src/App.jsx\`\n` +
        `- **Features:** Live Net Balance, Income, and Expense summary cards, transaction entry form, and delete controls.\n` +
        `- **Next:** Open **Preview** to log income or expenses.`,
    };
  }

  if (/\b(snake|game|arcade|play)\b/i.test(lower)) {
    return {
      plan: "- Implement 16x16 grid game loop with collision detection\n- Add arrow-key steering, score counter, pause/resume, and restart",
      steps: [
        "Creating 16x16 game grid and movement tick loop",
        "Adding collision detection, food spawning, and score tracking",
        "Writing src/App.jsx",
      ],
      files: buildSnakeFiles(),
      summary:
        `**Completed:** Built a playable Neon Snake arcade game.\n\n` +
        `- **Updated:** \`src/App.jsx\`\n` +
        `- **Features:** 16×16 grid, collision detection, live score counter, pause/resume, and restart.\n` +
        `- **Next:** Click inside **Preview** and use your arrow keys to play.`,
    };
  }

  return {
    plan: `- Scaffold modular React components for "${titleFromPrompt(prompt)}"\n- Build interactive list, search, filter tabs, and live stats bar\n- Connect changes to the Live Preview`,
    steps: [
      `Analyzing request "${titleFromPrompt(prompt)}"`,
      "Creating modular stats component in src/components/StatsBar.jsx",
      "Building interactive workspace UI in src/App.jsx",
    ],
    files: buildGenericCustomFiles(prompt),
    summary:
      `**Completed:** Built **"${titleFromPrompt(prompt)}"**.\n\n` +
      `- **Created / Updated:** \`src/components/StatsBar.jsx\`, \`src/App.jsx\`\n` +
      `- **Features:** Interactive item creation, completion toggles, search bar, All/Active/Done filters, and live summary metrics.\n` +
      `- **Note:** You're currently using the offline **Demo Engine**. Add a free or paid API key (Gemini, OpenRouter, Groq, OpenAI, Anthropic) in **Settings** for unrestricted custom AI generation.`,
  };
}

export async function streamFromDemoEngine({ prompt, files, template, onTextChunk }) {
  const result = selectDemoPlanAndFiles(prompt, files, template);

  const parts = [];
  if (result.plan) {
    parts.push(`<plan>\n${result.plan}\n</plan>\n`);
  }
  for (const stepText of result.steps || []) {
    parts.push(`<step>${stepText}</step>\n`);
  }
  for (const [filePath, content] of Object.entries(result.files || {})) {
    parts.push(`<file path="${filePath}" action="write">\n${content}\n</file>\n`);
  }
  parts.push(`<summary>\n${result.summary}\n</summary>`);

  const fullPayload = parts.join("\n");

  // Stream in realistic bursts so live steps & typing feel snappy and observable
  const chunkSize = 48;
  for (let i = 0; i < fullPayload.length; i += chunkSize) {
    onTextChunk(fullPayload.slice(i, i + chunkSize));
    await sleep(14);
  }
}
