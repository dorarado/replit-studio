import os from "node:os";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import {
  listProjects,
  getProject,
  createProject,
  updateProject,
  deleteProject,
  createSnapshot,
  TEMPLATES,
} from "./storage/projectsStore.js";
import { getSettings, saveSettings } from "./storage/settingsStore.js";
import {
  StreamArtifactParser,
  extractFallbackFiles,
  stripStructuredTags,
} from "./ai/prompts.js";
import { streamFromProvider } from "./ai/providers.js";
import { streamFromDemoEngine } from "./ai/demoEngine.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, "../dist");
const DIST_INDEX = path.join(DIST_DIR, "index.html");

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: "8mb" }));

if (fs.existsSync(DIST_INDEX)) {
  app.use(express.static(DIST_DIR));
}

function getLanAddresses() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      const isV4 = net.family === "IPv4" || net.family === 4;
      if (isV4 && !net.internal) {
        ips.push({ interface: name, address: net.address });
      }
    }
  }
  return ips;
}

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    node: process.version,
    mode: fs.existsSync(DIST_INDEX) ? "production" : "api-only",
    envKeys: {
      gemini: Boolean(process.env.GEMINI_API_KEY),
      openai: Boolean(process.env.OPENAI_API_KEY),
      anthropic: Boolean(process.env.ANTHROPIC_API_KEY),
      openrouter: Boolean(process.env.OPENROUTER_API_KEY),
      groq: Boolean(process.env.GROQ_API_KEY),
      together: Boolean(process.env.TOGETHER_API_KEY),
    },
  });
});

app.get("/api/network-info", (req, res) => {
  const ips = getLanAddresses();
  const webPort = req.query.webPort || 5173;
  const urls = ips.map((i) => ({
    interface: i.interface,
    ip: i.address,
    url: `http://${i.address}:${webPort}`,
  }));
  res.json({ urls });
});

app.get("/api/settings", async (_req, res) => {
  try {
    const s = await getSettings();
    res.json({
      settings: {
        provider: s.provider,
        model: s.model,
        baseUrl: s.baseUrl,
        autoFix: s.autoFix !== false,
        hasApiKey: Boolean(s.apiKey),
        apiKeyMasked: s.apiKey
          ? `${s.apiKey.slice(0, 4)}••••${s.apiKey.slice(-4)}`
          : "",
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put("/api/settings", async (req, res) => {
  try {
    const incoming = req.body || {};
    const current = await getSettings();
    const patch = {
      provider: incoming.provider ?? current.provider,
      model: incoming.model ?? current.model,
      baseUrl: incoming.baseUrl ?? current.baseUrl,
      autoFix:
        typeof incoming.autoFix === "boolean" ? incoming.autoFix : current.autoFix,
    };
    // Only overwrite stored API key if user explicitly provides a new one or clears it
    if (incoming.clearApiKey) {
      patch.apiKey = "";
    } else if (typeof incoming.apiKey === "string" && incoming.apiKey.trim()) {
      patch.apiKey = incoming.apiKey.trim();
    }

    const saved = await saveSettings(patch);
    res.json({
      settings: {
        provider: saved.provider,
        model: saved.model,
        baseUrl: saved.baseUrl,
        autoFix: saved.autoFix !== false,
        hasApiKey: Boolean(saved.apiKey),
        apiKeyMasked: saved.apiKey
          ? `${saved.apiKey.slice(0, 4)}••••${saved.apiKey.slice(-4)}`
          : "",
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/ollama/models", async (req, res) => {
  const baseUrl = String(req.query.baseUrl || "http://localhost:11434").replace(
    /\/v1\/?$/,
    ""
  );
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const r = await fetch(`${baseUrl}/api/tags`, { signal: controller.signal });
    clearTimeout(timer);
    if (!r.ok) {
      return res.status(502).json({ running: false, models: [], error: `HTTP ${r.status}` });
    }
    const data = await r.json();
    const models = (data.models || []).map((m) => ({
      name: m.name,
      size: m.size,
    }));
    res.json({ running: true, models });
  } catch (err) {
    res.json({
      running: false,
      models: [],
      error: "Ollama not reachable at " + baseUrl,
    });
  }
});

app.get("/api/templates", (_req, res) => {
  const list = Object.entries(TEMPLATES).map(([id, t]) => ({
    id,
    label: t.label,
  }));
  res.json({ templates: list });
});

app.get("/api/projects", async (_req, res) => {
  try {
    const projects = await listProjects();
    res.json({ projects });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/projects", async (req, res) => {
  try {
    const { name, template } = req.body || {};
    const project = await createProject({ name, template });
    res.status(201).json({ project });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/projects/:id", async (req, res) => {
  try {
    const project = await getProject(req.params.id);
    if (!project) return res.status(404).json({ error: "Project not found" });
    res.json({ project });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put("/api/projects/:id", async (req, res) => {
  try {
    const updated = await updateProject(req.params.id, req.body || {});
    if (!updated) return res.status(404).json({ error: "Project not found" });
    res.json({ project: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/projects/:id/snapshots", async (req, res) => {
  try {
    const { label, files } = req.body || {};
    const snapshot = await createSnapshot(req.params.id, label, files);
    if (!snapshot) return res.status(404).json({ error: "Project not found" });
    res.status(201).json({ snapshot });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/projects/:id", async (req, res) => {
  try {
    const ok = await deleteProject(req.params.id);
    if (!ok) return res.status(404).json({ error: "Project not found" });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/generate", async (req, res) => {
  const {
    projectId,
    prompt,
    errorContext,
    files: clientFiles,
    template: clientTemplate,
    providerConfig: reqProviderConfig,
  } = req.body || {};

  if (!prompt || typeof prompt !== "string") {
    return res.status(400).json({ error: "Prompt is required" });
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();

  let terminalSent = false;
  const sendEvent = (type, payload) => {
    if (res.writableEnded) return;
    if (type === "done" || type === "error") terminalSent = true;
    res.write(`event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`);
  };

  const controller = new AbortController();
  res.on("close", () => {
    if (!res.writableEnded) {
      controller.abort();
    }
  });

  const executedSteps = [];
  const upsertStep = (id, title, status = "running", detail = "") => {
    const existingIdx = executedSteps.findIndex((s) => s.id === id);
    const entry = { id, title, status, detail };
    if (existingIdx >= 0) {
      executedSteps[existingIdx] = { ...executedSteps[existingIdx], ...entry };
    } else {
      executedSteps.push(entry);
    }
    sendEvent("step", entry);
  };

  let activeAutoStepId = null;
  const completePreviousAutoStep = () => {
    if (!activeAutoStepId) return;
    const prev = executedSteps.find((s) => s.id === activeAutoStepId);
    if (prev && prev.status === "running") {
      upsertStep(prev.id, prev.title, "done", prev.detail);
    }
    activeAutoStepId = null;
  };

  try {
    const project = projectId ? await getProject(projectId) : null;
    const workingFiles = { ...(clientFiles || project?.files || {}) };
    const template = clientTemplate || project?.template || "react-tailwind";
    const history = project?.messages || [];

    // Merge server-saved provider settings so phone & desktop share the same open-source model config
    const serverSettings = await getSettings();
    const providerConfig = {
      provider: reqProviderConfig?.provider || serverSettings.provider || "demo",
      model: reqProviderConfig?.model || serverSettings.model,
      baseUrl: reqProviderConfig?.baseUrl || serverSettings.baseUrl,
      apiKey: reqProviderConfig?.apiKey || serverSettings.apiKey,
    };

    const fileCount = Object.keys(workingFiles).length;
    upsertStep(
      "inspect",
      errorContext ? "Diagnosing error & workspace" : "Analyzing request & workspace",
      "done",
      `${fileCount} file(s) · ${providerConfig.provider}`
    );

    sendEvent("status", {
      message: errorContext
        ? "Diagnosing bug & generating fix..."
        : "Thinking & planning...",
    });

    let stepCounter = 0;
    let hasStartedReasoning = false;
    let hasStartedPlan = false;
    let hasStartedSummary = false;

    const parser = new StreamArtifactParser({
      onStatus: (message) => sendEvent("status", { message }),
      onThinkingChunk: (text) => {
        if (!hasStartedReasoning) {
          hasStartedReasoning = true;
          completePreviousAutoStep();
          activeAutoStepId = "reasoning";
          upsertStep("reasoning", "Reasoning through approach", "running");
        }
        sendEvent("thinking_chunk", { text });
      },
      onPlanChunk: (text) => {
        if (!hasStartedPlan) {
          hasStartedPlan = true;
          completePreviousAutoStep();
          activeAutoStepId = "planning";
          upsertStep("planning", "Planning implementation", "running");
        }
        sendEvent("plan_chunk", { text });
      },
      onStep: (stepTitle) => {
        completePreviousAutoStep();
        stepCounter += 1;
        const id = `agent_step_${stepCounter}`;
        activeAutoStepId = id;
        upsertStep(id, stepTitle, "running");
      },
      onPlainChunk: (text) => {
        sendEvent("assistant_chunk", { text });
      },
      onSummaryChunk: (text) => {
        if (!hasStartedSummary) {
          hasStartedSummary = true;
          completePreviousAutoStep();
          activeAutoStepId = "summarizing";
          upsertStep("summarizing", "Summarizing results", "running");
        }
        sendEvent("summary_chunk", { text });
      },
      onFileStart: (filePath) => {
        completePreviousAutoStep();
        const id = `file_${filePath}`;
        activeAutoStepId = id;
        upsertStep(id, `Writing ${filePath}`, "running");
        sendEvent("file_start", { path: filePath });
      },
      onFileChunk: (filePath, delta) =>
        sendEvent("file_chunk", { path: filePath, delta }),
      onFileEnd: (filePath, content) => {
        workingFiles[filePath] = content;
        upsertStep(`file_${filePath}`, `Updated ${filePath}`, "done", `${content.split("\n").length} lines`);
        if (activeAutoStepId === `file_${filePath}`) activeAutoStepId = null;
        sendEvent("file_end", { path: filePath, content });
      },
      onFileDelete: (filePath) => {
        completePreviousAutoStep();
        delete workingFiles[filePath];
        upsertStep(`del_${filePath}`, `Deleted ${filePath}`, "done");
        sendEvent("file_delete", { path: filePath });
      },
    });

    const provider = providerConfig.provider || "demo";
    let rawOutput = "";

    const handleChunk = (chunk) => {
      rawOutput += chunk;
      parser.push(chunk);
    };

    if (provider === "demo") {
      await streamFromDemoEngine({
        prompt,
        files: workingFiles,
        template,
        onTextChunk: handleChunk,
      });
    } else {
      await streamFromProvider({
        providerConfig,
        template,
        prompt,
        files: workingFiles,
        history,
        errorContext,
        onTextChunk: handleChunk,
        signal: controller.signal,
      });
    }

    const parsed = parser.finish();
    completePreviousAutoStep();

    // Fallback extraction if an open-source model emitted markdown fences instead of <file> tags
    if (parsed.changedFiles.length === 0 && rawOutput.includes("```")) {
      const fallbackFiles = extractFallbackFiles(rawOutput, template);
      for (const ff of fallbackFiles) {
        workingFiles[ff.path] = ff.content;
        parsed.changedFiles.push(ff);
        upsertStep(`file_${ff.path}`, `Updated ${ff.path}`, "done");
        sendEvent("file_end", { path: ff.path, content: ff.content });
      }
    }

    const cleanedPlain = parsed.plainText || stripStructuredTags(rawOutput);
    const fileListSummary =
      parsed.changedFiles.length > 0
        ? `Updated ${parsed.changedFiles.map((c) => `\`${c.path}\``).join(", ")}.`
        : "";

    const finalSummary =
      parsed.summary ||
      cleanedPlain ||
      fileListSummary ||
      "I processed your request, though the model did not return a text summary.";

    if (!hasStartedSummary) {
      upsertStep("summarizing", "Completed & summarized response", "done");
    }

    const completedSteps = executedSteps.map((s) =>
      s.status === "running" ? { ...s, status: "done" } : s
    );

    let savedSnapshot = null;
    if (project) {
      const now = new Date().toISOString();
      const userMsg = {
        id: `msg_${Date.now().toString(36)}_u`,
        role: "user",
        content: prompt,
        timestamp: now,
      };
      const assistantMsg = {
        id: `msg_${Date.now().toString(36)}_a`,
        role: "assistant",
        content: finalSummary,
        plan: parsed.plan || undefined,
        steps: completedSteps,
        changedFiles: parsed.changedFiles.map(({ path: p, action }) => ({
          path: p,
          action,
        })),
        timestamp: new Date().toISOString(),
      };

      if (parsed.changedFiles.length > 0) {
        savedSnapshot = await createSnapshot(
          project.id,
          prompt.slice(0, 48),
          workingFiles
        );
        if (savedSnapshot) {
          assistantMsg.snapshotId = savedSnapshot.id;
        }
      }

      const freshProject = await getProject(project.id);
      await updateProject(project.id, {
        files: workingFiles,
        messages: [...(freshProject?.messages || []), userMsg, assistantMsg],
      });
    }

    sendEvent("done", {
      plan: parsed.plan,
      summary: finalSummary,
      steps: completedSteps,
      changedFiles: parsed.changedFiles.map(({ path: p, action }) => ({
        path: p,
        action,
      })),
      files: workingFiles,
      snapshot: savedSnapshot,
    });
    res.end();
  } catch (err) {
    if (err.name !== "AbortError") {
      sendEvent("error", { message: err.message || "Generation failed" });
    }
    if (!terminalSent && !res.writableEnded) {
      sendEvent("error", { message: "Request interrupted before completion." });
    }
    if (!res.writableEnded) {
      res.end();
    }
  }
});

if (fs.existsSync(DIST_INDEX)) {
  app.get(/^(?!\/api\/).*/, (_req, res) => {
    res.sendFile(DIST_INDEX);
  });
}

app.listen(PORT, "0.0.0.0", () => {
  const ips = getLanAddresses();
  console.log(`Replit Clone API server listening on http://localhost:${PORT}`);
  for (const ip of ips) {
    console.log(`LAN API reachable at http://${ip.address}:${PORT}`);
  }
});
