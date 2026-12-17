import React, { useState, useEffect } from "react";
import {
  X,
  Key,
  Cpu,
  FolderPlus,
  History,
  RotateCcw,
  Check,
  RefreshCw,
  Smartphone,
  Copy,
  ShieldCheck,
  Wand2,
} from "lucide-react";
import { fetchOllamaModels } from "../lib/api.js";

const PROVIDER_CONFIGS = {
  ollama: {
    label: "Local Ollama (Best Free Open-Source, No Key)",
    model: "qwen2.5-coder:7b",
    baseUrl: "http://localhost:11434/v1",
    presets: [
      "qwen2.5-coder:32b",
      "qwen2.5-coder:14b",
      "qwen2.5-coder:7b",
      "deepseek-coder-v2:16b",
      "qwen3:14b",
    ],
  },
  openrouter: {
    label: "OpenRouter (Qwen Coder, DeepSeek V3/R1, Llama)",
    model: "qwen/qwen-2.5-coder-32b-instruct",
    baseUrl: "https://openrouter.ai/api/v1",
    presets: [
      "qwen/qwen-2.5-coder-32b-instruct",
      "deepseek/deepseek-chat-v3-0324",
      "deepseek/deepseek-r1",
      "meta-llama/llama-3.3-70b-instruct",
    ],
  },
  groq: {
    label: "Groq (Ultra-Fast Llama 3.3 & Qwen)",
    model: "llama-3.3-70b-versatile",
    baseUrl: "https://api.groq.com/openai/v1",
    presets: [
      "llama-3.3-70b-versatile",
      "qwen-qwq-32b",
      "deepseek-r1-distill-llama-70b",
    ],
  },
  together: {
    label: "Together AI (Open-Source Cloud)",
    model: "Qwen/Qwen2.5-Coder-32B-Instruct",
    baseUrl: "https://api.together.xyz/v1",
    presets: [
      "Qwen/Qwen2.5-Coder-32B-Instruct",
      "deepseek-ai/DeepSeek-V3",
      "meta-llama/Llama-3.3-70B-Instruct-Turbo",
    ],
  },
  demo: {
    label: "Built-in Demo Engine (Offline Templates)",
    model: "demo-synthesizer",
    baseUrl: "",
    presets: [],
  },
  gemini: {
    label: "Google Gemini",
    model: "gemini-2.5-flash",
    baseUrl: "",
    presets: ["gemini-2.5-flash", "gemini-2.5-pro"],
  },
  openai: {
    label: "OpenAI",
    model: "gpt-4o",
    baseUrl: "https://api.openai.com/v1",
    presets: ["gpt-4o", "gpt-4.1"],
  },
  anthropic: {
    label: "Anthropic Claude",
    model: "claude-sonnet-4-20250514",
    baseUrl: "",
    presets: ["claude-sonnet-4-20250514"],
  },
  custom: {
    label: "Custom OpenAI-Compatible Endpoint",
    model: "qwen2.5-coder:32b",
    baseUrl: "http://localhost:8000/v1",
    presets: [],
  },
};

export function SettingsModal({ config, onSave, onClose }) {
  const [form, setForm] = useState({
    autoFix: true,
    ...config,
    apiKey: "",
  });
  const [ollamaStatus, setOllamaStatus] = useState(null);
  const [scanningOllama, setScanningOllama] = useState(false);

  const scanOllama = async (baseUrl) => {
    setScanningOllama(true);
    try {
      const res = await fetchOllamaModels(baseUrl);
      setOllamaStatus(res);
    } finally {
      setScanningOllama(false);
    }
  };

  useEffect(() => {
    if (form.provider === "ollama") {
      scanOllama(form.baseUrl);
    }
  }, [form.provider]);

  const handleProviderChange = (provider) => {
    const def = PROVIDER_CONFIGS[provider] || PROVIDER_CONFIGS.demo;
    setForm((prev) => ({
      ...prev,
      provider,
      model: def.model,
      baseUrl: def.baseUrl,
      apiKey: "",
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(form);
    onClose();
  };

  const activeCfg = PROVIDER_CONFIGS[form.provider] || PROVIDER_CONFIGS.demo;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full sm:max-w-lg bg-[#1c2333] border border-[#2b3245] rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col"
      >
        <div className="px-5 py-3.5 border-b border-[#2b3245] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Cpu className="w-4 h-4 text-[#0079f2]" />
            Open-Source AI & Builder Settings
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white cursor-pointer p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs overflow-auto flex-1">
          <div>
            <label className="block text-slate-300 font-medium mb-1.5">
              AI Provider (Synced Across PC & Phone)
            </label>
            <select
              value={form.provider}
              onChange={(e) => handleProviderChange(e.target.value)}
              className="w-full bg-[#0e1525] border border-[#2b3245] rounded-lg px-3 py-2.5 text-slate-100 text-sm sm:text-xs focus:outline-none focus:border-[#0079f2]"
            >
              {Object.entries(PROVIDER_CONFIGS).map(([id, cfg]) => (
                <option key={id} value={id}>
                  {cfg.label}
                </option>
              ))}
            </select>
          </div>

          {form.provider === "ollama" && (
            <div className="bg-[#0e1525] border border-[#2b3245] rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-medium text-slate-200">
                  Local Ollama Models
                </span>
                <button
                  type="button"
                  onClick={() => scanOllama(form.baseUrl)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#1c2333] hover:bg-[#2b3245] text-slate-200 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3 h-3 ${scanningOllama ? "animate-spin" : ""}`}
                  />
                  Scan
                </button>
              </div>
              {ollamaStatus?.running ? (
                ollamaStatus.models.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {ollamaStatus.models.map((m) => (
                      <button
                        key={m.name}
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({ ...prev, model: m.name }))
                        }
                        className={`px-2 py-1 rounded-md font-mono text-[11px] border cursor-pointer ${
                          form.model === m.name
                            ? "bg-[#0079f2]/20 border-[#0079f2] text-white"
                            : "bg-[#1c2333] border-[#2b3245] text-slate-300"
                        }`}
                      >
                        {m.name}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-amber-300 text-[11px]">
                    Ollama is running, but no models are pulled yet. Run{" "}
                    <code className="px-1 py-0.5 bg-black/40 rounded">
                      ollama pull qwen2.5-coder:7b
                    </code>{" "}
                    on your PC.
                  </p>
                )
              ) : (
                <p className="text-slate-400 text-[11px]">
                  Ollama not detected on localhost:11434. Install Ollama on your
                  PC, or if deployed on the cloud (laptop closed), use{" "}
                  <strong>OpenRouter</strong>, <strong>Groq</strong>, or{" "}
                  <strong>Together AI</strong> for 24/7 phone access.
                </p>
              )}
            </div>
          )}

          {form.provider !== "demo" && (
            <>
              <div>
                <label className="block text-slate-300 font-medium mb-1.5">
                  Model Name
                </label>
                <input
                  value={form.model || ""}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, model: e.target.value }))
                  }
                  placeholder="e.g. qwen2.5-coder:32b"
                  className="w-full bg-[#0e1525] border border-[#2b3245] rounded-lg px-3 py-2 text-slate-100 font-mono text-sm sm:text-xs focus:outline-none focus:border-[#0079f2]"
                />
                {activeCfg.presets.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {activeCfg.presets.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({ ...prev, model: preset }))
                        }
                        className={`px-2 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
                          form.model === preset
                            ? "bg-[#0079f2]/20 border-[#0079f2] text-[#66b2ff]"
                            : "bg-[#0e1525] border-[#2b3245] text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {form.provider !== "ollama" && (
                <div>
                  <label className="block text-slate-300 font-medium mb-1.5 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5">
                      <Key className="w-3.5 h-3.5 text-amber-400" />
                      API Key
                    </span>
                    {config.hasApiKey && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400">
                        <ShieldCheck className="w-3 h-3" />
                        Saved ({config.apiKeyMasked})
                      </span>
                    )}
                  </label>
                  <input
                    type="password"
                    value={form.apiKey || ""}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, apiKey: e.target.value }))
                    }
                    placeholder={
                      config.hasApiKey
                        ? "Leave blank to keep saved key, or paste new key"
                        : "Paste your API key"
                    }
                    className="w-full bg-[#0e1525] border border-[#2b3245] rounded-lg px-3 py-2 text-slate-100 font-mono text-sm sm:text-xs focus:outline-none focus:border-[#0079f2]"
                  />
                </div>
              )}

              {(form.provider === "ollama" ||
                form.provider === "openrouter" ||
                form.provider === "groq" ||
                form.provider === "together" ||
                form.provider === "openai" ||
                form.provider === "custom") && (
                <div>
                  <label className="block text-slate-300 font-medium mb-1.5">
                    API Base URL
                  </label>
                  <input
                    value={form.baseUrl || ""}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, baseUrl: e.target.value }))
                    }
                    className="w-full bg-[#0e1525] border border-[#2b3245] rounded-lg px-3 py-2 text-slate-100 font-mono text-sm sm:text-xs focus:outline-none focus:border-[#0079f2]"
                  />
                </div>
              )}
            </>
          )}

          {/* Auto-Fix Bugs Toggle */}
          <label className="flex items-start gap-3 p-3 rounded-xl bg-[#0e1525] border border-[#2b3245] cursor-pointer">
            <input
              type="checkbox"
              checked={form.autoFix !== false}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, autoFix: e.target.checked }))
              }
              className="mt-0.5 accent-[#0079f2]"
            />
            <div>
              <div className="font-medium text-slate-200 flex items-center gap-1.5">
                <Wand2 className="w-3.5 h-3.5 text-emerald-400" />
                Auto-Fix Bugs After Build
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Automatically sends compile or runtime errors back to the AI
                model to patch bugs and re-run the preview (up to 2 retries).
              </p>
            </div>
          </label>
        </div>

        <div className="px-5 py-3 bg-[#151c2c] border-t border-[#2b3245] flex justify-end gap-2 shrink-0 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg bg-[#2b3245] hover:bg-[#3c445c] text-xs font-medium cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0079f2] hover:bg-[#0091ff] text-xs font-medium text-white cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            Save & Sync
          </button>
        </div>
      </form>
    </div>
  );
}

export function PhoneConnectModal({ urls = [], onClose }) {
  const [copiedUrl, setCopiedUrl] = useState("");

  const copy = async (url) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl(""), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-md bg-[#1c2333] border border-[#2b3245] rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#2b3245] flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Smartphone className="w-4 h-4 text-emerald-400" />
            Open Builder on Your Phone
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white cursor-pointer p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <p className="text-slate-300 leading-relaxed">
            Connect your phone to the same Wi-Fi network as this computer and
            open one of these addresses in Chrome or Safari:
          </p>

          {urls.length === 0 ? (
            <div className="p-3 rounded-xl bg-[#0e1525] border border-[#2b3245] text-slate-400">
              No LAN IPv4 address detected. Make sure Wi-Fi is connected and
              reload.
            </div>
          ) : (
            <div className="space-y-2">
              {urls.map((item) => (
                <div
                  key={item.url}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#0e1525] border border-[#2b3245]"
                >
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-400">
                      {item.interface}
                    </div>
                    <div className="font-mono text-sm text-[#66b2ff] truncate">
                      {item.url}
                    </div>
                  </div>
                  <button
                    onClick={() => copy(item.url)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1c2333] hover:bg-[#2b3245] text-slate-200 shrink-0 cursor-pointer"
                  >
                    {copiedUrl === item.url ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="p-3 rounded-xl bg-[#0e1525]/70 border border-[#2b3245] text-[11px] text-slate-400 space-y-1">
            <div className="font-semibold text-slate-300">
              Tip: Install as Phone Web App (PWA)
            </div>
            <p>
              In Safari (iOS) tap Share → <strong>Add to Home Screen</strong>.
              In Chrome (Android) tap ⋮ → <strong>Add to Home screen</strong>.
            </p>
          </div>
        </div>

        <div className="px-5 py-3 bg-[#151c2c] border-t border-[#2b3245] flex justify-end pb-safe">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#0079f2] hover:bg-[#0091ff] text-xs font-medium text-white cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

export function NewProjectModal({ onCreate, onClose }) {
  const [name, setName] = useState("");
  const [template, setTemplate] = useState("react-tailwind");

  const handleSubmit = (e) => {
    e.preventDefault();
    onCreate({
      name: name.trim() || "Untitled App",
      template,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full sm:max-w-md bg-[#1c2333] border border-[#2b3245] rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-[#2b3245] flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <FolderPlus className="w-4 h-4 text-[#f26207]" />
            Create New Repl
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white cursor-pointer p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div>
            <label className="block text-slate-300 font-medium mb-1.5">
              Project Name
            </label>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My Awesome App"
              className="w-full bg-[#0e1525] border border-[#2b3245] rounded-lg px-3 py-2 text-slate-100 text-sm sm:text-xs focus:outline-none focus:border-[#0079f2]"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-medium mb-1.5">
              Template
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                {
                  id: "react-tailwind",
                  title: "React + Tailwind",
                  desc: "JSX components, Lucide icons, Tailwind CSS",
                },
                {
                  id: "html-js",
                  title: "HTML / CSS / JS",
                  desc: "Vanilla web stack with instant reload",
                },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTemplate(t.id)}
                  className={`text-left p-3 rounded-xl border transition cursor-pointer ${
                    template === t.id
                      ? "bg-[#0079f2]/15 border-[#0079f2] text-white"
                      : "bg-[#0e1525] border-[#2b3245] text-slate-300 hover:border-slate-500"
                  }`}
                >
                  <div className="font-semibold mb-1">{t.title}</div>
                  <div className="text-[11px] text-slate-400">{t.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="px-5 py-3 bg-[#151c2c] border-t border-[#2b3245] flex justify-end gap-2 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg bg-[#2b3245] hover:bg-[#3c445c] text-xs font-medium cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#0079f2] hover:bg-[#0091ff] text-xs font-medium text-white cursor-pointer"
          >
            Create Repl
          </button>
        </div>
      </form>
    </div>
  );
}

export function CheckpointsModal({ snapshots = [], onRestore, onClose }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-md bg-[#1c2333] border border-[#2b3245] rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#2b3245] flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <History className="w-4 h-4 text-[#0079f2]" />
            Project Checkpoints
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white cursor-pointer p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 max-h-80 overflow-auto space-y-2 text-xs pb-safe">
          {snapshots.length === 0 ? (
            <div className="text-slate-400 text-center py-6">
              No checkpoints yet.
            </div>
          ) : (
            snapshots.map((snap) => (
              <div
                key={snap.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0e1525] border border-[#2b3245]"
              >
                <div className="min-w-0">
                  <div className="font-medium text-slate-200 truncate">
                    {snap.label}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {new Date(snap.timestamp).toLocaleString()} ·{" "}
                    {Object.keys(snap.files || {}).length} files
                  </div>
                </div>
                <button
                  onClick={() => {
                    onRestore(snap.id);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#2b3245] hover:bg-[#0079f2] text-slate-200 hover:text-white transition shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Restore
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
