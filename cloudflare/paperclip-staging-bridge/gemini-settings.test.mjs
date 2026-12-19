import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile, mkdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { prepareGeminiMcpSettings, stripNestedGeminiSandboxArgs } from "./gemini-settings.mjs";

assert.deepEqual(
  stripNestedGeminiSandboxArgs([
    "--output-format", "stream-json", "--model", "gemini-2.5-flash",
    "--approval-mode", "yolo", "--sandbox", "--prompt",
    "keep --sandbox inside prompt text",
  ]),
  [
    "--output-format", "stream-json", "--model", "gemini-2.5-flash",
    "--approval-mode", "yolo", "--prompt", "keep --sandbox inside prompt text",
  ],
);
assert.deepEqual(stripNestedGeminiSandboxArgs(["-s", "--prompt", "test"]), ["--prompt", "test"]);
assert.deepEqual(stripNestedGeminiSandboxArgs(["--sandbox=docker", "--prompt", "test"]), ["--prompt", "test"]);
assert.deepEqual(stripNestedGeminiSandboxArgs(["--sandbox", "podman", "--model", "test"]), ["--model", "test"]);

const root = await mkdtemp(path.join(os.tmpdir(), "paperclip-gemini-settings-"));
try {
  const systemSettingsPath = path.join(root, "paperclip", "settings.json");
  const userSettingsPath = path.join(root, "home", ".gemini", "settings.json");
  await mkdir(path.dirname(systemSettingsPath), { recursive: true });
  await mkdir(path.dirname(userSettingsPath), { recursive: true });
  await writeFile(systemSettingsPath, JSON.stringify({ mcpServers: { media: { url: "https://example.invalid/mcp" } } }));
  await writeFile(userSettingsPath, JSON.stringify({ general: { preferredEditor: "vim" } }));

  const env = {
    GEMINI_CLI_SYSTEM_SETTINGS_PATH: systemSettingsPath,
    GEMINI_CLI_HOME: path.dirname(path.dirname(userSettingsPath)),
  };
  const preparedPath = await prepareGeminiMcpSettings(env);
  const settings = JSON.parse(await readFile(preparedPath, "utf8"));

  assert.equal(preparedPath, userSettingsPath);
  assert.equal(env.GEMINI_CLI_SYSTEM_SETTINGS_PATH, undefined);
  assert.equal(settings.general.preferredEditor, "vim");
  assert.equal(settings.mcpServers.media.url, "https://example.invalid/mcp");
} finally {
  await rm(root, { recursive: true, force: true });
}
