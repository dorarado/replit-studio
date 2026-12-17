import React from "react";
import {
  Terminal,
  Trash2,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  AlertTriangle,
  Wand2,
} from "lucide-react";

export default function ConsolePane({
  logs,
  isOpen,
  onToggle,
  onClear,
  onFixBug,
  fullHeight = false,
}) {
  const errorCount = logs.filter((l) => l.level === "error").length;
  const lastError = [...logs].reverse().find((l) => l.level === "error");

  return (
    <div
      className={`border-t border-[#2b3245] bg-[#0b101b] flex flex-col shrink-0 transition-all ${
        fullHeight ? "h-full border-t-0 flex-1" : isOpen ? "h-44" : "h-8"
      }`}
    >
      <div className="h-9 md:h-8 px-3 flex items-center justify-between bg-[#151c2c] border-b border-[#2b3245]/70 select-none shrink-0">
        <button
          onClick={fullHeight ? undefined : onToggle}
          className="flex items-center gap-2 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
        >
          <Terminal className="w-3.5 h-3.5 text-slate-400" />
          <span>Console</span>
          {logs.length > 0 && (
            <span className="px-1.5 py-0.2 rounded bg-[#2b3245] text-[10px] text-slate-300">
              {logs.length}
            </span>
          )}
          {errorCount > 0 && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-rose-500/20 text-[10px] text-rose-400">
              <AlertCircle className="w-3 h-3" />
              {errorCount}
            </span>
          )}
          {!fullHeight &&
            (isOpen ? (
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
            ))}
        </button>

        <div className="flex items-center gap-2">
          {lastError && onFixBug && (
            <button
              onClick={() => onFixBug(lastError.message)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-[11px] font-medium text-white cursor-pointer"
            >
              <Wand2 className="w-3 h-3" />
              Fix Last Error
            </button>
          )}
          {(isOpen || fullHeight) && (
            <button
              onClick={onClear}
              className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              Clear
            </button>
          )}
        </div>
      </div>

      {(isOpen || fullHeight) && (
        <div className="flex-1 overflow-auto p-2 font-mono text-xs space-y-1">
          {logs.length === 0 ? (
            <div className="text-slate-500 px-2 py-1">
              Console output and runtime errors from the live preview appear here...
            </div>
          ) : (
            logs.map((entry) => (
              <div
                key={entry.id}
                className={`flex items-start gap-2 px-2 py-1 rounded ${
                  entry.level === "error"
                    ? "bg-rose-500/10 text-rose-300"
                    : entry.level === "warn"
                    ? "bg-amber-500/10 text-amber-300"
                    : entry.level === "system"
                    ? "text-sky-300"
                    : "text-slate-300"
                }`}
              >
                <span className="text-[10px] text-slate-500 shrink-0 pt-0.5">
                  {new Date(entry.timestamp).toLocaleTimeString([], {
                    hour12: false,
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}
                </span>
                {entry.level === "error" && (
                  <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                )}
                {entry.level === "warn" && (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                )}
                <pre className="m-0 whitespace-pre-wrap break-all flex-1">
                  {entry.message}
                </pre>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
