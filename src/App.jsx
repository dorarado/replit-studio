import React, { useState, useEffect, useRef, useCallback } from "react";
import { Sparkles, Eye, Code2, Terminal } from "lucide-react";
import TopBar from "./components/TopBar.jsx";
import AgentPanel from "./components/AgentPanel.jsx";
import FileExplorer from "./components/FileExplorer.jsx";
import CodeEditorPane from "./components/CodeEditorPane.jsx";
import PreviewPane from "./components/PreviewPane.jsx";
import ConsolePane from "./components/ConsolePane.jsx";
import {
  SettingsModal,
  NewProjectModal,
  CheckpointsModal,
  PhoneConnectModal,
} from "./components/Modals.jsx";
import {
  fetchProjects,
  fetchProject,
  createProject,
  saveProject,
  removeProject,
  fetchServerSettings,
  saveServerSettings,
  fetchNetworkInfo,
  streamGenerate,
} from "./lib/api.js";
import { buildPreviewBundle } from "./lib/previewBundler.js";

function pickInitialFile(files) {
  if (!files) return "";
  if (files["src/App.jsx"]) return "src/App.jsx";
  if (files["app.js"]) return "app.js";
  if (files["index.html"]) return "index.html";
  return Object.keys(files)[0] || "";
}

export default function App() {
  const [projects, setProjects] = useState([]);
  const [currentProject, setCurrentProject] = useState(null);
  const [files, setFiles] = useState({});
  const [openTabs, setOpenTabs] = useState([]);
  const [activeFile, setActiveFile] = useState("");
  const [messages, setMessages] = useState([]);
  const [snapshots, setSnapshots] = useState([]);

  const [previewHtml, setPreviewHtml] = useState("");
  const [previewKey, setPreviewKey] = useState(0);
  const [compileErrors, setCompileErrors] = useState([]);
  const [activeError, setActiveError] = useState(null);

  const [consoleLogs, setConsoleLogs] = useState([]);
  const [consoleOpen, setConsoleOpen] = useState(true);

  const [isGenerating, setIsGenerating] = useState(false);
  const [streamingState, setStreamingState] = useState(null);
  const [streamingFilePath, setStreamingFilePath] = useState(null);

  const [providerConfig, setProviderConfig] = useState({
    provider: "demo",
    model: "demo-synthesizer",
    baseUrl: "",
    autoFix: true,
    hasApiKey: false,
    apiKeyMasked: "",
  });

  const [lanUrls, setLanUrls] = useState([]);
  const [showSettings, setShowSettings] = useState(false);
  const [showNewProject, setShowNewProject] = useState(false);
  const [showCheckpoints, setShowCheckpoints] = useState(false);
  const [showPhoneConnect, setShowPhoneConnect] = useState(false);

  const [layout, setLayout] = useState({
    agent: true,
    code: true,
    preview: true,
  });

  const [mobileTab, setMobileTab] = useState("agent"); // 'agent' | 'preview' | 'code' | 'console'

  const abortRef = useRef(null);
  const saveTimerRef = useRef(null);
  const previewTimerRef = useRef(null);
  const bundleCleanupRef = useRef(null);
  const autoFixBudgetRef = useRef(0);
  const lastBuildTimeRef = useRef(0);
  const pendingFixTimerRef = useRef(null);
  const handleFixBugRef = useRef(null);

  const pushLog = useCallback((level, message) => {
    setConsoleLogs((prev) => [
      ...prev.slice(-150),
      {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        level,
        message,
        timestamp: new Date().toISOString(),
      },
    ]);
  }, []);

  const rebuildPreview = useCallback(
    (targetFiles, forceReload = false) => {
      if (bundleCleanupRef.current) {
        bundleCleanupRef.current();
        bundleCleanupRef.current = null;
      }
      const result = buildPreviewBundle(targetFiles);
      bundleCleanupRef.current = result.cleanup;
      setPreviewHtml(result.html);
      setCompileErrors(result.errors);
      if (result.errors.length > 0) {
        setActiveError(result.errors[0]);
        result.errors.forEach((e) => pushLog("error", e));
      } else {
        setActiveError(null);
      }
      if (forceReload) {
        setPreviewKey((k) => k + 1);
      }
      return result;
    },
    [pushLog]
  );

  const loadProjectById = useCallback(
    async (id) => {
      const { project } = await fetchProject(id);
      setCurrentProject(project);
      setFiles(project.files || {});
      const first = pickInitialFile(project.files);
      setOpenTabs(first ? [first] : []);
      setActiveFile(first);
      setMessages(project.messages || []);
      setSnapshots(project.snapshots || []);
      setConsoleLogs([]);
      setActiveError(null);
      pushLog("system", `Loaded "${project.name}" (${project.template})`);
      rebuildPreview(project.files || {}, true);
    },
    [pushLog, rebuildPreview]
  );

  // Initial load: projects + server-synced AI settings + LAN URLs
  useEffect(() => {
    (async () => {
      try {
        const [{ projects: list }, settingsRes, netRes] = await Promise.all([
          fetchProjects(),
          fetchServerSettings().catch(() => null),
          fetchNetworkInfo().catch(() => ({ urls: [] })),
        ]);
        if (settingsRes?.settings) {
          setProviderConfig(settingsRes.settings);
        }
        if (netRes?.urls) {
          setLanUrls(netRes.urls);
        }
        setProjects(list);
        if (list.length > 0) {
          await loadProjectById(list[0].id);
        }
      } catch (err) {
        pushLog("error", `Failed to connect to backend: ${err.message}`);
      }
    })();
  }, [loadProjectById, pushLog]);

  // Listen to preview iframe console logs & runtime errors
  useEffect(() => {
    const onMessage = (event) => {
      const data = event.data;
      if (!data || data.source !== "replit-preview") return;
      if (data.type === "console") {
        const msgText = (data.args || []).join(" ");
        pushLog(data.level || "log", msgText);
        if (data.level === "error") {
          setActiveError(msgText);
          // Trigger auto-fix if a fresh build just rendered and threw a runtime error
          const withinFreshBuildWindow = Date.now() - lastBuildTimeRef.current < 4000;
          if (
            withinFreshBuildWindow &&
            providerConfig.autoFix !== false &&
            providerConfig.provider !== "demo" &&
            autoFixBudgetRef.current > 0 &&
            !isGenerating
          ) {
            clearTimeout(pendingFixTimerRef.current);
            pendingFixTimerRef.current = setTimeout(() => {
              if (autoFixBudgetRef.current > 0 && handleFixBugRef.current) {
                autoFixBudgetRef.current -= 1;
                handleFixBugRef.current(msgText, true);
              }
            }, 600);
          }
        }
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [pushLog, providerConfig.autoFix, providerConfig.provider, isGenerating]);

  // Debounced live preview rebuild on manual file edits
  useEffect(() => {
    if (isGenerating || Object.keys(files).length === 0) return;
    clearTimeout(previewTimerRef.current);
    previewTimerRef.current = setTimeout(() => {
      rebuildPreview(files, false);
    }, 350);
    return () => clearTimeout(previewTimerRef.current);
  }, [files, isGenerating, rebuildPreview]);

  const scheduleSaveFiles = useCallback(
    (nextFiles) => {
      if (!currentProject) return;
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(async () => {
        try {
          await saveProject(currentProject.id, { files: nextFiles });
        } catch (err) {
          pushLog("error", `Auto-save failed: ${err.message}`);
        }
      }, 600);
    },
    [currentProject, pushLog]
  );

  const openFileTab = useCallback((filePath) => {
    setActiveFile(filePath);
    setOpenTabs((prev) => (prev.includes(filePath) ? prev : [...prev, filePath]));
  }, []);

  const handleCloseTab = (filePath) => {
    setOpenTabs((prev) => {
      const next = prev.filter((p) => p !== filePath);
      if (activeFile === filePath) {
        setActiveFile(next[next.length - 1] || "");
      }
      return next;
    });
  };

  const handleChangeFile = (filePath, newValue) => {
    setFiles((prev) => {
      const next = { ...prev, [filePath]: newValue };
      scheduleSaveFiles(next);
      return next;
    });
  };

  const handleCreateFile = (newPath) => {
    setFiles((prev) => {
      if (prev[newPath] !== undefined) return prev;
      const next = { ...prev, [newPath]: "" };
      scheduleSaveFiles(next);
      return next;
    });
    openFileTab(newPath);
  };

  const handleDeleteFile = (targetPath) => {
    setFiles((prev) => {
      const next = { ...prev };
      delete next[targetPath];
      scheduleSaveFiles(next);
      return next;
    });
    handleCloseTab(targetPath);
  };

  const handleCreateProject = async ({ name, template }) => {
    const { project } = await createProject({ name, template });
    const { projects: list } = await fetchProjects();
    setProjects(list);
    await loadProjectById(project.id);
  };

  const handleDeleteProject = async (id) => {
    await removeProject(id);
    const { projects: list } = await fetchProjects();
    setProjects(list);
    if (list.length > 0) {
      await loadProjectById(list[0].id);
    }
  };

  const handleRestoreSnapshot = async (snapshotId) => {
    const snap = snapshots.find((s) => s.id === snapshotId);
    if (!snap || !currentProject) return;
    const restoredFiles = { ...snap.files };
    setFiles(restoredFiles);
    await saveProject(currentProject.id, { files: restoredFiles });
    const first = pickInitialFile(restoredFiles);
    setOpenTabs(first ? [first] : []);
    setActiveFile(first);
    pushLog("system", `Restored checkpoint: "${snap.label}"`);
    rebuildPreview(restoredFiles, true);
  };

  const runPromptInternal = useCallback(
    async (promptText, { errorContext = null, isAutoFix = false } = {}) => {
      if (isGenerating) return;

      let activeProject = currentProject;
      if (!activeProject) {
        try {
          const { projects: list } = await fetchProjects();
          setProjects(list);
          if (list.length > 0) {
            const { project } = await fetchProject(list[0].id);
            activeProject = project;
            setCurrentProject(project);
            setFiles(project.files || {});
            const first = pickInitialFile(project.files);
            setOpenTabs(first ? [first] : []);
            setActiveFile(first);
            setMessages(project.messages || []);
            setSnapshots(project.snapshots || []);
            rebuildPreview(project.files || {}, true);
          }
        } catch (err) {
          setMessages((prev) => [
            ...prev,
            {
              id: `msg_${Date.now()}_u`,
              role: "user",
              content: promptText,
              timestamp: new Date().toISOString(),
            },
            {
              id: `msg_${Date.now()}_err`,
              role: "assistant",
              content: `Unable to reach the backend server (${err.message}). Make sure the API server is running and try again.`,
              timestamp: new Date().toISOString(),
            },
          ]);
          return;
        }
      }

      if (!activeProject) return;

      if (!isAutoFix) {
        autoFixBudgetRef.current = 2;
      }

      const userMsg = {
        id: `msg_${Date.now()}_u`,
        role: "user",
        content: isAutoFix ? `Auto-fixing bug: ${errorContext}` : promptText,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setIsGenerating(true);
      setStreamingState({
        status: isAutoFix ? "Auto-diagnosing bug..." : "Connecting to Agent...",
        steps: [
          {
            id: "connect",
            title: isAutoFix ? "Reading error trace" : "Sending prompt to Agent",
            status: "running",
            detail: "",
          },
        ],
        thinking: "",
        plan: "",
        assistantText: "",
        summary: "",
        activeFiles: [],
      });
      pushLog(
        "system",
        isAutoFix ? `Auto-fix triggered: ${errorContext}` : `Agent prompt: "${promptText}"`
      );

      const controller = new AbortController();
      abortRef.current = controller;
      let latestFiles = { ...(Object.keys(files).length > 0 ? files : activeProject.files || {}) };
      let receivedTerminalEvent = false;
      let collectedPartialText = "";

      try {
        await streamGenerate({
          projectId: activeProject.id,
          prompt: promptText,
          errorContext,
          files: latestFiles,
          template: activeProject.template,
          providerConfig,
          signal: controller.signal,
          onEvent: (eventType, payload) => {
            if (eventType === "status") {
              setStreamingState((prev) =>
                prev ? { ...prev, status: payload.message } : prev
              );
            } else if (eventType === "step") {
              setStreamingState((prev) => {
                if (!prev) return prev;
                const base = prev.steps.map((s) =>
                  s.id === "connect" && s.status === "running"
                    ? { ...s, status: "done" }
                    : s
                );
                const idx = base.findIndex((s) => s.id === payload.id);
                const nextSteps =
                  idx >= 0
                    ? base.map((s, i) => (i === idx ? { ...s, ...payload } : s))
                    : [...base, payload];
                return { ...prev, steps: nextSteps };
              });
            } else if (eventType === "thinking_chunk") {
              setStreamingState((prev) =>
                prev
                  ? { ...prev, thinking: (prev.thinking || "") + payload.text }
                  : prev
              );
            } else if (eventType === "plan_chunk") {
              setStreamingState((prev) =>
                prev ? { ...prev, plan: (prev.plan || "") + payload.text } : prev
              );
            } else if (eventType === "assistant_chunk") {
              collectedPartialText += payload.text || "";
              setStreamingState((prev) =>
                prev
                  ? {
                      ...prev,
                      assistantText: (prev.assistantText || "") + payload.text,
                    }
                  : prev
              );
            } else if (eventType === "summary_chunk") {
              collectedPartialText += payload.text || "";
              setStreamingState((prev) =>
                prev
                  ? { ...prev, summary: (prev.summary || "") + payload.text }
                  : prev
              );
            } else if (eventType === "file_start") {
              setStreamingFilePath(payload.path);
              latestFiles = { ...latestFiles, [payload.path]: "" };
              setFiles(latestFiles);
              openFileTab(payload.path);
              setStreamingState((prev) =>
                prev
                  ? {
                      ...prev,
                      activeFiles: [
                        ...prev.activeFiles.filter((f) => f.path !== payload.path),
                        { path: payload.path, done: false },
                      ],
                    }
                  : prev
              );
            } else if (eventType === "file_chunk") {
              latestFiles = {
                ...latestFiles,
                [payload.path]:
                  (latestFiles[payload.path] || "") + (payload.delta || ""),
              };
              setFiles(latestFiles);
            } else if (eventType === "file_end") {
              latestFiles = { ...latestFiles, [payload.path]: payload.content };
              setFiles(latestFiles);
              setStreamingFilePath(null);
              setStreamingState((prev) =>
                prev
                  ? {
                      ...prev,
                      activeFiles: prev.activeFiles.map((f) =>
                        f.path === payload.path ? { ...f, done: true } : f
                      ),
                    }
                  : prev
              );
              pushLog("info", `Updated ${payload.path}`);
            } else if (eventType === "file_delete") {
              const copy = { ...latestFiles };
              delete copy[payload.path];
              latestFiles = copy;
              setFiles(latestFiles);
              handleCloseTab(payload.path);
              pushLog("warn", `Deleted ${payload.path}`);
            } else if (eventType === "error") {
              receivedTerminalEvent = true;
              pushLog("error", payload.message);
              setMessages((prev) => [
                ...prev,
                {
                  id: `msg_${Date.now()}_err`,
                  role: "assistant",
                  content: `Error: ${payload.message}`,
                  timestamp: new Date().toISOString(),
                },
              ]);
            } else if (eventType === "done") {
              receivedTerminalEvent = true;
              if (payload.files) {
                latestFiles = payload.files;
                setFiles(latestFiles);
              }
              const assistantMsg = {
                id: `msg_${Date.now()}_a`,
                role: "assistant",
                plan: payload.plan || undefined,
                steps: payload.steps || undefined,
                content: payload.summary || "Updated your app.",
                changedFiles: payload.changedFiles || [],
                snapshotId: payload.snapshot?.id,
                timestamp: new Date().toISOString(),
              };
              setMessages((prev) => [...prev, assistantMsg]);
              if (payload.snapshot) {
                setSnapshots((prev) => [payload.snapshot, ...prev].slice(0, 25));
              }
              if ((payload.changedFiles || []).length > 0) {
                pushLog("system", "Build complete — refreshing live preview.");
                lastBuildTimeRef.current = Date.now();
                const bundleResult = rebuildPreview(latestFiles, true);

                // Immediate auto-fix if Babel compile failed right after generation
                if (
                  bundleResult.errors.length > 0 &&
                  providerConfig.autoFix !== false &&
                  providerConfig.provider !== "demo" &&
                  autoFixBudgetRef.current > 0
                ) {
                  autoFixBudgetRef.current -= 1;
                  const firstErr = bundleResult.errors[0];
                  pendingFixTimerRef.current = setTimeout(() => {
                    handleFixBugRef.current?.(firstErr, true);
                  }, 400);
                }
              }
            }
          },
        });

        if (!receivedTerminalEvent && !controller.signal.aborted) {
          const fallbackMsg =
            collectedPartialText.trim() ||
            "The connection ended before the agent finished responding. Please try again (if using a free cloud host, it may have just woken up).";
          pushLog("warn", "Stream closed without a completion event.");
          setMessages((prev) => [
            ...prev,
            {
              id: `msg_${Date.now()}_fallback`,
              role: "assistant",
              content: fallbackMsg,
              timestamp: new Date().toISOString(),
            },
          ]);
        }
      } catch (err) {
        if (err.name !== "AbortError") {
          pushLog("error", err.message);
          setMessages((prev) => [
            ...prev,
            {
              id: `msg_${Date.now()}_err`,
              role: "assistant",
              content: `Generation failed: ${err.message}`,
              timestamp: new Date().toISOString(),
            },
          ]);
        }
      } finally {
        setIsGenerating(false);
        setStreamingState(null);
        setStreamingFilePath(null);
        abortRef.current = null;
      }
    },
    [
      currentProject,
      isGenerating,
      files,
      providerConfig,
      openFileTab,
      pushLog,
      rebuildPreview,
    ]
  );

  const handleSendPrompt = useCallback(
    (promptText) => runPromptInternal(promptText),
    [runPromptInternal]
  );

  const handleFixBug = useCallback(
    (errText, isAutoFix = false) => {
      const fixPrompt = `Fix this bug in the app and ensure it compiles and runs cleanly without errors:\n${errText}`;
      return runPromptInternal(fixPrompt, {
        errorContext: errText,
        isAutoFix,
      });
    },
    [runPromptInternal]
  );

  useEffect(() => {
    handleFixBugRef.current = handleFixBug;
  }, [handleFixBug]);

  const handleStop = () => {
    clearTimeout(pendingFixTimerRef.current);
    abortRef.current?.abort();
    setIsGenerating(false);
    setStreamingState(null);
    setStreamingFilePath(null);
    pushLog("warn", "Generation stopped by user.");
  };

  const handleSaveSettings = async (cfg) => {
    try {
      const { settings } = await saveServerSettings(cfg);
      setProviderConfig(settings);
      pushLog(
        "system",
        `AI provider synced across devices: ${settings.provider} (${settings.model})`
      );
    } catch (err) {
      pushLog("error", `Failed to save settings: ${err.message}`);
    }
  };

  const handleDownloadHtml = () => {
    const blob = new Blob([previewHtml], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(currentProject?.name || "app")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleLayout = (pane) => {
    setLayout((prev) => {
      const next = { ...prev, [pane]: !prev[pane] };
      if (!next.agent && !next.code && !next.preview) return prev;
      return next;
    });
  };

  const providerLabel =
    providerConfig.provider === "demo"
      ? "Demo AI"
      : providerConfig.model
      ? providerConfig.model.split("/").pop()
      : providerConfig.provider;

  const errorCount = consoleLogs.filter((l) => l.level === "error").length;

  return (
    <div className="h-[100dvh] w-screen flex flex-col bg-[#0e1525] text-[#f5f9fc] overflow-hidden">
      <TopBar
        projects={projects}
        currentProject={currentProject}
        onSelectProject={loadProjectById}
        onOpenNewProject={() => setShowNewProject(true)}
        onDeleteProject={handleDeleteProject}
        onRun={() => {
          rebuildPreview(files, true);
          setMobileTab("preview");
        }}
        onOpenSettings={() => setShowSettings(true)}
        onOpenCheckpoints={() => setShowCheckpoints(true)}
        onOpenPhoneConnect={() => setShowPhoneConnect(true)}
        onDownloadHtml={handleDownloadHtml}
        isGenerating={isGenerating}
        previewErrorCount={compileErrors.length + (activeError ? 1 : 0)}
        layout={layout}
        onToggleLayout={toggleLayout}
        providerLabel={providerLabel}
      />

      {/* DESKTOP / TABLET MULTI-PANE IDE (md and up) */}
      <div className="hidden md:flex flex-1 min-h-0 overflow-hidden">
        {layout.agent && (
          <div className="w-[340px] xl:w-[380px] shrink-0 h-full min-h-0">
            <AgentPanel
              messages={messages}
              streamingState={streamingState}
              onSendPrompt={handleSendPrompt}
              onStop={handleStop}
              onSelectFile={(path) => {
                openFileTab(path);
                if (!layout.code) setLayout((l) => ({ ...l, code: true }));
              }}
              onRestoreSnapshot={handleRestoreSnapshot}
              onFixBug={(err) => handleFixBug(err, false)}
              activeError={activeError}
              autoFixEnabled={providerConfig.autoFix !== false}
              isGenerating={isGenerating}
            />
          </div>
        )}

        {(layout.code || layout.preview) && (
          <div className="flex-1 flex flex-col min-w-0 min-h-0">
            <div className="flex-1 flex min-h-0 overflow-hidden">
              {layout.code && (
                <div
                  className={`flex min-w-0 min-h-0 ${
                    layout.preview ? "w-[50%]" : "w-full"
                  }`}
                >
                  <FileExplorer
                    files={files}
                    activeFile={activeFile}
                    onSelectFile={openFileTab}
                    onCreateFile={handleCreateFile}
                    onDeleteFile={handleDeleteFile}
                  />
                  <CodeEditorPane
                    files={files}
                    openTabs={openTabs}
                    activeFile={activeFile}
                    onSelectTab={setActiveFile}
                    onCloseTab={handleCloseTab}
                    onChangeFile={handleChangeFile}
                    onCreateFile={handleCreateFile}
                    streamingFilePath={streamingFilePath}
                  />
                </div>
              )}

              {layout.preview && (
                <div
                  className={`min-w-0 min-h-0 ${
                    layout.code ? "w-[50%]" : "w-full"
                  }`}
                >
                  <PreviewPane
                    previewHtml={previewHtml}
                    previewKey={previewKey}
                    onReload={() => rebuildPreview(files, true)}
                    compileErrors={compileErrors}
                    activeError={activeError}
                    onFixBug={(err) => handleFixBug(err, false)}
                    isGenerating={isGenerating}
                    projectName={currentProject?.name}
                  />
                </div>
              )}
            </div>

            <ConsolePane
              logs={consoleLogs}
              isOpen={consoleOpen}
              onToggle={() => setConsoleOpen((o) => !o)}
              onClear={() => {
                setConsoleLogs([]);
                setActiveError(null);
              }}
              onFixBug={(err) => handleFixBug(err, false)}
            />
          </div>
        )}
      </div>

      {/* MOBILE PHONE SINGLE-PANE VIEW (< md) */}
      <div className="flex md:hidden flex-1 flex-col min-h-0 overflow-hidden">
        <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
          {mobileTab === "agent" && (
            <AgentPanel
              messages={messages}
              streamingState={streamingState}
              onSendPrompt={handleSendPrompt}
              onStop={handleStop}
              onSelectFile={(path) => {
                openFileTab(path);
                setMobileTab("code");
              }}
              onRestoreSnapshot={handleRestoreSnapshot}
              onFixBug={(err) => handleFixBug(err, false)}
              onViewPreview={() => setMobileTab("preview")}
              activeError={activeError}
              autoFixEnabled={providerConfig.autoFix !== false}
              isGenerating={isGenerating}
            />
          )}

          {mobileTab === "preview" && (
            <PreviewPane
              previewHtml={previewHtml}
              previewKey={previewKey}
              onReload={() => rebuildPreview(files, true)}
              compileErrors={compileErrors}
              activeError={activeError}
              onFixBug={(err) => {
                setMobileTab("agent");
                handleFixBug(err, false);
              }}
              isGenerating={isGenerating}
              projectName={currentProject?.name}
            />
          )}

          {mobileTab === "code" && (
            <CodeEditorPane
              files={files}
              openTabs={openTabs}
              activeFile={activeFile}
              onSelectTab={(p) => openFileTab(p)}
              onCloseTab={handleCloseTab}
              onChangeFile={handleChangeFile}
              onCreateFile={handleCreateFile}
              streamingFilePath={streamingFilePath}
            />
          )}

          {mobileTab === "console" && (
            <ConsolePane
              logs={consoleLogs}
              isOpen={true}
              fullHeight={true}
              onClear={() => {
                setConsoleLogs([]);
                setActiveError(null);
              }}
              onFixBug={(err) => {
                setMobileTab("agent");
                handleFixBug(err, false);
              }}
            />
          )}
        </div>

        {/* Sticky Mobile Bottom Navigation Bar */}
        <nav className="h-14 bg-[#1c2333] border-t border-[#2b3245] grid grid-cols-4 shrink-0 pb-safe select-none">
          <button
            onClick={() => setMobileTab("agent")}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer relative ${
              mobileTab === "agent" ? "text-[#66b2ff]" : "text-slate-400"
            }`}
          >
            <Sparkles className={`w-4 h-4 ${isGenerating ? "animate-pulse text-[#f26207]" : ""}`} />
            <span>Agent</span>
          </button>

          <button
            onClick={() => setMobileTab("preview")}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer relative ${
              mobileTab === "preview" ? "text-[#66b2ff]" : "text-slate-400"
            }`}
          >
            <Eye className="w-4 h-4" />
            <span>Preview</span>
            {activeError && (
              <span className="absolute top-2 right-5 w-2 h-2 rounded-full bg-rose-500" />
            )}
          </button>

          <button
            onClick={() => setMobileTab("code")}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer ${
              mobileTab === "code" ? "text-[#66b2ff]" : "text-slate-400"
            }`}
          >
            <Code2 className="w-4 h-4" />
            <span>Code</span>
          </button>

          <button
            onClick={() => setMobileTab("console")}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer relative ${
              mobileTab === "console" ? "text-[#66b2ff]" : "text-slate-400"
            }`}
          >
            <Terminal className="w-4 h-4" />
            <span>Console</span>
            {errorCount > 0 && (
              <span className="absolute top-1.5 right-4 px-1 rounded-full bg-rose-600 text-[9px] text-white">
                {errorCount}
              </span>
            )}
          </button>
        </nav>
      </div>

      {showSettings && (
        <SettingsModal
          config={providerConfig}
          onSave={handleSaveSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showNewProject && (
        <NewProjectModal
          onCreate={handleCreateProject}
          onClose={() => setShowNewProject(false)}
        />
      )}

      {showCheckpoints && (
        <CheckpointsModal
          snapshots={snapshots}
          onRestore={handleRestoreSnapshot}
          onClose={() => setShowCheckpoints(false)}
        />
      )}

      {showPhoneConnect && (
        <PhoneConnectModal
          urls={lanUrls}
          onClose={() => setShowPhoneConnect(false)}
        />
      )}
    </div>
  );
}
