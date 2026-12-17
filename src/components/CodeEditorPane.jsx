import React, { useMemo, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { javascript } from "@codemirror/lang-javascript";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { json } from "@codemirror/lang-json";
import { oneDark } from "@codemirror/theme-one-dark";
import { X, Loader2, FilePlus } from "lucide-react";

function getExtensions(filePath) {
  if (!filePath) return [];
  if (/\.(jsx?|tsx?)$/i.test(filePath)) {
    return [
      javascript({
        jsx: true,
        typescript: /\.tsx?$/i.test(filePath),
      }),
    ];
  }
  if (/\.html?$/i.test(filePath)) return [html()];
  if (/\.css$/i.test(filePath)) return [css()];
  if (/\.json$/i.test(filePath)) return [json()];
  return [];
}

export default function CodeEditorPane({
  files,
  openTabs,
  activeFile,
  onSelectTab,
  onCloseTab,
  onChangeFile,
  onCreateFile,
  streamingFilePath,
}) {
  const [creating, setCreating] = useState(false);
  const [newPath, setNewPath] = useState("");
  const extensions = useMemo(() => getExtensions(activeFile), [activeFile]);
  const value = activeFile && files[activeFile] !== undefined ? files[activeFile] : "";
  const allFiles = Object.keys(files || {}).sort();

  const handleMobileCreate = (e) => {
    e.preventDefault();
    const cleaned = newPath.trim().replace(/^\/+/, "");
    if (!cleaned || !onCreateFile) return;
    onCreateFile(cleaned);
    setNewPath("");
    setCreating(false);
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-[#0e1525]">
      {/* Mobile File Picker Bar */}
      <div className="md:hidden h-10 px-2.5 bg-[#151c2c] border-b border-[#2b3245] flex items-center gap-2 shrink-0">
        <select
          value={activeFile}
          onChange={(e) => onSelectTab(e.target.value)}
          className="flex-1 bg-[#0e1525] border border-[#2b3245] rounded-md px-2.5 py-1 text-xs font-mono text-slate-100 focus:outline-none focus:border-[#0079f2]"
        >
          {allFiles.map((path) => (
            <option key={path} value={path}>
              {path}
            </option>
          ))}
        </select>
        {onCreateFile && (
          <button
            type="button"
            onClick={() => setCreating((v) => !v)}
            className="p-1.5 rounded-md bg-[#0e1525] border border-[#2b3245] text-slate-300 cursor-pointer"
            title="New file"
          >
            <FilePlus className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {creating && (
        <form
          onSubmit={handleMobileCreate}
          className="md:hidden p-2 bg-[#121826] border-b border-[#2b3245] flex gap-2"
        >
          <input
            autoFocus
            value={newPath}
            onChange={(e) => setNewPath(e.target.value)}
            placeholder="src/components/Card.jsx"
            className="flex-1 bg-[#0e1525] border border-[#0079f2] rounded px-2.5 py-1 text-xs font-mono text-white focus:outline-none"
          />
          <button
            type="submit"
            className="px-3 py-1 rounded bg-[#0079f2] text-xs font-medium text-white"
          >
            Add
          </button>
        </form>
      )}

      {/* Desktop Open Tabs */}
      <div className="hidden md:flex h-9 bg-[#151c2c] border-b border-[#2b3245] items-center overflow-x-auto shrink-0 select-none">
        {openTabs.map((tabPath) => {
          const active = tabPath === activeFile;
          const isStreaming = streamingFilePath === tabPath;
          const label = tabPath.split("/").pop();
          return (
            <div
              key={tabPath}
              onClick={() => onSelectTab(tabPath)}
              title={tabPath}
              className={`group flex items-center gap-1.5 h-full px-3 border-r border-[#2b3245] text-xs font-mono cursor-pointer shrink-0 ${
                active
                  ? "bg-[#0e1525] text-white border-t-2 border-t-[#0079f2]"
                  : "text-slate-400 hover:text-slate-200 hover:bg-[#1c2333]"
              }`}
            >
              {isStreaming && (
                <Loader2 className="w-3 h-3 text-[#f26207] animate-spin" />
              )}
              <span>{label}</span>
              {openTabs.length > 1 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tabPath);
                  }}
                  className="opacity-60 hover:opacity-100 hover:text-white cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* CodeMirror Editor */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {activeFile ? (
          <CodeMirror
            value={value}
            height="100%"
            theme={oneDark}
            extensions={extensions}
            onChange={(val) => onChangeFile(activeFile, val)}
            basicSetup={{
              lineNumbers: true,
              foldGutter: true,
              highlightActiveLine: true,
              autocompletion: true,
              bracketMatching: true,
              closeBrackets: true,
            }}
            className="h-full"
          />
        ) : (
          <div className="h-full flex items-center justify-center text-xs text-slate-500">
            Select a file to view or edit code.
          </div>
        )}
      </div>
    </div>
  );
}
