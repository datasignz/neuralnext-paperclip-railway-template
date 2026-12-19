import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const EXPECTED_VERSION = "1.5.31";

export async function testEnvironment(ctx) {
  const checks = [];

  if (ctx.executionTarget && ctx.executionTarget.kind !== "local") {
    return {
      adapterType: ctx.adapterType,
      status: "fail",
      checks: [{
        code: "antigravity_local_runtime_only",
        level: "error",
        message: "Google Antigravity is installed in the Paperclip staging image; the selected remote runtime has not been provisioned.",
        hint: "Keep workflow agents paused until the isolated remote execution target includes the pinned Antigravity runtime.",
      }],
      testedAt: new Date().toISOString(),
    };
  }

  let versionVerified = false;
  try {
    const result = await execFileAsync("/usr/local/bin/agy", ["--version"], {
      timeout: 10000,
      env: process.env,
    });
    const version = (result.stdout || result.stderr || "").trim();
    versionVerified = version.includes(EXPECTED_VERSION);
    checks.push({
      code: "antigravity_cli_runtime",
      level: versionVerified ? "info" : "warn",
      message: versionVerified
        ? "Pinned Google Antigravity CLI runtime is available."
        : "Google Antigravity CLI is available, but its version differs from the staging pin.",
      detail: version || null,
    });
  } catch (error) {
    checks.push({
      code: "antigravity_cli_runtime",
      level: "error",
      message: "Google Antigravity CLI runtime is not available to this execution target.",
      detail: error instanceof Error ? error.message : String(error),
      hint: "Redeploy the staging image that includes the verified Antigravity runtime.",
    });
  }

  checks.push({
    code: "antigravity_authentication",
    level: "warn",
    message: "Authentication was not tested. Paperclip injects the approved Gemini credential only when an agent runs; no credential value was read.",
    hint: "Verify authentication with a harmless isolated staging task before resuming either workflow agent.",
  });

  const runtimeCheck = checks.find((check) => check.code === "antigravity_cli_runtime");
  const runtimeAvailable = runtimeCheck?.level === "info" || runtimeCheck?.level === "warn";
  return {
    adapterType: ctx.adapterType,
    status: runtimeAvailable && versionVerified ? "warn" : "fail",
    checks,
    testedAt: new Date().toISOString(),
  };
}
