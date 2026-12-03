import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const SCAN_ROOTS = ["src", "src-tauri/src"];

const FORBIDDEN_BASENAMES = [
  "utils",
  "util",
  "helpers",
  "helper",
  "common",
  "misc",
  "services",
  "service",
];

const EXCLUDE_FILENAME_PATTERNS = [/\.test\.[jt]sx?$/, /\.spec\.[jt]sx?$/];

function isForbidden(basenameWithoutExtension)
{
  return FORBIDDEN_BASENAMES.includes(basenameWithoutExtension.toLowerCase());
}

function walk(absoluteDir, violations)
{
  let entries;
  try {
    entries = fs.readdirSync(absoluteDir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    const entryPath = path.join(absoluteDir, entry.name);
    const relativePath = path.relative(ROOT, entryPath).split(path.sep).join("/");

    if (entry.isDirectory()) {
      if (isForbidden(entry.name)) {
        violations.push(`${relativePath}/: generic catch-all directory name — move its contents into the module(s) that actually own them`);
      }
      walk(entryPath, violations);
      continue;
    }

    if (EXCLUDE_FILENAME_PATTERNS.some((pattern) => pattern.test(entry.name))) {
      continue;
    }

    const extension = path.extname(entry.name);
    if (![".ts", ".tsx", ".rs"].includes(extension)) {
      continue;
    }

    const basenameWithoutExtension = path.basename(entry.name, extension);
    if (isForbidden(basenameWithoutExtension)) {
      violations.push(`${relativePath}: generic catch-all filename — split it into named modules by responsibility`);
    }
  }
}

function main()
{
  const violations = [];
  for (const dir of SCAN_ROOTS) {
    walk(path.join(ROOT, dir), violations);
  }

  if (violations.length > 0) {
    console.error(`Architecture dumping-ground check failed (${violations.length} issue(s)):\n`);
    for (const violation of violations.sort()) {
      console.error(`  - ${violation}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log("No architecture dumping grounds found.");
}

main();
