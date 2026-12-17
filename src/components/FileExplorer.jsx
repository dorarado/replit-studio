import React, { useState } from "react";
import {
  FileCode2,
  FileText,
  FileJson,
  Folder,
  FolderOpen,
  FilePlus,
  Trash2,
} from "lucide-react";

function getFileIcon(name) {
  if (name.endsWith(".jsx") || name.endsWith(".tsx") || name.endsWith(".js") || name.endsWith(".ts")) {
    return <FileCode2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />;
  }
  if (name.endsWith(".css")) {
    return <FileCode2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />;
  }
  if (name.endsWith(".html")) {
    return <FileCode2 className="w-3.5 h-3.5 text-orange-400 shrink-0" />;
  }
  if (name.endsWith(".json")) {
    return <FileJson className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
  }
  return <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />;
}

function buildTree(paths) {
  const root = { dirs: {}, files: [] };
  for (const fullPath of paths.sort()) {
    const parts = fullPath.split("/");
    let node = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const dir = parts[i];
      if (!node.dirs[dir]) node.dirs[dir] = { dirs: {}, files: [] };
      node = node.dirs[dir];
    }
    node.files.push({ name: parts[parts.length - 1], path: fullPath });
  }
  return root;
}

function TreeNode({ node, depth, activeFile, onSelectFile, onDeleteFile }) {
  const [collapsed, setCollapsed] = useState({});

  return (
    <div>
      {Object.entries(node.dirs)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([dirName, child]) => {
          const isClosed = Boolean(collapsed[dirName]);
          return (
            <div key={dirName}>
              <button
                onClick={() =>
                  setCollapsed((prev) => ({ ...prev, [dirName]: !prev[dirName] }))
                }
                style={{ paddingLeft: `${depth * 12 + 8}px` }}
                className="w-full flex items-center gap-1.5 py-1 pr-2 text-xs text-slate-300 hover:bg-[#1c2333] cursor-pointer"
              >
                {isClosed ? (
                  <Folder className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                ) : (
                  <FolderOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                )}
                <span className="truncate">{dirName}</span>
              </button>
              {!isClosed && (
                <TreeNode
                  node={child}
                  depth={depth + 1}
                  activeFile={activeFile}
                  onSelectFile={onSelectFile}
                  onDeleteFile={onDeleteFile}
                />
              )}
            </div>
          );
        })}

      {node.files.map((file) => {
        const isActive = file.path === activeFile;
        const protectedFile = file.path === "index.html";
        return (
          <div
            key={file.path}
            style={{ paddingLeft: `${depth * 12 + 12}px` }}
            className={`group flex items-center justify-between pr-2 py-1 text-xs cursor-pointer ${
              isActive
                ? "bg-[#0079f2]/20 text-white font-medium border-r-2 border-[#0079f2]"
                : "text-slate-300 hover:bg-[#1c2333]"
            }`}
            onClick={() => onSelectFile(file.path)}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              {getFileIcon(file.name)}
              <span className="truncate font-mono text-[11px]">{file.name}</span>
            </div>
            {!protectedFile && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteFile(file.path);
                }}
                title="Delete file"
                className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:text-rose-400 text-slate-500 transition cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function FileExplorer({
  files,
  activeFile,
  onSelectFile,
  onCreateFile,
  onDeleteFile,
}) {
  const [creating, setCreating] = useState(false);
  const [newPath, setNewPath] = useState("");

  const tree = buildTree(Object.keys(files || {}));

  const handleCreate = (e) => {
    e.preventDefault();
    const cleaned = newPath.trim().replace(/^\/+/, "");
    if (!cleaned) return;
    onCreateFile(cleaned);
    setNewPath("");
    setCreating(false);
  };

  return (
    <div className="w-48 bg-[#121826] border-r border-[#2b3245] flex flex-col shrink-0 select-none">
      <div className="h-9 px-3 border-b border-[#2b3245] flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Files
        </span>
        <button
          onClick={() => setCreating((v) => !v)}
          title="New file"
          className="p-1 rounded hover:bg-[#1c2333] text-slate-400 hover:text-white cursor-pointer"
        >
          <FilePlus className="w-3.5 h-3.5" />
        </button>
      </div>

      {creating && (
        <form onSubmit={handleCreate} className="p-2 border-b border-[#2b3245]">
          <input
            autoFocus
            value={newPath}
            onChange={(e) => setNewPath(e.target.value)}
            placeholder="src/utils.js"
            className="w-full bg-[#0e1525] border border-[#0079f2] rounded px-2 py-1 text-xs font-mono text-white focus:outline-none"
          />
        </form>
      )}

      <div className="flex-1 overflow-auto py-1.5">
        <TreeNode
          node={tree}
          depth={0}
          activeFile={activeFile}
          onSelectFile={onSelectFile}
          onDeleteFile={onDeleteFile}
        />
      </div>
    </div>
  );
}
