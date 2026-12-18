import React, { useState, useRef, useEffect } from "react";
import {
  Send,
  Square,
  Sparkles,
  FileCode2,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Trash2,
  Bot,
  User,
  Wand2,
  Eye,
  ChevronDown,
  ChevronRight,
  ListChecks,
  Brain,
  AlertCircle,
} from "lucide-react";

const STARTER_PROMPTS = [
  "Build a Pomodoro focus timer with task checklist",
  "Build a Kanban sprint board with search & tags",
  "Build an expense & budget tracker with balance cards",
  "Build a playable Neon Snake arcade game",
];

function renderInlineMarkdown(text) {
  const parts = [];
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match;
  let key = 0;
  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(
        <strong key={key++} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(
        <code
          key={key++}
          className="px-1.5 py-0.5 rounded bg-[#0e1525] border border-[#2b3245] font-mono text-[11px] text-[#7cc4ff]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = match.index + token.length;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function FormattedMessage({ text }) {
  if (!text) return null;
  const lines = String(text).split(/\r?\n/);
  return (
    <div className="space-y-1.5 break-words">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        const bulletMatch = trimmed.match(/^[-*]\s+(.*)$/);
        if (bulletMatch) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="text-[#66b2ff] mt-0.5 select-none">•</span>
              <span className="flex-1">{renderInlineMarkdown(bulletMatch[1])}</span>
            </div>
          );
        }
        const numMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
        if (numMatch) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="text-[#66b2ff] font-mono text-[11px] mt-0.5 shrink-0">
                {numMatch[1]}
              </span>
              <span className="flex-1">{renderInlineMarkdown(numMatch[2])}</span>
            </div>
          );
        }
        return <div key={i}>{renderInlineMarkdown(line)}</div>;
      })}
    </div>
  );
}

function StepsTimeline({ steps, collapsible = false, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  if (!steps || steps.length === 0) return null;

  const doneCount = steps.filter((s) => s.status === "done").length;

  const list = (
    <div className="space-y-1.5">
      {steps.map((step, idx) => (
        <div
          key={step.id || idx}
          className="flex items-start justify-between gap-2 text-[11px] leading-snug"
        >
          <div className="flex items-start gap-2 min-w-0">
            {step.status === "done" ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
            ) : step.status === "error" ? (
              <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
            ) : (
              <Loader2 className="w-3.5 h-3.5 text-[#0079f2] animate-spin shrink-0 mt-0.5" />
            )}
            <span
              className={
                step.status === "running"
                  ? "text-slate-100 font-medium"
                  : "text-slate-300"
              }
            >
              {step.title}
            </span>
          </div>
          {step.detail && (
            <span className="text-[10px] text-slate-500 font-mono shrink-0">
              {step.detail}
            </span>
          )}
        </div>
      ))}
    </div>
  );

  if (!collapsible) {
    return (
      <div className="rounded-lg bg-[#0e1525]/80 border border-[#2b3245] p-2.5 space-y-2">
        <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <ListChecks className="w-3 h-3 text-[#66b2ff]" />
            Agent Steps
          </span>
          <span className="text-slate-500">
            {doneCount}/{steps.length}
          </span>
        </div>
        {list}
      </div>
    );
  }

  return (
    <div className="mb-2.5 rounded-lg bg-[#0e1525]/70 border border-[#2b3245]/90 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-2.5 py-1.5 flex items-center justify-between text-[11px] font-medium text-slate-300 hover:text-white hover:bg-[#2b3245]/30 transition cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5">
          <ListChecks className="w-3.5 h-3.5 text-emerald-400" />
          <span>Completed {steps.length} steps</span>
        </span>
        {open ? (
          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        )}
      </button>
      {open && (
        <div className="px-2.5 pb-2.5 pt-1 border-t border-[#2b3245]/70">
          {list}
        </div>
      )}
    </div>
  );
}

export default function AgentPanel({
  messages,
  streamingState,
  onSendPrompt,
  onStop,
  onSelectFile,
  onRestoreSnapshot,
  onFixBug,
  onViewPreview,
  activeError,
  autoFixEnabled,
  isGenerating,
}) {
  const [input, setInput] = useState("");
  const [showThinking, setShowThinking] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, streamingState]);

  const handleSubmit = (e) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isGenerating) return;
    setInput("");
    onSendPrompt(trimmed);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const liveNarrative =
    streamingState?.summary || streamingState?.assistantText || "";

  return (
    <aside className="flex flex-col h-full bg-[#151c2c] md:border-r border-[#2b3245] select-text">
      {/* Header */}
      <div className="h-10 px-3.5 border-b border-[#2b3245] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
          <Sparkles className="w-4 h-4 text-[#f26207]" />
          <span>Agent</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#0079f2]/20 text-[#66b2ff] font-medium">
            {autoFixEnabled ? "Auto-Fix ON" : "Manual Fix"}
          </span>
        </div>

        {onViewPreview && (
          <button
            type="button"
            onClick={onViewPreview}
            className="md:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#0079f2]/15 text-[#66b2ff] text-[11px] font-medium cursor-pointer"
          >
            <Eye className="w-3 h-3" />
            Preview
          </button>
        )}
      </div>

      {/* Active Error Banner */}
      {activeError && !isGenerating && (
        <div className="mx-3 mt-2.5 p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-between gap-2 shrink-0">
          <div className="text-[11px] text-rose-200 truncate">
            Bug detected: {activeError}
          </div>
          <button
            type="button"
            onClick={() => onFixBug(activeError)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold shrink-0 cursor-pointer"
          >
            <Wand2 className="w-3 h-3" />
            Fix Bug
          </button>
        </div>
      )}

      {/* Chat Messages */}
      <div ref={scrollRef} className="flex-1 overflow-auto p-3.5 space-y-4">
        {messages.map((msg) => (
          <div key={msg.id} className="space-y-2">
            <div className="flex items-center gap-2 text-[11px] font-medium text-slate-400">
              {msg.role === "user" ? (
                <>
                  <div className="w-5 h-5 rounded-full bg-[#2b3245] flex items-center justify-center text-slate-200">
                    <User className="w-3 h-3" />
                  </div>
                  <span>You</span>
                </>
              ) : (
                <>
                  <div className="w-5 h-5 rounded-full bg-gradient-to-br from-[#f26207] to-[#ff8c38] flex items-center justify-center text-white">
                    <Bot className="w-3 h-3" />
                  </div>
                  <span className="text-slate-200">Replit Agent</span>
                </>
              )}
            </div>

            <div
              className={`rounded-xl px-3.5 py-2.5 text-sm md:text-xs leading-relaxed ${
                msg.role === "user"
                  ? "bg-[#0079f2]/15 border border-[#0079f2]/30 text-slate-100"
                  : "bg-[#1c2333] border border-[#2b3245] text-slate-200"
              }`}
            >
              {msg.role === "assistant" && msg.steps && msg.steps.length > 0 && (
                <StepsTimeline steps={msg.steps} collapsible={true} defaultOpen={false} />
              )}

              {msg.plan && (
                <div className="mb-2.5 pb-2 border-b border-[#2b3245]/80 text-xs md:text-[11px] text-slate-300">
                  <div className="font-semibold text-slate-400 uppercase tracking-wider text-[10px] mb-1">
                    Plan
                  </div>
                  <FormattedMessage text={msg.plan} />
                </div>
              )}

              {msg.role === "user" ? (
                <div className="whitespace-pre-wrap">{msg.content}</div>
              ) : (
                <FormattedMessage text={msg.content} />
              )}

              {msg.changedFiles && msg.changedFiles.length > 0 && (
                <div className="mt-3 pt-2.5 border-t border-[#2b3245]/80 space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Files Updated
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {msg.changedFiles.map((f) => (
                      <button
                        key={`${f.action}-${f.path}`}
                        onClick={() => f.action !== "delete" && onSelectFile(f.path)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#0e1525] hover:bg-[#2b3245] border border-[#2b3245] text-[11px] text-slate-200 transition cursor-pointer"
                      >
                        {f.action === "delete" ? (
                          <Trash2 className="w-3 h-3 text-rose-400" />
                        ) : (
                          <FileCode2 className="w-3 h-3 text-emerald-400" />
                        )}
                        <span>{f.path}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-2.5 pt-2 border-t border-[#2b3245]/60 flex items-center justify-between gap-2 empty:hidden">
                {msg.snapshotId && (
                  <button
                    onClick={() => onRestoreSnapshot(msg.snapshotId)}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-[#66b2ff] transition cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Restore checkpoint
                  </button>
                )}
                {msg.changedFiles && msg.changedFiles.length > 0 && onViewPreview && (
                  <button
                    onClick={onViewPreview}
                    className="md:hidden inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
                  >
                    <Eye className="w-3 h-3" />
                    Open Preview
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}

        {/* Live Streaming Assistant Card */}
        {isGenerating && streamingState && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-[11px] font-medium text-slate-300">
              <div className="w-5 h-5 rounded-full bg-gradient-to-br from-[#f26207] to-[#ff8c38] flex items-center justify-center text-white">
                <Loader2 className="w-3 h-3 animate-spin" />
              </div>
              <span>{streamingState.status || "Working..."}</span>
            </div>

            <div className="rounded-xl px-3.5 py-2.5 text-sm md:text-xs bg-[#1c2333] border border-[#0079f2]/40 space-y-2.5">
              {streamingState.steps && streamingState.steps.length > 0 && (
                <StepsTimeline steps={streamingState.steps} collapsible={false} />
              )}

              {streamingState.thinking && (
                <div className="rounded-lg bg-[#0e1525]/60 border border-[#2b3245] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowThinking((v) => !v)}
                    className="w-full px-2.5 py-1.5 flex items-center justify-between text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Brain className="w-3 h-3 text-purple-400" />
                      Thought process
                    </span>
                    {showThinking ? (
                      <ChevronDown className="w-3 h-3" />
                    ) : (
                      <ChevronRight className="w-3 h-3" />
                    )}
                  </button>
                  {showThinking && (
                    <div className="px-2.5 pb-2 text-[11px] text-slate-400 whitespace-pre-wrap border-t border-[#2b3245]/60 pt-1.5 max-h-36 overflow-auto">
                      {streamingState.thinking}
                    </div>
                  )}
                </div>
              )}

              {streamingState.plan && (
                <div className="text-xs md:text-[11px] text-slate-300">
                  <div className="font-semibold text-slate-400 uppercase tracking-wider text-[10px] mb-1">
                    Plan
                  </div>
                  <FormattedMessage text={streamingState.plan} />
                </div>
              )}

              {streamingState.activeFiles.length > 0 && (
                <div className="space-y-1">
                  {streamingState.activeFiles.map((file) => (
                    <button
                      key={file.path}
                      onClick={() => onSelectFile(file.path)}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#0e1525] border border-[#2b3245] text-[11px] cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 text-slate-200 font-mono">
                        {file.done ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Loader2 className="w-3.5 h-3.5 text-[#0079f2] animate-spin" />
                        )}
                        {file.path}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {file.done ? "Done" : "Writing..."}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {liveNarrative && (
                <div className="text-slate-200 pt-2 border-t border-[#2b3245]/70">
                  <FormattedMessage text={liveNarrative} />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Quick Starter Ideas */}
        {messages.length <= 1 && !isGenerating && (
          <div className="pt-2 space-y-2">
            <div className="text-[11px] font-medium text-slate-400">
              Tap a prompt or type your own below:
            </div>
            <div className="space-y-1.5">
              {STARTER_PROMPTS.map((p) => (
                <button
                  key={p}
                  onClick={() => onSendPrompt(p)}
                  className="w-full text-left px-3 py-2.5 rounded-lg bg-[#0e1525] hover:bg-[#1c2333] border border-[#2b3245] hover:border-[#0079f2]/50 text-xs text-slate-300 hover:text-white transition cursor-pointer"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Prompt Input */}
      <form
        onSubmit={handleSubmit}
        className="p-2.5 sm:p-3 border-t border-[#2b3245] bg-[#151c2c] shrink-0"
      >
        <div className="rounded-xl bg-[#0e1525] border border-[#2b3245] focus-within:border-[#0079f2] transition p-2">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a question or tell the Agent what to build, change, or fix..."
            className="w-full bg-transparent text-base md:text-xs text-slate-100 placeholder:text-slate-500 resize-none focus:outline-none leading-relaxed"
          />
          <div className="flex items-center justify-between pt-1.5">
            <span className="text-[10px] text-slate-500 hidden sm:inline">
              Enter to send · Shift+Enter newline
            </span>
            <span className="text-[10px] text-slate-500 sm:hidden">
              Mobile AI Agent
            </span>
            {isGenerating ? (
              <button
                type="button"
                onClick={onStop}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-medium text-white cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
                Stop
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0079f2] hover:bg-[#0091ff] disabled:opacity-40 disabled:pointer-events-none text-xs font-medium text-white transition cursor-pointer"
              >
                <Send className="w-3 h-3" />
                Send
              </button>
            )}
          </div>
        </div>
      </form>
    </aside>
  );
}
