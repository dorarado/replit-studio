import { buildSystemPrompt, buildUserMessage } from "./prompts.js";

const OPENAI_COMPAT_URLS = {
  openai: "https://api.openai.com/v1",
  ollama: "http://localhost:11434/v1",
  openrouter: "https://openrouter.ai/api/v1",
  groq: "https://api.groq.com/openai/v1",
  together: "https://api.together.xyz/v1",
};

const OPENAI_COMPAT_DEFAULT_MODELS = {
  openai: "gpt-4o",
  ollama: "qwen2.5-coder:7b",
  openrouter: "qwen/qwen-2.5-coder-32b-instruct",
  groq: "llama-3.3-70b-versatile",
  together: "Qwen/Qwen2.5-Coder-32B-Instruct",
};

async function* iterateSseLines(readableStream) {
  const reader = readableStream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      yield line;
    }
  }
  if (buffer.trim()) {
    yield buffer;
  }
}

export async function streamFromProvider({
  providerConfig,
  template,
  prompt,
  files,
  history,
  errorContext,
  onTextChunk,
  signal,
}) {
  const provider = providerConfig?.provider || "demo";
  const systemPrompt = buildSystemPrompt(template, Boolean(errorContext));
  const userMessage = buildUserMessage({
    prompt,
    files,
    history,
    errorContext,
  });

  if (provider === "gemini") {
    const apiKey = providerConfig.apiKey || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("Missing Gemini API key. Add it in Settings or switch to an open-source provider.");
    }
    const model = providerConfig.model || "gemini-2.5-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: userMessage }] }],
        generationConfig: {
          temperature: 0.25,
          maxOutputTokens: 16384,
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 300)}`);
    }

    let emittedChars = 0;
    let inThought = false;
    for await (const line of iterateSseLines(res.body)) {
      if (!line.startsWith("data:")) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr || jsonStr === "[DONE]") continue;
      try {
        const parsed = JSON.parse(jsonStr);
        const parts = parsed.candidates?.[0]?.content?.parts || [];
        for (const p of parts) {
          if (!p.text) continue;
          if (p.thought) {
            if (!inThought) {
              inThought = true;
              onTextChunk("<think>");
            }
            onTextChunk(p.text);
          } else {
            if (inThought) {
              inThought = false;
              onTextChunk("</think>");
            }
            onTextChunk(p.text);
          }
          emittedChars += p.text.length;
        }
      } catch {
        // Ignore partial chunk
      }
    }
    if (inThought) onTextChunk("</think>");
    if (emittedChars === 0) {
      throw new Error("Gemini returned an empty response. Check your model name or API quota.");
    }
    return;
  }

  if (
    provider === "openai" ||
    provider === "ollama" ||
    provider === "openrouter" ||
    provider === "groq" ||
    provider === "together" ||
    provider === "custom"
  ) {
    const isOllama = provider === "ollama";
    const baseUrl = (
      providerConfig.baseUrl ||
      OPENAI_COMPAT_URLS[provider] ||
      "https://api.openai.com/v1"
    ).replace(/\/+$/, "");

    const envKey =
      provider === "openrouter"
        ? process.env.OPENROUTER_API_KEY
        : provider === "groq"
        ? process.env.GROQ_API_KEY
        : provider === "together"
        ? process.env.TOGETHER_API_KEY
        : process.env.OPENAI_API_KEY;

    const apiKey =
      providerConfig.apiKey || envKey || (isOllama ? "ollama" : "");

    if (!apiKey && !isOllama) {
      throw new Error(
        `Missing API key for ${provider}. Add your key in Settings (or use Local Ollama with zero API key).`
      );
    }

    const model =
      providerConfig.model ||
      OPENAI_COMPAT_DEFAULT_MODELS[provider] ||
      "qwen2.5-coder:7b";

    const headers = {
      "Content-Type": "application/json",
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      ...(provider === "openrouter"
        ? { "X-Title": "Replit Studio Mobile Builder" }
        : {}),
    };

    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      signal,
      body: JSON.stringify({
        model,
        stream: true,
        temperature: 0.2,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`${provider} API error (${res.status}): ${errText.slice(0, 300)}`);
    }

    let emittedChars = 0;
    let inReasoning = false;
    for await (const line of iterateSseLines(res.body)) {
      if (!line.startsWith("data:")) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr || jsonStr === "[DONE]") continue;
      try {
        const parsed = JSON.parse(jsonStr);
        if (parsed.error?.message) {
          throw new Error(`${provider} error: ${parsed.error.message}`);
        }
        const delta = parsed.choices?.[0]?.delta;
        const reasoning = delta?.reasoning_content || delta?.reasoning;
        if (reasoning) {
          if (!inReasoning) {
            inReasoning = true;
            onTextChunk("<think>");
          }
          onTextChunk(reasoning);
          emittedChars += reasoning.length;
        }
        if (delta?.content) {
          if (inReasoning) {
            inReasoning = false;
            onTextChunk("</think>");
          }
          onTextChunk(delta.content);
          emittedChars += delta.content.length;
        }
      } catch (e) {
        if (e.message?.startsWith(`${provider} error:`)) throw e;
      }
    }
    if (inReasoning) onTextChunk("</think>");
    if (emittedChars === 0) {
      throw new Error(`${provider} returned an empty response. Verify the model "${model}" and API key.`);
    }
    return;
  }

  if (provider === "anthropic") {
    const apiKey = providerConfig.apiKey || process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new Error("Missing Anthropic API key. Add it in Settings or switch to an open-source provider.");
    }
    const model = providerConfig.model || "claude-sonnet-4-20250514";

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      signal,
      body: JSON.stringify({
        model,
        max_tokens: 16384,
        stream: true,
        system: systemPrompt,
        messages: [{ role: "user", content: userMessage }],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Anthropic API error (${res.status}): ${errText.slice(0, 300)}`);
    }

    let emittedChars = 0;
    for await (const line of iterateSseLines(res.body)) {
      if (!line.startsWith("data:")) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr) continue;
      try {
        const parsed = JSON.parse(jsonStr);
        if (parsed.type === "error" && parsed.error?.message) {
          throw new Error(`Anthropic error: ${parsed.error.message}`);
        }
        if (parsed.type === "content_block_delta" && parsed.delta?.text) {
          onTextChunk(parsed.delta.text);
          emittedChars += parsed.delta.text.length;
        }
      } catch (e) {
        if (e.message?.startsWith("Anthropic error:")) throw e;
      }
    }
    if (emittedChars === 0) {
      throw new Error("Anthropic returned an empty response. Check your model name and API key.");
    }
    return;
  }

  throw new Error(`Unsupported provider: ${provider}`);
}
