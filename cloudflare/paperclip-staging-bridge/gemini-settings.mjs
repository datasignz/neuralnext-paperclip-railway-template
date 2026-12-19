import { promises as fs } from "node:fs";
import path from "node:path";

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function mergeSettings(base, overlay) {
  if (!isRecord(base) || !isRecord(overlay)) return overlay;

  const merged = { ...base };
  for (const [key, value] of Object.entries(overlay)) {
    merged[key] = key in base ? mergeSettings(base[key], value) : value;
  }
  return merged;
}

export function stripNestedGeminiSandboxArgs(args) {
  const stripped = [];
  const valueOptions = new Set(["--prompt", "-p", "--model", "--approval-mode"]);
  const sandboxValues = new Set(["none", "false", "true", "docker", "podman", "seatbelt", "lxc", "runsc"]);

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (valueOptions.has(arg)) {
      stripped.push(arg);
      if (index + 1 < args.length) stripped.push(args[++index]);
      continue;
    }
    if (arg === "--sandbox" || arg === "-s") {
      if (sandboxValues.has(args[index + 1])) index += 1;
      continue;
    }
    if (arg.startsWith("--sandbox=")) continue;
    stripped.push(arg);
  }

  return stripped;
}

export async function prepareGeminiMcpSettings(env, fileSystem = fs) {
  const systemSettingsPath = env.GEMINI_CLI_SYSTEM_SETTINGS_PATH;
  if (!systemSettingsPath) return null;

  const configRoot = env.GEMINI_CLI_HOME || env.HOME;
  if (!configRoot) {
    throw new Error("Gemini CLI has no isolated home directory");
  }

  let paperclipSettings;
  try {
    paperclipSettings = JSON.parse(await fileSystem.readFile(systemSettingsPath, "utf8"));
  } catch {
    throw new Error("Paperclip Gemini MCP settings could not be read as JSON");
  }
  if (!isRecord(paperclipSettings)) {
    throw new Error("Paperclip Gemini MCP settings must be a JSON object");
  }

  const userSettingsPath = path.join(configRoot, ".gemini", "settings.json");
  let userSettings = {};
  try {
    const existing = JSON.parse(await fileSystem.readFile(userSettingsPath, "utf8"));
    if (!isRecord(existing)) throw new Error("Gemini user settings must be a JSON object");
    userSettings = existing;
  } catch (error) {
    if (error?.code !== "ENOENT") {
      throw new Error("Existing Gemini user settings could not be read safely");
    }
  }

  await fileSystem.mkdir(path.dirname(userSettingsPath), { recursive: true, mode: 0o700 });
  await fileSystem.writeFile(
    userSettingsPath,
    \`\${JSON.stringify(mergeSettings(userSettings, paperclipSettings), null, 2)}\\n\`,
    { mode: 0o600 },
  );
  await fileSystem.chmod(userSettingsPath, 0o600);

  delete env.GEMINI_CLI_SYSTEM_SETTINGS_PATH;
  return userSettingsPath;
}
