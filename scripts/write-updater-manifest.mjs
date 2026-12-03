// Verify as the updater does (minisign, version bound in the trusted comment) so no manifest lists a package the app rejects.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const RELEASE_REPOSITORY = "bigclumsypanda/nosvg-app";
const TAURI_CONFIG = path.resolve(import.meta.dirname, "../src-tauri/tauri.conf.json");

const PACKAGE_RULES = [
  { pattern: /_(x64|arm64)-setup\.exe$/u, os: "windows", installer: "nsis", fallback: true },
  { pattern: /_(aarch64|x64|x86_64)\.app\.tar\.gz$/u, os: "darwin", installer: "app", fallback: true },
  { pattern: /_(amd64|aarch64|arm64)\.AppImage$/u, os: "linux", installer: "appimage", fallback: true },
  { pattern: /_(amd64|arm64)\.deb$/u, os: "linux", installer: "deb", fallback: false },
  { pattern: /_(x86_64|aarch64)\.rpm$/u, os: "linux", installer: "rpm", fallback: false },
];

const APP_NOTES_END = "<!-- end of in-app notes -->";

const ARCHITECTURES = { x64: "x86_64", x86_64: "x86_64", amd64: "x86_64", aarch64: "aarch64", arm64: "aarch64" };

const REQUIRED_PLATFORMS = ["windows-x86_64", "darwin-aarch64", "linux-x86_64"];

function fail(message)
{
  console.error(`UPDATER MANIFEST FAIL: ${message}`);
  process.exit(1);
}

function optionValue(name)
{
  const index = process.argv.indexOf(name);

  return index >= 0 ? process.argv[index + 1] : undefined;
}

function releaseVersion(tag)
{
  return /^(?:app-)?v(.+)$/u.exec(tag)?.[1];
}

function minisignLines(encoded, label)
{
  const lines = Buffer.from(encoded.trim(), "base64").toString("utf8").split("\n").map((line) => line.trim()).filter((line) => line.length > 0);

  if (lines.length < 2) {
    fail(`${label} is not a minisign file`);
  }

  return lines;
}

function readPublicKey()
{
  const pubkey = JSON.parse(fs.readFileSync(TAURI_CONFIG, "utf8")).plugins?.updater?.pubkey;

  if (typeof pubkey !== "string") {
    fail("src-tauri/tauri.conf.json has no plugins.updater.pubkey");
  }

  const key = Buffer.from(minisignLines(pubkey, "plugins.updater.pubkey")[1], "base64");

  if (key.length !== 42 || key.subarray(0, 2).toString("latin1") !== "Ed") {
    fail("plugins.updater.pubkey is not an Ed25519 minisign public key");
  }

  return {
    keyId: key.subarray(2, 10),
    key: crypto.createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x: key.subarray(10).toString("base64url") }, format: "jwk" }),
  };
}

function keyIdLabel(keyId)
{
  return Buffer.from(keyId).reverse().toString("hex").toUpperCase();
}

function verifyPackage(file, signatureText, publicKey, version)
{
  const name = path.basename(file);
  const lines = minisignLines(signatureText, `${name}.sig`);
  const signature = Buffer.from(lines[1], "base64");
  const trustedComment = lines[2]?.replace(/^trusted comment: /u, "") ?? "";
  const globalSignature = Buffer.from(lines[3] ?? "", "base64");

  if (signature.length !== 74) {
    fail(`${name}.sig has a malformed signature`);
  }

  const algorithm = signature.subarray(0, 2).toString("latin1");

  if (!signature.subarray(2, 10).equals(publicKey.keyId)) {
    fail(`${name} is signed with key ${keyIdLabel(signature.subarray(2, 10))}, but the app trusts ${keyIdLabel(publicKey.keyId)} (plugins.updater.pubkey)`);
  }

  const contents = fs.readFileSync(file);
  const signedData = algorithm === "ED" ? crypto.createHash("blake2b512").update(contents).digest() : contents;

  if (!crypto.verify(null, signedData, publicKey.key, signature.subarray(10))) {
    fail(`${name} does not match its signature`);
  }

  if (!crypto.verify(null, Buffer.concat([signature.subarray(10), Buffer.from(trustedComment, "utf8")]), publicKey.key, globalSignature)) {
    fail(`${name}.sig has a forged trusted comment`);
  }

  if (!trustedComment.split("\t").includes(`version:${version}`)) {
    fail(`${name} is not signed for version ${version} (trusted comment: "${trustedComment}")`);
  }
}

function manifestPlatforms(directory, tag, version)
{
  const publicKey = readPublicKey();
  const platforms = {};

  for (const name of fs.readdirSync(directory).sort()) {
    const rule = PACKAGE_RULES.find((candidate) => candidate.pattern.test(name));

    if (rule === undefined) {
      continue;
    }

    const signaturePath = path.join(directory, `${name}.sig`);

    if (!fs.existsSync(signaturePath)) {
      fail(`${name} has no .sig file; is TAURI_SIGNING_PRIVATE_KEY set for the build?`);
    }

    const signature = fs.readFileSync(signaturePath, "utf8").trim();

    verifyPackage(path.join(directory, name), signature, publicKey, version);

    const arch = ARCHITECTURES[rule.pattern.exec(name)[1]];
    const entry = { signature, url: `https://github.com/${RELEASE_REPOSITORY}/releases/download/${tag}/${encodeURIComponent(name)}` };

    platforms[`${rule.os}-${arch}-${rule.installer}`] = entry;

    if (rule.fallback) {
      platforms[`${rule.os}-${arch}`] = entry;
    }
  }

  return platforms;
}

const directory = process.argv[2];
const tag = optionValue("--tag");
const notesPath = optionValue("--notes");
const version = tag === undefined ? undefined : releaseVersion(tag);

if (directory === undefined || version === undefined) {
  fail("usage: node scripts/write-updater-manifest.mjs <artifact-directory> --tag v0.2.0 [--notes release-notes.md]");
}

const platforms = manifestPlatforms(path.resolve(directory), tag, version);
const missing = REQUIRED_PLATFORMS.filter((platform) => platforms[platform] === undefined);

if (missing.length > 0) {
  fail(`no update package for ${missing.join(", ")}`);
}

const releaseNotes = notesPath === undefined ? "" : fs.readFileSync(notesPath, "utf8");
const notes = releaseNotes.split(APP_NOTES_END)[0].trim();
const manifest = { version, notes, pub_date: new Date().toISOString(), platforms };

fs.writeFileSync(path.join(path.resolve(directory), "latest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
console.log(`UPDATER MANIFEST: ${version} for ${Object.keys(platforms).sort().join(", ")}`);
