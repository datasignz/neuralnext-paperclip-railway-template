#!/usr/bin/env node
import { spawn } from "node:child_process";
import { prepareGeminiMcpSettings, stripNestedGeminiSandboxArgs } from "../lib/gemini-settings.mjs";

try {
  await prepareGeminiMcpSettings(process.env);
} catch (error) {
  const message = error instanceof Error ? error.message : "unknown settings error";
  console.error(\`[paperclip-gemini-wrapper] \${message}; refusing to start without Paperclip MCP settings.\`);
  process.exit(78);
}

// The Cloudflare Sandbox is the outer, per-run isolation boundary. Gemini CLI's
// own Docker/Podman sandbox cannot run inside this container and is disabled.
process.env.GEMINI_SANDBOX = "false";

const child = spawn("/opt/paperclip/gemini-real", stripNestedGeminiSandboxArgs(process.argv.slice(2)), {
  env: process.env,
  stdio: "inherit",
});

child.once("error", (error) => {
  console.error(\`[paperclip-gemini-wrapper] Could not start Gemini CLI: \${error.message}\`);
  process.exitCode = 127;
});

child.once("exit", (code, signal) => {
  if (signal) {
    console.error(\`[paperclip-gemini-wrapper] Gemini CLI exited on signal \${signal}\`);
    process.exitCode = 1;
  } else {
    process.exitCode = code ?? 1;
  }
});
