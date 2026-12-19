export const type = "google_antigravity";
export const label = "Google Antigravity";
export const agentConfigurationDoc = [
  "# Google Antigravity",
  "",
  "Runs Google's Antigravity CLI through its ACP server using the Paperclip ACPX runtime.",
  "The staging image pins the official Linux x64 CLI at version 1.5.31 and verifies its SHA-256 during build.",
  "An optional model name may be entered in adapter settings; leave it empty to use the Google account default.",
  "The Gemini credential remains managed by Paperclip and is injected only for the agent run.",
  "The CLI is launched with --sandbox and --process-per-session. These flags do not replace an isolated Paperclip execution target.",
  "Keep workflow agents paused until an isolated execution target is configured and verified.",
].join("\n");

export { createServerAdapter } from "./server/index.js";
