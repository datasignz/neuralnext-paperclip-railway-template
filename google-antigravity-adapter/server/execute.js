import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createAcpxEngineExecutor } from "@paperclipai/adapter-utils/acpx-engine/execute";
import {
  ensurePaperclipSkillSymlink,
  materializePaperclipSkillCopy,
  parseObject,
  readPaperclipRuntimeSkillEntries,
  resolvePaperclipDesiredSkillNames,
} from "@paperclipai/adapter-utils/server-utils";

const pluginRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const executeAcp = createAcpxEngineExecutor({
  adapterType: "google_antigravity",
  moduleDir: pluginRoot,
  packageRootDir: pluginRoot,
});

function isErrnoCode(error, code) {
  return typeof error === "object" && error !== null && "code" in error && error.code === code;
}

async function prepareAntigravitySkills(ctx) {
  const entries = await readPaperclipRuntimeSkillEntries(ctx.config, pluginRoot);
  const desiredNames = new Set(resolvePaperclipDesiredSkillNames(ctx.config, entries));
  const selected = entries.filter((entry) => desiredNames.has(entry.key));
  if (selected.length === 0) return;

  const envConfig = parseObject(ctx.config.env);
  const configuredHome = typeof envConfig.HOME === "string" ? envConfig.HOME.trim() : "";
  const home = configuredHome || process.env.HOME || os.homedir();
  const skillsHome = path.join(home, ".agents", "skills");
  await fs.mkdir(skillsHome, { recursive: true });

  for (const entry of selected) {
    const skillName = typeof entry.runtimeName === "string" ? entry.runtimeName : "";
    if (!skillName || path.basename(skillName) !== skillName || typeof entry.source !== "string") {
      await ctx.onLog("stderr", "[paperclip] Skipped a malformed Antigravity skill entry.\n");
      continue;
    }

    const target = path.join(skillsHome, skillName);
    try {
      const result = await ensurePaperclipSkillSymlink(entry.source, target);
      if (result === "created" || result === "repaired") {
        await ctx.onLog("stdout", "[paperclip] Linked Antigravity skill " + skillName + ".\n");
      }
    } catch (error) {
      if (isErrnoCode(error, "EPERM")) {
        const result = await materializePaperclipSkillCopy(entry.source, target);
        await ctx.onLog(
          "stdout",
          "[paperclip] Copied Antigravity skill " + skillName +
            (result.skippedSymlinks.length ? " (some nested symlinks were skipped)." : ".") + "\n",
        );
      } else {
        throw error;
      }
    }
  }
}

export async function execute(ctx) {
  await prepareAntigravitySkills(ctx);

  const config = { ...ctx.config };
  const requestedModel =
    typeof config.antigravityModel === "string" ? config.antigravityModel.trim() : "";

  delete config.model;
  delete config.agentCommand;
  delete config.antigravityModel;

  config.agent = "antigravity";
  config.agentCommand = "/usr/local/bin/agy acp --sandbox --process-per-session";
  config.mode = "persistent";
  config.permissionMode = "approve-reads";
  config.nonInteractivePermissions = "deny";
  if (requestedModel) config.model = requestedModel;

  return executeAcp({ ...ctx, config });
}
