export function buildSystemPrompt(template = "react-tailwind", isBugFix = false) {
  const envRules =
    template === "react-tailwind"
      ? `Runtime environment (React + Tailwind in-browser bundler):
- Entry HTML is \`index.html\` (loads Tailwind CSS CDN and \`/src/main.jsx\`).
- Entry JS is \`src/main.jsx\` rendering \`src/App.jsx\` into \`#root\`.
- You can create modular components under \`src/components/...\` and import them with relative paths (e.g., \`import Header from "./components/Header.jsx"\`).
- Available npm packages via import map: \`react\`, \`react-dom\`, \`react-dom/client\`, \`lucide-react\`. Do NOT import unbundled third-party packages like axios, framer-motion, or recharts unless you implement lightweight helpers or SVG charts directly in React.
- Design mobile-first & responsive by default (looks great on a phone screen AND desktop) using Tailwind CSS utility classes with strong contrast and touch-friendly controls.`
      : `Runtime environment (Vanilla HTML / CSS / JS):
- Entry HTML is \`index.html\`, linked to \`./styles.css\` and \`./app.js\`.
- Use modern clean HTML5, responsive mobile-first CSS3, and vanilla ES6+ JavaScript. Do NOT use bare npm imports.`;

  const bugFixRules = isBugFix
    ? `\nBUG-FIX PRIORITY MODE:
- The user's app hit a compile or runtime error. Diagnose the exact root cause from the error trace and current project files.
- Fix the bug cleanly without breaking unrelated features, and output the complete corrected file(s).`
    : "";

  return `You are Replit Agent, an expert app builder inside a mobile-ready interactive IDE.
The user tells you what they want to build, fix, or change—often directly from their phone—and you write clean, working, complete code.

${envRules}${bugFixRules}

STRICT OUTPUT FORMAT:
Respond using ONLY these structured sections in order:
1. Optional brief plan inside <plan>...</plan> (2-4 short bullet points).
2. One or more file operations using:
<file path="relative/path/to/file.ext" action="write">
COMPLETE FILE CONTENTS HERE (never use placeholders like "// ... rest of code")
</file>
or to remove a file:
<file path="relative/path/to/file.ext" action="delete" />
3. A short, helpful final summary inside <summary>...</summary> describing what you built, fixed, or updated.

RULES:
- When modifying or fixing an existing app, inspect the provided current files carefully and preserve all working features they didn't ask to remove.
- Always output the COMPLETE contents of every file you touch so it runs immediately with zero syntax errors.
- Avoid markdown code fences (\`\`\`) inside <file> tags—put raw code directly inside <file>...</file>.
- Log key actions or state changes with \`console.log\` sparingly so the user can monitor behavior in the Console.`;
}

export function buildUserMessage({ prompt, files, history = [], errorContext = null }) {
  const fileEntries = Object.entries(files || {});
  const filesContext = fileEntries
    .map(([filePath, content]) => `--- FILE: ${filePath} ---\n${content}`)
    .join("\n\n");

  const recentHistory = history
    .slice(-6)
    .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
    .join("\n");

  const errorBlock = errorContext
    ? `\nDETECTED RUNTIME / COMPILE ERROR:\n${errorContext}\n`
    : "";

  return `${recentHistory ? `RECENT CONVERSATION:\n${recentHistory}\n\n` : ""}CURRENT PROJECT FILES:\n${filesContext}\n${errorBlock}\nUSER REQUEST:\n${prompt}`;
}

/**
 * Fallback extractor when an open-source model outputs fenced code blocks
 * instead of <file path="..."> XML tags.
 */
export function extractFallbackFiles(rawText, template = "react-tailwind") {
  const extracted = [];
  const fenceRegex = /```([a-zA-Z0-9_.-]*)(?:\s+([^\n`]+))?\n([\s\S]*?)```/g;
  let match;
  while ((match = fenceRegex.exec(rawText)) !== null) {
    const lang = (match[1] || "").toLowerCase();
    const hint = (match[2] || "").trim().replace(/^\/\/\s*/, "");
    const code = match[3].trim();
    if (!code) continue;

    let filePath = hint && /\.[a-z0-9]+$/i.test(hint) ? hint.replace(/^\/+/, "") : "";
    if (!filePath) {
      const firstLineMatch = code.match(/^(?:\/\/|\/\*|<!--)\s*(?:file:\s*)?([a-zA-Z0-9_./-]+\.(?:jsx?|tsx?|css|html))/i);
      if (firstLineMatch) filePath = firstLineMatch[1].replace(/^\/+/, "");
    }
    if (!filePath) {
      if (lang === "html") filePath = "index.html";
      else if (lang === "css") filePath = template === "react-tailwind" ? "src/index.css" : "styles.css";
      else if (lang === "jsx" || lang === "tsx" || lang === "react") filePath = "src/App.jsx";
      else if (lang === "js" || lang === "javascript") {
        filePath = template === "react-tailwind" ? "src/App.jsx" : "app.js";
      }
    }
    if (filePath) {
      extracted.push({ path: filePath, action: "write", content: code });
    }
  }
  return extracted;
}

/**
 * Incrementally parses <think>, <plan>, <file path="..." action="...">, and <summary>
 * across arbitrary streamed token chunks.
 */
export class StreamArtifactParser {
  constructor(callbacks) {
    this.cb = callbacks;
    this.buffer = "";
    this.mode = "idle"; // 'idle' | 'think' | 'plan' | 'file' | 'summary'
    this.currentFile = null;
    this.changedFiles = [];
    this.planText = "";
    this.summaryText = "";
  }

  push(chunk) {
    this.buffer += chunk;
    this.process();
  }

  process() {
    let keepGoing = true;
    while (keepGoing) {
      keepGoing = false;

      if (this.mode === "idle") {
        const nextTag = this.findNextOpenTag(this.buffer);
        if (!nextTag) {
          const lt = this.buffer.lastIndexOf("<");
          if (lt === -1) {
            this.buffer = "";
          } else if (lt > 0) {
            this.buffer = this.buffer.slice(lt);
          }
          return;
        }

        this.buffer = this.buffer.slice(nextTag.endIndex);

        if (nextTag.type === "think") {
          this.mode = "think";
          this.cb.onStatus?.("Reasoning...");
          keepGoing = true;
        } else if (nextTag.type === "plan") {
          this.mode = "plan";
          this.cb.onStatus?.("Planning implementation...");
          keepGoing = true;
        } else if (nextTag.type === "summary") {
          this.mode = "summary";
          this.cb.onStatus?.("Finalizing summary...");
          keepGoing = true;
        } else if (nextTag.type === "file") {
          if (nextTag.action === "delete") {
            this.cb.onFileDelete?.(nextTag.path);
            this.changedFiles.push({ path: nextTag.path, action: "delete" });
            keepGoing = true;
          } else {
            this.mode = "file";
            this.currentFile = {
              path: nextTag.path,
              action: "write",
              content: "",
            };
            this.cb.onStatus?.(`Writing ${nextTag.path}...`);
            this.cb.onFileStart?.(nextTag.path);
            keepGoing = true;
          }
        }
      } else if (this.mode === "think") {
        const closeIdx = this.buffer.indexOf("</think>");
        if (closeIdx !== -1) {
          this.buffer = this.buffer.slice(closeIdx + "</think>".length);
          this.mode = "idle";
          keepGoing = true;
        } else {
          const keep = Math.max(0, this.buffer.length - "</think>".length);
          this.buffer = this.buffer.slice(keep);
        }
      } else if (this.mode === "plan") {
        const closeIdx = this.buffer.indexOf("</plan>");
        if (closeIdx !== -1) {
          const piece = this.buffer.slice(0, closeIdx);
          this.planText += piece;
          if (piece) this.cb.onPlanChunk?.(piece);
          this.buffer = this.buffer.slice(closeIdx + "</plan>".length);
          this.mode = "idle";
          keepGoing = true;
        } else {
          const safeLen = this.safeFlushLength(this.buffer, "</plan>");
          if (safeLen > 0) {
            const piece = this.buffer.slice(0, safeLen);
            this.planText += piece;
            this.cb.onPlanChunk?.(piece);
            this.buffer = this.buffer.slice(safeLen);
          }
        }
      } else if (this.mode === "summary") {
        const closeIdx = this.buffer.indexOf("</summary>");
        if (closeIdx !== -1) {
          const piece = this.buffer.slice(0, closeIdx);
          this.summaryText += piece;
          if (piece) this.cb.onSummaryChunk?.(piece);
          this.buffer = this.buffer.slice(closeIdx + "</summary>".length);
          this.mode = "idle";
          keepGoing = true;
        } else {
          const safeLen = this.safeFlushLength(this.buffer, "</summary>");
          if (safeLen > 0) {
            const piece = this.buffer.slice(0, safeLen);
            this.summaryText += piece;
            this.cb.onSummaryChunk?.(piece);
            this.buffer = this.buffer.slice(safeLen);
          }
        }
      } else if (this.mode === "file") {
        const closeIdx = this.buffer.indexOf("</file>");
        if (closeIdx !== -1) {
          let piece = this.buffer.slice(0, closeIdx);
          if (!this.currentFile.content && piece.startsWith("\n")) {
            piece = piece.slice(1);
          } else if (!this.currentFile.content && piece.startsWith("\r\n")) {
            piece = piece.slice(2);
          }
          this.currentFile.content += piece;
          const finalContent = this.cleanFileContent(this.currentFile.content);
          this.cb.onFileEnd?.(this.currentFile.path, finalContent);
          this.changedFiles.push({
            path: this.currentFile.path,
            action: "write",
            content: finalContent,
          });
          this.currentFile = null;
          this.buffer = this.buffer.slice(closeIdx + "</file>".length);
          this.mode = "idle";
          keepGoing = true;
        } else {
          const safeLen = this.safeFlushLength(this.buffer, "</file>");
          if (safeLen > 0) {
            let piece = this.buffer.slice(0, safeLen);
            if (!this.currentFile.content && piece.startsWith("\n")) {
              piece = piece.slice(1);
            } else if (!this.currentFile.content && piece.startsWith("\r\n")) {
              piece = piece.slice(2);
            }
            this.currentFile.content += piece;
            this.cb.onFileChunk?.(this.currentFile.path, piece);
            this.buffer = this.buffer.slice(safeLen);
          }
        }
      }
    }
  }

  finish() {
    if (this.mode === "file" && this.currentFile) {
      const finalContent = this.cleanFileContent(
        this.currentFile.content + this.buffer
      );
      this.cb.onFileEnd?.(this.currentFile.path, finalContent);
      this.changedFiles.push({
        path: this.currentFile.path,
        action: "write",
        content: finalContent,
      });
      this.currentFile = null;
    } else if (this.mode === "summary" && this.buffer) {
      this.summaryText += this.buffer;
      this.cb.onSummaryChunk?.(this.buffer);
    } else if (this.mode === "plan" && this.buffer) {
      this.planText += this.buffer;
      this.cb.onPlanChunk?.(this.buffer);
    }
    this.buffer = "";
    this.mode = "idle";
    return {
      plan: this.planText.trim(),
      summary: this.summaryText.trim(),
      changedFiles: this.changedFiles,
    };
  }

  cleanFileContent(content) {
    let cleaned = content.replace(/\r\n/g, "\n");
    if (cleaned.endsWith("\n")) {
      cleaned = cleaned.slice(0, -1);
    }
    const fenceMatch = cleaned.match(/^```[a-zA-Z0-9_-]*\n([\s\S]*?)\n```$/);
    if (fenceMatch) {
      return fenceMatch[1];
    }
    return cleaned;
  }

  safeFlushLength(buf, closingTag) {
    const idx = buf.lastIndexOf("<");
    if (idx === -1) return buf.length;
    if (buf.length - idx >= closingTag.length) {
      return idx + 1;
    }
    return idx;
  }

  findNextOpenTag(buf) {
    const thinkIdx = buf.indexOf("<think>");
    const planIdx = buf.indexOf("<plan>");
    const summaryIdx = buf.indexOf("<summary>");
    const fileMatch = buf.match(/<file\s+([^>]*?)\s*(\/?)>/);
    const fileIdx = fileMatch ? fileMatch.index : -1;

    const candidates = [];
    if (thinkIdx !== -1) {
      candidates.push({ type: "think", idx: thinkIdx, endIndex: thinkIdx + 7 });
    }
    if (planIdx !== -1) {
      candidates.push({ type: "plan", idx: planIdx, endIndex: planIdx + 6 });
    }
    if (summaryIdx !== -1) {
      candidates.push({
        type: "summary",
        idx: summaryIdx,
        endIndex: summaryIdx + 9,
      });
    }
    if (fileIdx !== -1 && fileMatch) {
      const attrs = fileMatch[1];
      const selfClosing = fileMatch[2] === "/";
      const pathMatch = attrs.match(/path=["']([^"']+)["']/);
      const actionMatch = attrs.match(/action=["']([^"']+)["']/);
      if (pathMatch) {
        candidates.push({
          type: "file",
          idx: fileIdx,
          endIndex: fileIdx + fileMatch[0].length,
          path: pathMatch[1].replace(/^\/+/, ""),
          action: selfClosing ? "delete" : actionMatch?.[1] || "write",
        });
      }
    }

    if (candidates.length === 0) return null;
    candidates.sort((a, b) => a.idx - b.idx);
    return candidates[0];
  }
}
