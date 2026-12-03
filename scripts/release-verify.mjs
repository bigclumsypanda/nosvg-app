import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const root = path.resolve(import.meta.dirname, "..");
const args = new Set(process.argv.slice(2));

function optionValue(name)
{
  const prefix = `${name}=`;
  const inline = [...args].find((argument) => argument.startsWith(prefix));
  if (inline !== undefined) {
    return inline.slice(prefix.length);
  }
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function fail(message)
{
  console.error(`RELEASE VERIFY FAIL: ${message}`);
  process.exitCode = 1;
}

function readJson(relativePath)
{
  return JSON.parse(fs.readFileSync(path.join(root, relativePath), "utf8"));
}

function cargoVersion()
{
  const cargo = fs.readFileSync(path.join(root, "src-tauri/Cargo.toml"), "utf8");
  return /^version\s*=\s*"([^"]+)"/mu.exec(cargo)?.[1];
}

function releaseVersion(tag)
{
  return /^(?:app-)?v(.+)$/u.exec(tag)?.[1];
}

function walkFiles(directory)
{
  if (!fs.existsSync(directory)) {
    return [];
  }
  const files = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(entryPath));
    } else {
      files.push(entryPath);
    }
  }
  return files;
}

function checkVersions(tag, packageJson, tauriConfig, rustVersion)
{
  const versions = [packageJson.version, tauriConfig.version, rustVersion];
  if (versions.some((version) => version === undefined) || new Set(versions).size !== 1) {
    fail(`package, Tauri, and Cargo versions must match: ${versions.join(", ")}`);
  }
  if (tag !== undefined && releaseVersion(tag) !== packageJson.version) {
    fail(`tag '${tag}' must be v${packageJson.version} or app-v${packageJson.version}`);
  }
}

function checkRepositoryInputs()
{
  for (
    const relativePath of [
      "pnpm-lock.yaml",
      "src-tauri/Cargo.lock",
      "src-tauri/tauri.conf.json",
    ]
  ) {
    if (!fs.existsSync(path.join(root, relativePath))) {
      fail(`missing reproducible input ${relativePath}`);
    }
  }
}

function checkBundleConfiguration(tauriConfig)
{
  const bundle = tauriConfig.bundle;
  if (bundle?.active !== true) {
    fail("Tauri bundling must remain enabled for release builds");
  }
  const associations = bundle.fileAssociations ?? [];
  if (!associations.some((association) => association.ext?.includes("nosvg"))) {
    fail("the .nosvg file association is missing from the release configuration");
  }

  if (updaterEnabled(tauriConfig)) {
    checkUpdaterConfiguration(tauriConfig);
    console.log("Updater: enabled; signed update artifacts and verification are required.");
  } else {
    console.log("Updater: disabled; no unsigned update artifact may be published.");
  }
}

function updaterEnabled(tauriConfig)
{
  return tauriConfig.bundle?.createUpdaterArtifacts !== undefined || tauriConfig.plugins?.updater !== undefined;
}

function checkUpdaterConfiguration(tauriConfig)
{
  const updater = tauriConfig.plugins?.updater;
  if (tauriConfig.bundle?.createUpdaterArtifacts !== true) {
    fail("bundle.createUpdaterArtifacts must be true so every release ships signed update packages");
  }
  if (typeof updater?.pubkey !== "string" || !Buffer.from(updater.pubkey, "base64").toString("utf8").includes("minisign public key")) {
    fail("plugins.updater.pubkey must hold the base64 minisign public key (the .pub file content)");
  }
  const endpoints = updater?.endpoints ?? [];
  if (endpoints.length === 0 || endpoints.some((endpoint) => !endpoint.startsWith("https://"))) {
    fail("plugins.updater.endpoints must list HTTPS manifest URLs");
  }
  if (updater?.requireSignedVersion !== true) {
    fail("plugins.updater.requireSignedVersion must stay on: it stops a replayed old package from posing as a new version");
  }
}

function checkUpdaterSigning(tauriConfig)
{
  if (!updaterEnabled(tauriConfig)) {
    return;
  }
  // Never optional, unlike OS code signing: without it the release has no update packages and installed copies stop updating.
  if (!process.env.TAURI_SIGNING_PRIVATE_KEY || !process.env.TAURI_SIGNING_PRIVATE_KEY_PASSWORD) {
    fail("updater signing secrets TAURI_SIGNING_PRIVATE_KEY and TAURI_SIGNING_PRIVATE_KEY_PASSWORD are unavailable");
  }
}

function checkSigning(platform)
{
  if (platform === "Windows") {
    if (process.env.WINDOWS_CERTIFICATE && !process.env.WINDOWS_CERTIFICATE_PASSWORD) {
      fail("missing Windows signing input WINDOWS_CERTIFICATE_PASSWORD");
    }
    if (!process.env.WINDOWS_CERTIFICATE && !process.env.WINDOWS_CERTIFICATE_THUMBPRINT) {
      console.log("Windows: unsigned installer; no code-signing certificate configured.");
    }
  }
  if (platform === "macOS") {
    if (process.env.APPLE_CERTIFICATE || process.env.APPLE_SIGNING_IDENTITY) {
      for (
        const name of [
          "APPLE_CERTIFICATE",
          "APPLE_CERTIFICATE_PASSWORD",
          "APPLE_SIGNING_IDENTITY",
          "APPLE_ID",
          "APPLE_PASSWORD",
          "APPLE_TEAM_ID",
        ]
      ) {
        if (!process.env[name]) {
          fail(`missing macOS signing/notarization input ${name}`);
        }
      }
    } else {
      console.log("macOS: ad-hoc signing only; no Developer ID credentials configured.");
    }
  }
  if (platform === "Linux" && process.env.LDAI_SIGN === "1" && !process.env.APPIMAGETOOL_SIGN_PASSPHRASE) {
    fail("LDAI_SIGN=1 requires APPIMAGETOOL_SIGN_PASSPHRASE in CI");
  }
}

function checkArtifacts(platform, artifactDirectory)
{
  const files = walkFiles(artifactDirectory);
  const extensions = new Set(files.map((file) => path.extname(file).toLowerCase()));
  const required = platform === "Windows" ? [".exe"] : platform === "macOS" ? [".dmg"] : [".deb", ".rpm", ".appimage"];
  for (const extension of required) {
    if (!extensions.has(extension)) {
      fail(`missing ${platform} release artifact ${extension}`);
    }
  }
  for (const file of files) {
    if (fs.statSync(file).size === 0) {
      fail(`release artifact is empty: ${path.relative(root, file)}`);
    }
  }
}

const packageJson = readJson("package.json");
const tauriConfig = readJson("src-tauri/tauri.conf.json");
const tag = optionValue("--tag") ?? process.env.GITHUB_REF_NAME;
const platform = optionValue("--platform") ?? process.env.RUNNER_OS;

checkVersions(tag, packageJson, tauriConfig, cargoVersion());
checkRepositoryInputs();
checkBundleConfiguration(tauriConfig);

if (args.has("--check-reproducible") && !process.env.SOURCE_DATE_EPOCH) {
  fail("SOURCE_DATE_EPOCH must be set for a tagged reproducible build");
}
if (args.has("--check-signing")) {
  checkSigning(platform);
  checkUpdaterSigning(tauriConfig);
}

const artifactDirectory = optionValue("--artifacts");
if (artifactDirectory !== undefined) {
  checkArtifacts(platform, path.resolve(root, artifactDirectory));
}

if ((process.exitCode ?? 0) === 0) {
  console.log(`RELEASE VERIFY PASS: ${packageJson.name} ${packageJson.version}`);
}
