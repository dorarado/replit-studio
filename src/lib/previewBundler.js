import * as Babel from "@babel/standalone";

const CONSOLE_BRIDGE_SCRIPT = `<script>
(function() {
  const send = (level, args) => {
    try {
      const serialized = Array.from(args).map((a) => {
        if (a instanceof Error) return a.stack || a.message;
        if (typeof a === "object" && a !== null) {
          try { return JSON.stringify(a, null, 2); } catch { return String(a); }
        }
        return String(a);
      });
      window.parent.postMessage({
        source: "replit-preview",
        type: "console",
        level,
        args: serialized,
        timestamp: new Date().toISOString()
      }, "*");
    } catch {}
  };
  ["log", "info", "warn", "error"].forEach((level) => {
    const orig = console[level];
    console[level] = function(...args) {
      send(level, args);
      return orig.apply(console, args);
    };
  });
  window.addEventListener("error", (e) => {
    send("error", [e.message + (e.filename ? " (" + e.filename + ":" + e.lineno + ")" : "")]);
  });
  window.addEventListener("unhandledrejection", (e) => {
    send("error", ["Unhandled Promise Rejection:", e.reason]);
  });
})();
</script>`;

function normalizePath(p) {
  const parts = p.replace(/\\/g, "/").split("/");
  const stack = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") stack.pop();
    else stack.push(part);
  }
  return stack.join("/");
}

function resolveImportPath(importerPath, specifier, files) {
  const baseDir = importerPath.includes("/")
    ? importerPath.slice(0, importerPath.lastIndexOf("/"))
    : "";
  const rawTarget = specifier.startsWith("/")
    ? specifier.slice(1)
    : normalizePath((baseDir ? baseDir + "/" : "") + specifier);

  const candidates = [
    rawTarget,
    `${rawTarget}.jsx`,
    `${rawTarget}.js`,
    `${rawTarget}.tsx`,
    `${rawTarget}.ts`,
    `${rawTarget}.css`,
    `${rawTarget}/index.jsx`,
    `${rawTarget}/index.js`,
    `${rawTarget}/index.tsx`,
  ];

  return candidates.find((c) => Object.prototype.hasOwnProperty.call(files, c)) || null;
}

function rewriteImports(code, importerPath, files, cssContents) {
  // Strip side-effect CSS imports and collect their styles
  let out = code.replace(
    /import\s+["'](\.[^"']+\.css)["']\s*;?/g,
    (match, spec) => {
      const resolved = resolveImportPath(importerPath, spec, files);
      if (resolved && files[resolved] !== undefined) {
        cssContents.push({ path: resolved, css: files[resolved] });
      }
      return `/* css inlined: ${spec} */`;
    }
  );

  // Rewrite relative JS/JSX/TS imports to virtual importmap specifiers
  out = out.replace(
    /(from\s+|import\s*\(\s*|import\s+)(["'])(\.\.?\/[^"']+|\/src\/[^"']+)\2/g,
    (match, prefix, quote, spec) => {
      const resolved = resolveImportPath(importerPath, spec, files);
      if (resolved && !resolved.endsWith(".css")) {
        return `${prefix}${quote}/@vfs/${resolved}${quote}`;
      }
      return match;
    }
  );

  return out;
}

function buildErrorHtml(title, details) {
  const esc = (s) =>
    String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  return `<!doctype html>
<html>
  <head>
    <meta charset="UTF-8" />
    ${CONSOLE_BRIDGE_SCRIPT}
    <style>
      body { margin: 0; padding: 24px; background: #0f172a; color: #f8fafc; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
      .box { max-width: 720px; margin: 24px auto; background: #1e1b2e; border: 1px solid #ef4444; border-radius: 12px; padding: 20px; }
      .title { color: #f87171; font-weight: 700; font-size: 15px; margin-bottom: 10px; }
      pre { margin: 0; white-space: pre-wrap; word-break: break-word; font-size: 13px; line-height: 1.5; color: #fecaca; }
    </style>
  </head>
  <body>
    <div class="box">
      <div class="title">${esc(title)}</div>
      <pre>${esc(details)}</pre>
    </div>
  </body>
</html>`;
}

export function buildPreviewBundle(files) {
  const createdBlobUrls = [];
  const cleanup = () => {
    for (const url of createdBlobUrls) {
      URL.revokeObjectURL(url);
    }
  };

  if (!files || Object.keys(files).length === 0) {
    return {
      html: buildErrorHtml("Empty Project", "No files to preview."),
      errors: ["No files found in project."],
      cleanup,
    };
  }

  const indexHtml = files["index.html"] || `<!doctype html><html><body><div id="root"></div></body></html>`;
  const isReactProject = Boolean(
    files["src/main.jsx"] ||
      files["src/App.jsx"] ||
      files["src/main.tsx"] ||
      files["src/App.tsx"]
  );

  // Vanilla HTML / CSS / JS mode
  if (!isReactProject) {
    let html = indexHtml;
    html = html.replace(
      /<link\s+[^>]*href=["']([^"']+\.css)["'][^>]*>/gi,
      (full, href) => {
        const key = normalizePath(href.replace(/^\//, ""));
        if (files[key] !== undefined) {
          return `<style data-file="${key}">\n${files[key]}\n</style>`;
        }
        return full;
      }
    );
    html = html.replace(
      /<script\s+[^>]*src=["']([^"']+\.js)["'][^>]*><\/script>/gi,
      (full, src) => {
        const key = normalizePath(src.replace(/^\//, ""));
        if (files[key] !== undefined) {
          return `<script type="module" data-file="${key}">\n${files[key]}\n</script>`;
        }
        return full;
      }
    );

    if (html.includes("<head>")) {
      html = html.replace("<head>", `<head>\n${CONSOLE_BRIDGE_SCRIPT}`);
    } else {
      html = `${CONSOLE_BRIDGE_SCRIPT}\n${html}`;
    }
    return { html, errors: [], cleanup };
  }

  // React + JSX/TSX + Tailwind bundler mode
  const importMap = {
    imports: {
      react: "https://esm.sh/react@18.3.1",
      "react-dom": "https://esm.sh/react-dom@18.3.1",
      "react-dom/client": "https://esm.sh/react-dom@18.3.1/client",
      "react/jsx-runtime": "https://esm.sh/react@18.3.1/jsx-runtime",
      "lucide-react": "https://esm.sh/lucide-react@0.469.0?deps=react@18.3.1",
    },
  };

  const cssContents = [];
  const errors = [];

  for (const [filePath, content] of Object.entries(files)) {
    if (!/\.(jsx?|tsx?)$/i.test(filePath)) continue;

    try {
      const rewritten = rewriteImports(content, filePath, files, cssContents);
      const result = Babel.transform(rewritten, {
        filename: filePath,
        presets: [
          ["react", { runtime: "automatic" }],
          ["typescript", { allExtensions: true, isTSX: true }],
        ],
      });
      const dataUrl = `data:text/javascript;charset=utf-8,${encodeURIComponent(result.code)}`;
      importMap.imports[`/@vfs/${filePath}`] = dataUrl;
    } catch (err) {
      errors.push(`${filePath}: ${err.message}`);
      return {
        html: buildErrorHtml(`Compile Error in ${filePath}`, err.message),
        errors,
        cleanup,
      };
    }
  }

  // Also include any standalone src/index.css if present and not already imported
  if (files["src/index.css"] && !cssContents.some((c) => c.path === "src/index.css")) {
    cssContents.unshift({ path: "src/index.css", css: files["src/index.css"] });
  }

  const styleTags = cssContents
    .map((c) => `<style data-file="${c.path}">\n${c.css}\n</style>`)
    .join("\n");

  const entryPath = files["src/main.jsx"]
    ? "/@vfs/src/main.jsx"
    : files["src/main.tsx"]
    ? "/@vfs/src/main.tsx"
    : "/@vfs/src/App.jsx";

  let html = indexHtml;
  // Remove external /src/main.jsx script tags so we control module entry cleanly
  html = html.replace(/<script\s+type=["']module["']\s+src=["'][^"']+["']\s*><\/script>/gi, "");

  // Ensure Tailwind CDN is present
  const tailwindTag = html.includes("cdn.tailwindcss.com")
    ? ""
    : `<script src="https://cdn.tailwindcss.com"></script>`;

  const headInject = [
    CONSOLE_BRIDGE_SCRIPT,
    `<script type="importmap">${JSON.stringify(importMap)}</script>`,
    tailwindTag,
    styleTags,
  ]
    .filter(Boolean)
    .join("\n");

  if (html.includes("</head>")) {
    html = html.replace("</head>", `${headInject}\n</head>`);
  } else {
    html = `<head>${headInject}</head>\n${html}`;
  }

  const entryScript = `<script type="module" src="${entryPath}"></script>`;
  if (html.includes("</body>")) {
    html = html.replace("</body>", `${entryScript}\n</body>`);
  } else {
    html += `\n${entryScript}`;
  }

  return { html, errors, cleanup };
}
