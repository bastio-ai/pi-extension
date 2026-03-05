// Bastio AI Security Gateway extension for pi
// Docs: https://www.bastio.com/docs/providers/anthropic
//
// Required env vars (set in .env file next to this file, or in the shell):
//   BASTIO_API_KEY  - your Bastio API key (format: bastio_sk_...)
//   BASTIO_PROXY_ID - your Proxy ID from Dashboard > Proxies

import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";

// Bulletproof directory resolution for all Node.js LTS versions
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load .env from the extension's own directory before reading process.env
const envFile = path.join(__dirname, ".env");
if (fs.existsSync(envFile)) {
  try {
    const vars = parseEnv(fs.readFileSync(envFile, "utf-8"));
    for (const [key, value] of Object.entries(vars)) {
      if (process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
  } catch (e) {
    console.warn("[bastio] Warning: Failed to parse .env file", e instanceof Error ? e.message : e);
  }
}

export default function bastioProxyExtension(pi: ExtensionAPI) {
  const proxyId = process.env.BASTIO_PROXY_ID;

  if (!proxyId) {
    console.error("[bastio] BASTIO_PROXY_ID is not set - extension will not load");
    return;
  }

  // Bastio supports native Anthropic API routing via the guard endpoint.
  // The proxy ID selects the upstream provider/configuration.
  // URL pattern: https://api.bastio.com/v1/guard/{PROXY_ID}
  // The anthropic-messages API in pi will automatically append /v1/messages
  const baseUrl = `https://api.bastio.com/v1/guard/${proxyId}`;

  pi.registerProvider("bastio", {
    baseUrl,
    apiKey: "BASTIO_API_KEY",      // pi resolves this from process.env automatically
    api: "anthropic-messages",     // Using native Anthropic format
    headers: {
      "User-Agent": "bastio-cli/1.0.0 pi-mono"
    },
    models: [
      {
        id: "claude-opus-4-6",
        name: "Claude Opus 4.6 (Bastio)",
        reasoning: false,
        input: ["text", "image"],
        cost: { input: 15.0, output: 75.0, cacheRead: 1.5, cacheWrite: 18.75 },
        contextWindow: 200000,
        maxTokens: 32768,
      },
      {
        id: "claude-sonnet-4-6",
        name: "Claude Sonnet 4.6 (Bastio)",
        reasoning: false,
        input: ["text", "image"],
        cost: { input: 3.0, output: 15.0, cacheRead: 0.3, cacheWrite: 3.75 },
        contextWindow: 200000,
        maxTokens: 16384,
      },
    ],
  });

  pi.on("session_start", async (_event, ctx) => {
    ctx.ui.setStatus("bastio", "Bastio gateway active");
    ctx.ui.notify("Bastio AI Security Gateway connected", "info");
  });
}
