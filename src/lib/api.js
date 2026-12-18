export async function fetchHealth() {
  const res = await fetch("/api/health");
  return res.json();
}

export async function fetchNetworkInfo() {
  const port = window.location.port || "5173";
  const res = await fetch(`/api/network-info?webPort=${encodeURIComponent(port)}`);
  if (!res.ok) return { urls: [] };
  return res.json();
}

export async function fetchServerSettings() {
  const res = await fetch("/api/settings");
  if (!res.ok) throw new Error("Failed to load settings");
  return res.json();
}

export async function saveServerSettings(patch) {
  const res = await fetch("/api/settings", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error("Failed to save settings");
  return res.json();
}

export async function fetchOllamaModels(baseUrl) {
  const url = baseUrl
    ? `/api/ollama/models?baseUrl=${encodeURIComponent(baseUrl)}`
    : "/api/ollama/models";
  const res = await fetch(url);
  if (!res.ok) return { running: false, models: [] };
  return res.json();
}

export async function fetchTemplates() {
  const res = await fetch("/api/templates");
  if (!res.ok) throw new Error("Failed to load templates");
  return res.json();
}

export async function fetchProjects() {
  const res = await fetch("/api/projects");
  if (!res.ok) throw new Error("Failed to load projects");
  return res.json();
}

export async function fetchProject(id) {
  const res = await fetch(`/api/projects/${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error("Failed to load project");
  return res.json();
}

export async function createProject({ name, template }) {
  const res = await fetch("/api/projects", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, template }),
  });
  if (!res.ok) throw new Error("Failed to create project");
  return res.json();
}

export async function saveProject(id, patch) {
  const res = await fetch(`/api/projects/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error("Failed to save project");
  return res.json();
}

export async function removeProject(id) {
  const res = await fetch(`/api/projects/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!res.ok) throw new Error("Failed to delete project");
  return res.json();
}

export async function streamGenerate({
  projectId,
  prompt,
  errorContext,
  files,
  template,
  providerConfig,
  signal,
  onEvent,
}) {
  const res = await fetch("/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({
      projectId,
      prompt,
      errorContext,
      files,
      template,
      providerConfig,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `Request failed (${res.status})`);
  }

  if (!res.body) {
    throw new Error("Streaming response body is unavailable.");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const processFrame = (frame) => {
    const trimmed = frame.trim();
    if (!trimmed) return;
    const lines = trimmed.split(/\r?\n/);
    let eventType = "message";
    const dataLines = [];
    for (const line of lines) {
      if (line.startsWith("event:")) {
        eventType = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trim());
      }
    }
    if (dataLines.length > 0) {
      try {
        const payload = JSON.parse(dataLines.join("\n"));
        onEvent(eventType, payload);
      } catch {
        // Ignore malformed event
      }
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      buffer += decoder.decode();
      if (buffer.trim()) {
        for (const frame of buffer.split(/\r?\n\r?\n/)) {
          processFrame(frame);
        }
      }
      break;
    }
    buffer += decoder.decode(value, { stream: true });

    const frames = buffer.split(/\r?\n\r?\n/);
    buffer = frames.pop() ?? "";

    for (const frame of frames) {
      processFrame(frame);
    }
  }
}
