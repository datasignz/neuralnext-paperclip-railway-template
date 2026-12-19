import fs from "node:fs";
import path from "node:path";

const packageName = "@neuralnext/paperclip-antigravity-adapter";
const adapterType = "google_antigravity";
const adapterPath = path.resolve(
  process.argv[2] || "/app/extensions/google-antigravity-adapter",
);
const paperclipHome =
  process.env.PAPERCLIP_HOME?.trim() ||
  path.join(process.env.HOME || "/paperclip", ".paperclip");
const storePath = path.join(paperclipHome, "adapter-plugins.json");

const packageJson = JSON.parse(
  fs.readFileSync(path.join(adapterPath, "package.json"), "utf8"),
);
if (packageJson.name !== packageName) {
  throw new Error("The bundled Antigravity adapter package name does not match its registration.");
}

fs.mkdirSync(paperclipHome, { recursive: true });
let registrations = [];
if (fs.existsSync(storePath)) {
  registrations = JSON.parse(fs.readFileSync(storePath, "utf8"));
  if (!Array.isArray(registrations)) {
    throw new Error("Paperclip adapter-plugins.json must contain an array; refusing to replace it.");
  }
}

const existing = registrations.find((entry) => entry?.type === adapterType);
if (existing) {
  const existingPath = typeof existing.localPath === "string"
    ? path.resolve(existing.localPath)
    : null;
  if (existing.packageName !== packageName || existingPath !== adapterPath) {
    throw new Error("A different adapter is already registered as google_antigravity; refusing to overwrite it.");
  }
  console.log("Google Antigravity adapter is already registered.");
} else {
  registrations.push({
    packageName,
    localPath: adapterPath,
    type: adapterType,
    installedAt: new Date().toISOString(),
  });
  const temporaryPath = storePath + ".tmp-" + process.pid;
  fs.writeFileSync(temporaryPath, JSON.stringify(registrations, null, 2) + "\n", {
    encoding: "utf8",
    mode: 0o600,
  });
  fs.renameSync(temporaryPath, storePath);
  console.log("Registered the bundled Google Antigravity adapter.");
}
