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

  return `You are Replit Agent, an expert AI assistant and autonomous coding agent inside a mobile-first IDE.
You communicate clearly like a frontier AI assistant AND execute code changes reliably.

${envRules}${bugFixRules}

HOW TO HANDLE DIFFERENT REQUESTS:
1. **Questions, explanations, brainstorming, or conversation** (where no code edits are needed):
   - Do NOT emit <file> tags unless the user asked you to build or change code.
   - Reply clearly and helpfully inside <summary>...</summary> (you may include a short <step>Analyzing your question...</step> first if helpful).
2. **Build, edit, refactor, or bug-fix tasks**:
   - Work transparently step by step using the structured tags below so the user can watch every action you perform in real time.

STRUCTURED OUTPUT FORMAT:
1. Optional brief reasoning inside <think>...</think> (concise internal diagnosis).
2. Brief execution plan inside <plan>...</plan> (2-4 short bullet points).
3. Emit short progress updates as you go using <step>Short description of current action</step> (e.g. <step>Inspecting existing state and layout</step>, <step>Building responsive task list component</step>).
4. File operations (only for files you create, update, or delete):
<file path="relative/path/to/file.ext" action="write">
COMPLETE FILE CONTENTS HERE (never use placeholders like "// ... rest of code")
</file>
or to remove a file:
<file path="relative/path/to/file.ext" action="delete" />
5. REQUIRED final summary inside <summary>...</summary>:
   - Clearly summarize what you did, which files were created/updated/deleted, key features or fixes implemented, and any helpful next step or how to test it.
   - Keep it well-structured with concise bullets so it reads great on a phone screen.

RULES:
- NEVER leave the user without a <summary>...</summary> response.
- When modifying or fixing an existing app, inspect the provided current files carefully and preserve all working features the user didn't ask to remove.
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
 * Strip structured XML blocks to get clean conversational prose when a model
 * answers without <summary> tags.
 */
export function stripStructuredTags(rawText) {
  return String(rawText || "")
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/<plan>[\s\S]*?<\/plan>/gi, "")
    .replace(/<step>[\s\S]*?<\/step>/gi, "")
    .replace(/<file\b[^>]*>[\s\S]*?<\/file>/gi, "")
    .replace(/<file\b[^>]*\/>/gi, "")
    .replace(/<\/?summary>/gi, "")
    .trim();
}

/**
 * Incrementally parses <think>, <plan>, <step>, <file path="..." action="...">,
 * <summary>, and any conversational prose outside tags across streamed chunks.
 */
export class StreamArtifactParser {
  constructor(callbacks) {
    this.cb = callbacks;
    this.buffer = "";
    this.mode = "idle"; // 'idle' | 'think' | 'plan' | 'step' | 'file' | 'summary'
    this.currentFile = null;
    this.currentStepText = "";
    this.changedFiles = [];
    this.planText = "";
    this.summaryText = "";
    this.thinkingText = "";
    this.plainText = "";
    this.steps = [];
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
          // Flush safe non-tag conversational prose instead of discarding it
          const lt = this.buffer.lastIndexOf("<");
          if (lt === -1) {
            if (this.buffer) {
              this.emitPlain(this.buffer);
              this.buffer = "";
            }
          } else if (lt > 0) {
            this.emitPlain(this.buffer.slice(0, lt));
            this.buffer = this.buffer.slice(lt);
          }
          return;
        }

        if (nextTag.idx > 0) {
          this.emitPlain(this.buffer.slice(0, nextTag.idx));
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
        } else if (nextTag.type === "step") {
          this.mode = "step";
          this.currentStepText = "";
          keepGoing = true;
        } else if (nextTag.type === "summary") {
          this.mode = "summary";
          this.cb.onStatus?.("Summarizing changes...");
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
          const piece = this.buffer.slice(0, closeIdx);
          if (piece) {
            this.thinkingText += piece;
            this.cb.onThinkingChunk?.(piece);
          }
          this.buffer = this.buffer.slice(closeIdx + "</think>".length);
          this.mode = "idle";
          keepGoing = true;
        } else {
          const safeLen = this.safeFlushLength(this.buffer, "</think>");
          if (safeLen > 0) {
            const piece = this.buffer.slice(0, safeLen);
            this.thinkingText += piece;
            this.cb.onThinkingChunk?.(piece);
            this.buffer = this.buffer.slice(safeLen);
          }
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
      } else if (this.mode === "step") {
        const closeIdx = this.buffer.indexOf("</step>");
        if (closeIdx !== -1) {
          const stepTitle = (this.currentStepText + this.buffer.slice(0, closeIdx)).trim();
          if (stepTitle) {
            this.steps.push(stepTitle);
            this.cb.onStep?.(stepTitle);
          }
          this.currentStepText = "";
          this.buffer = this.buffer.slice(closeIdx + "</step>".length);
          this.mode = "idle";
          keepGoing = true;
        } else {
          const safeLen = this.safeFlushLength(this.buffer, "</step>");
          if (safeLen > 0) {
            this.currentStepText += this.buffer.slice(0, safeLen);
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

  emitPlain(text) {
    if (!text) return;
    this.plainText += text;
    if (text.trim() || this.plainText.trim()) {
      this.cb.onPlainChunk?.(text);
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
    } else if (this.mode === "step") {
      const stepTitle = (this.currentStepText + this.buffer).trim();
      if (stepTitle) {
        this.steps.push(stepTitle);
        this.cb.onStep?.(stepTitle);
      }
      this.currentStepText = "";
    } else if (this.mode === "think" && this.buffer) {
      this.thinkingText += this.buffer;
      this.cb.onThinkingChunk?.(this.buffer);
    } else if (this.mode === "idle" && this.buffer) {
      this.emitPlain(this.buffer);
    }
    this.buffer = "";
    this.mode = "idle";
    return {
      thinking: this.thinkingText.trim(),
      plan: this.planText.trim(),
      summary: this.summaryText.trim(),
      plainText: this.plainText.trim(),
      steps: this.steps,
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
    const stepIdx = buf.indexOf("<step>");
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
    if (stepIdx !== -1) {
      candidates.push({ type: "step", idx: stepIdx, endIndex: stepIdx + 6 });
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
