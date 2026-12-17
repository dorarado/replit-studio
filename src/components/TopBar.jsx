import React from "react";
import {
  Play,
  RotateCw,
  FolderPlus,
  Settings,
  Download,
  History,
  PanelLeft,
  Code2,
  Eye,
  Trash2,
  Sparkles,
  Smartphone,
} from "lucide-react";

export default function TopBar({
  projects,
  currentProject,
  onSelectProject,
  onOpenNewProject,
  onDeleteProject,
  onRun,
  onOpenSettings,
  onOpenCheckpoints,
  onOpenPhoneConnect,
  onDownloadHtml,
  isGenerating,
  previewErrorCount,
  layout,
  onToggleLayout,
  providerLabel,
}) {
  return (
    <header className="h-12 bg-[#1c2333] border-b border-[#2b3245] px-2.5 sm:px-3 flex items-center justify-between gap-2 shrink-0 select-none">
      {/* Left: Brand & Project Selector */}
      <div className="flex items-center gap-2 min-w-0">
        <div className="flex items-center gap-2 font-bold text-sm tracking-tight text-white shrink-0">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#f26207] to-[#ff8c38] flex items-center justify-center shadow-sm">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <span className="hidden sm:inline">Replit Studio</span>
        </div>

        <span className="text-[#3c445c] hidden sm:inline">/</span>

        <div className="flex items-center gap-1 min-w-0">
          <select
            value={currentProject?.id || ""}
            onChange={(e) => onSelectProject(e.target.value)}
            className="bg-[#0e1525] border border-[#2b3245] hover:border-[#3e4863] rounded-md px-2 py-1 text-xs font-medium text-slate-100 max-w-[125px] sm:max-w-[190px] truncate focus:outline-none focus:border-[#0079f2]"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <button
            onClick={onOpenNewProject}
            title="New Repl / Project"
            className="p-1.5 rounded-md bg-[#0e1525] hover:bg-[#2b3245] border border-[#2b3245] text-slate-300 hover:text-white transition cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </button>

          {projects.length > 1 && (
            <button
              onClick={() => currentProject && onDeleteProject(currentProject.id)}
              title="Delete current project"
              className="hidden sm:inline-flex p-1.5 rounded-md hover:bg-rose-500/15 text-slate-400 hover:text-rose-400 transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Center: Run Button */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={onRun}
          className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer shadow-sm ${
            isGenerating
              ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
              : previewErrorCount > 0
              ? "bg-rose-600 hover:bg-rose-500 text-white"
              : "bg-[#00a152] hover:bg-[#00b85e] text-white"
          }`}
        >
          {isGenerating ? (
            <>
              <RotateCw className="w-3.5 h-3.5 animate-spin" />
              <span className="hidden xs:inline">Building...</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Run</span>
            </>
          )}
        </button>
      </div>

      {/* Right: Layout Toggles, Phone Access, History, Export, Settings */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <div className="hidden md:flex items-center bg-[#0e1525] border border-[#2b3245] rounded-md p-0.5 mr-1">
          <button
            onClick={() => onToggleLayout("agent")}
            title="Toggle AI Agent panel"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium transition cursor-pointer ${
              layout.agent
                ? "bg-[#2b3245] text-white"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <PanelLeft className="w-3 h-3" />
            Agent
          </button>
          <button
            onClick={() => onToggleLayout("code")}
            title="Toggle Code Editor"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium transition cursor-pointer ${
              layout.code
                ? "bg-[#2b3245] text-white"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Code2 className="w-3 h-3" />
            Code
          </button>
          <button
            onClick={() => onToggleLayout("preview")}
            title="Toggle Live Preview"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium transition cursor-pointer ${
              layout.preview
                ? "bg-[#2b3245] text-white"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Eye className="w-3 h-3" />
            Preview
          </button>
        </div>

        <button
          onClick={onOpenPhoneConnect}
          title="Open on Phone"
          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-xs font-medium text-emerald-300 transition cursor-pointer"
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Phone</span>
        </button>

        <button
          onClick={onOpenCheckpoints}
          title="Checkpoints & Version History"
          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md bg-[#0e1525] hover:bg-[#2b3245] border border-[#2b3245] text-xs text-slate-300 hover:text-white transition cursor-pointer"
        >
          <History className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">History</span>
        </button>

        <button
          onClick={onDownloadHtml}
          title="Download built app as standalone HTML"
          className="hidden sm:inline-flex items-center gap-1 px-2 py-1.5 rounded-md bg-[#0e1525] hover:bg-[#2b3245] border border-[#2b3245] text-xs text-slate-300 hover:text-white transition cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Export</span>
        </button>

        <button
          onClick={onOpenSettings}
          title="Configure Open-Source AI Model"
          className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-md bg-[#0079f2]/15 hover:bg-[#0079f2]/25 border border-[#0079f2]/40 text-xs font-medium text-[#66b2ff] transition cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5" />
          <span className="hidden sm:inline max-w-[95px] truncate">{providerLabel}</span>
        </button>
      </div>
    </header>
  );
}
