import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const SCAN_ROOTS = ["src", "tests"];

const EXCLUDE_FILENAME_PATTERNS = [/\.d\.ts$/, /\.test\.[jt]sx?$/, /\.spec\.[jt]sx?$/];

const EXCLUDE_PATH_SEGMENTS = ["/Views/Components/Vendor/"];

const TOP_LEVEL_CLASS = /^(?:export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+\w/;
const TOP_LEVEL_TYPE = /^(?:export\s+)?(?:type\s+\w+\s*=|interface\s+\w+|enum\s+\w+)/;
const TOP_LEVEL_CONST = /^(?:export\s+)?(?:const|let|var)\s+\w/;
const TOP_LEVEL_FUNCTION = /^(?:export\s+)?(?:async\s+)?function\s+\w/;

function isExcluded(relativePath)
{
  const basename = path.basename(relativePath);
  if (EXCLUDE_FILENAME_PATTERNS.some((pattern) => pattern.test(basename))) {
    return true;
  }
  const normalized = `/${relativePath}/`;
  return EXCLUDE_PATH_SEGMENTS.some((segment) => normalized.includes(segment));
}

function collectFiles(absoluteDir)
{
  const results = [];
  let entries;
  try {
    entries = fs.readdirSync(absoluteDir, { withFileTypes: true });
  } catch {
    return results;
  }
  for (const entry of entries) {
    const entryPath = path.join(absoluteDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(entryPath));
    } else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
      results.push(entryPath);
    }
  }
  return results;
}

function mixedKinds(absolutePath)
{
  const lines = fs.readFileSync(absolutePath, "utf8").split("\n");
  if (!lines.some((line) => TOP_LEVEL_CLASS.test(line))) {
    return [];
  }
  const kinds = new Set();
  for (const line of lines) {
    if (TOP_LEVEL_TYPE.test(line)) {
      kinds.add("type/interface/enum");
    } else if (TOP_LEVEL_CONST.test(line)) {
      kinds.add("const");
    } else if (TOP_LEVEL_FUNCTION.test(line)) {
      kinds.add("function");
    }
  }
  return [...kinds].sort();
}

function loadAllowlist()
{
  const allowlistPath = path.join(ROOT, "scripts/file-organization-allowlist.json");
  const parsed = JSON.parse(fs.readFileSync(allowlistPath, "utf8"));
  const entries = new Map();
  for (const entry of parsed.entries) {
    for (const field of ["path", "kinds", "reason"]) {
      if (entry[field] === undefined || entry[field] === "") {
        throw new Error(`file-organization-allowlist.json: entry for "${entry.path ?? "<unknown>"}" is missing "${field}"`);
      }
    }
    entries.set(entry.path, entry);
  }
  return entries;
}

function main()
{
  const allowlist = loadAllowlist();
  const unused = new Set(allowlist.keys());
  const violations = [];

  for (const dir of SCAN_ROOTS) {
    for (const absoluteFile of collectFiles(path.join(ROOT, dir))) {
      const relativePath = path.relative(ROOT, absoluteFile).split(path.sep).join("/");
      if (isExcluded(relativePath)) {
        continue;
      }
      const kinds = mixedKinds(absoluteFile);
      if (kinds.length === 0) {
        continue;
      }
      const entry = allowlist.get(relativePath);
      if (entry === undefined) {
        violations.push(
          `${relativePath}: mixes a class with top-level ${kinds.join(" + ")} — move types to Types/Interfaces, `
            + `constants to Config, or add a justified entry (with a reason) to file-organization-allowlist.json`,
        );
        continue;
      }
      unused.delete(relativePath);
      const fresh = kinds.filter((kind) => !entry.kinds.includes(kind));
      if (fresh.length > 0) {
        violations.push(
          `${relativePath}: newly mixes a class with top-level ${fresh.join(" + ")} `
            + `(allowlisted: ${entry.kinds.join(" + ")}) — extract it or update the allowlist entry`,
        );
      }
    }
  }

  for (const stalePath of unused) {
    violations.push(
      `${stalePath}: listed in file-organization-allowlist.json but no longer mixes a class with other `
        + `top-level declarations — remove the stale entry`,
    );
  }

  if (violations.length > 0) {
    console.error(`File organization check failed (${violations.length} issue(s)):\n`);
    for (const violation of violations.sort()) {
      console.error(`  - ${violation}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log("File organization check passed.");
}

main();
