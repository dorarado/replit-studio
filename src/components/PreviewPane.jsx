import React, { useState } from "react";
import {
  RefreshCw,
  ExternalLink,
  Monitor,
  Tablet,
  Smartphone,
  Globe,
  AlertTriangle,
  Wand2,
} from "lucide-react";

const VIEWPORTS = {
  desktop: { width: "100%", label: "Desktop" },
  tablet: { width: "768px", label: "Tablet" },
  mobile: { width: "390px", label: "Mobile" },
};

export default function PreviewPane({
  previewHtml,
  previewKey,
  onReload,
  compileErrors,
  activeError,
  onFixBug,
  isGenerating,
  projectName,
}) {
  const [viewport, setViewport] = useState("desktop");

  const openInNewTab = () => {
    const blob = new Blob([previewHtml], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <section className="flex flex-col h-full bg-[#0e1525] md:border-l border-[#2b3245] min-w-0">
      {/* Browser Bar */}
      <div className="h-9 px-2.5 bg-[#151c2c] border-b border-[#2b3245] flex items-center justify-between gap-2 shrink-0 select-none">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <button
            onClick={onReload}
            title="Reload preview"
            className="p-1.5 rounded hover:bg-[#2b3245] text-slate-400 hover:text-white transition cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>

          <div className="flex items-center gap-1.5 flex-1 min-w-0 bg-[#0e1525] border border-[#2b3245] rounded-md px-2.5 py-1 text-[11px] text-slate-400 truncate">
            <Globe className="w-3 h-3 text-emerald-400 shrink-0" />
            <span className="truncate font-mono">
              https://{(projectName || "app").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.replit.app
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {activeError && onFixBug && (
            <button
              onClick={() => onFixBug(activeError)}
              disabled={isGenerating}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-[10px] font-semibold cursor-pointer mr-1"
            >
              <Wand2 className="w-3 h-3" />
              Fix Bug
            </button>
          )}

          {compileErrors.length > 0 && !onFixBug && (
            <span
              title={compileErrors.join("\n")}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px] font-medium mr-1"
            >
              <AlertTriangle className="w-3 h-3" />
              Error
            </span>
          )}

          <div className="hidden sm:flex items-center bg-[#0e1525] border border-[#2b3245] rounded-md p-0.5">
            <button
              onClick={() => setViewport("desktop")}
              title="Desktop view"
              className={`p-1 rounded cursor-pointer ${
                viewport === "desktop"
                  ? "bg-[#2b3245] text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Monitor className="w-3 h-3" />
            </button>
            <button
              onClick={() => setViewport("tablet")}
              title="Tablet view"
              className={`p-1 rounded cursor-pointer ${
                viewport === "tablet"
                  ? "bg-[#2b3245] text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Tablet className="w-3 h-3" />
            </button>
            <button
              onClick={() => setViewport("mobile")}
              title="Mobile view"
              className={`p-1 rounded cursor-pointer ${
                viewport === "mobile"
                  ? "bg-[#2b3245] text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Smartphone className="w-3 h-3" />
            </button>
          </div>

          <button
            onClick={openInNewTab}
            title="Open live preview in new tab"
            className="p-1.5 rounded hover:bg-[#2b3245] text-slate-400 hover:text-white transition cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Sandboxed Live Preview Frame */}
      <div className="flex-1 bg-[#0a0f1a] flex items-center justify-center overflow-auto p-0">
        <div
          style={{
            width: VIEWPORTS[viewport].width,
            maxWidth: "100%",
          }}
          className={`h-full transition-all duration-200 ${
            viewport !== "desktop"
              ? "my-3 border border-[#2b3245] rounded-xl overflow-hidden shadow-2xl h-[calc(100%-24px)]"
              : ""
          }`}
        >
          <iframe
            key={previewKey}
            title="Live App Preview"
            srcDoc={previewHtml}
            sandbox="allow-scripts allow-forms allow-modals allow-popups"
            className="w-full h-full border-0 bg-white"
          />
        </div>
      </div>
    </section>
  );
}
