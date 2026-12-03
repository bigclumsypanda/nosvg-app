import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_MAX_LINES = 700;
const DEFAULT_MAX_CLASS_LINES = 250;

const SCAN_ROOTS = [
  { dir: "src", extensions: [".ts", ".tsx"] },
  { dir: "src-tauri/src", extensions: [".rs"] },
];

const EXCLUDE_FILENAME_PATTERNS = [
  /\.test\.[jt]sx?$/,
  /\.spec\.[jt]sx?$/,
  /\.d\.ts$/,
  /^tests\.rs$/,
  /_test\.rs$/,
  /^test_.*\.rs$/,
  /^build\.rs$/,
];

const EXCLUDE_PATH_SEGMENTS = ["/test/", "/tests/", "/Views/Components/Vendor/"];

function isExcluded(relativePath)
{
  const basename = path.basename(relativePath);
  if (EXCLUDE_FILENAME_PATTERNS.some((pattern) => pattern.test(basename))) {
    return true;
  }
  const normalized = `/${relativePath}/`;
  return EXCLUDE_PATH_SEGMENTS.some((segment) => normalized.includes(segment));
}

function collectFiles(absoluteDir, extensions)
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
      results.push(...collectFiles(entryPath, extensions));
    } else if (extensions.includes(path.extname(entry.name))) {
      results.push(entryPath);
    }
  }
  return results;
}

const RUST_INLINE_TEST_MODULE = /^#\[cfg\(test\)\]\s*$/;

function lineCount(absolutePath)
{
  const text = fs.readFileSync(absolutePath, "utf8");
  if (text.length === 0) {
    return 0;
  }
  let lines = text.split(/\r?\n/);
  if (lines[lines.length - 1] === "") {
    lines = lines.slice(0, -1);
  }

  if (path.extname(absolutePath) === ".rs") {
    const testModuleStart = lines.findIndex((line) => RUST_INLINE_TEST_MODULE.test(line));
    if (testModuleStart !== -1) {
      return testModuleStart;
    }
  }

  return lines.length;
}

const TOP_LEVEL_CLASS = /^(?:export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+([A-Za-z0-9_$]+)/;

function classSpans(absolutePath)
{
  if (![".ts", ".tsx"].includes(path.extname(absolutePath))) {
    return [];
  }
  const lines = fs.readFileSync(absolutePath, "utf8").split(/\r?\n/);
  const spans = [];
  for (let index = 0; index < lines.length; index += 1) {
    const match = TOP_LEVEL_CLASS.exec(lines[index]);
    if (match === null) {
      continue;
    }
    let end = -1;
    for (let cursor = index + 1; cursor < lines.length; cursor += 1) {
      if (lines[cursor] === "}") {
        end = cursor;
        break;
      }
    }
    if (end === -1) {
      continue;
    }
    spans.push({ name: match[1], lines: end - index + 1 });
    index = end;
  }
  return spans;
}

function loadAllowlist()
{
  const allowlistPath = path.join(ROOT, "scripts/module-size-allowlist.json");
  const parsed = JSON.parse(fs.readFileSync(allowlistPath, "utf8"));
  const entries = new Map();
  for (const entry of parsed.entries) {
    for (const field of ["path", "maxLines", "reason"]) {
      if (entry[field] === undefined || entry[field] === "") {
        throw new Error(`module-size-allowlist.json: entry for "${entry.path ?? "<unknown>"}" is missing "${field}"`);
      }
    }
    entries.set(entry.path, entry);
  }
  const classEntries = new Map();
  for (const entry of parsed.classEntries ?? []) {
    for (const field of ["path", "className", "maxLines", "reason"]) {
      if (entry[field] === undefined || entry[field] === "") {
        throw new Error(`module-size-allowlist.json: class entry for "${entry.path ?? "<unknown>"}" is missing "${field}"`);
      }
    }
    classEntries.set(`${entry.path}#${entry.className}`, entry);
  }
  return { entries, classEntries };
}

function main()
{
  const { entries, classEntries } = loadAllowlist();
  const unusedAllowlistEntries = new Set(entries.keys());
  const unusedClassEntries = new Set(classEntries.keys());
  const violations = [];

  for (const { dir, extensions } of SCAN_ROOTS) {
    const absoluteDir = path.join(ROOT, dir);
    for (const absoluteFile of collectFiles(absoluteDir, extensions)) {
      const relativePath = path.relative(ROOT, absoluteFile).split(path.sep).join("/");
      if (isExcluded(relativePath)) {
        continue;
      }

      const lines = lineCount(absoluteFile);
      const allowlistEntry = entries.get(relativePath);

      if (allowlistEntry !== undefined) {
        unusedAllowlistEntries.delete(relativePath);
        if (lines <= DEFAULT_MAX_LINES) {
          violations.push(
            `${relativePath}: listed in module-size-allowlist.json but only ${lines} lines `
              + `(<= ${DEFAULT_MAX_LINES}) — remove the stale entry`,
          );
        } else if (lines > allowlistEntry.maxLines) {
          violations.push(
            `${relativePath}: ${lines} lines exceeds its allowlisted cap of ${allowlistEntry.maxLines} `
              + `— split it further, or raise the cap in module-size-allowlist.json with an updated reason`,
          );
        }
      } else if (lines > DEFAULT_MAX_LINES) {
        violations.push(
          `${relativePath}: ${lines} lines exceeds the ${DEFAULT_MAX_LINES}-line cap and is not in the `
            + `allowlist — split it, or add a justified entry (with a reason) to module-size-allowlist.json`,
        );
      }

      for (const span of classSpans(absoluteFile)) {
        const key = `${relativePath}#${span.name}`;
        const classEntry = classEntries.get(key);
        if (classEntry !== undefined) {
          unusedClassEntries.delete(key);
          if (span.lines <= DEFAULT_MAX_CLASS_LINES) {
            violations.push(
              `${key}: listed in module-size-allowlist.json but only ${span.lines} lines `
                + `(<= ${DEFAULT_MAX_CLASS_LINES}) — remove the stale entry`,
            );
          } else if (span.lines > classEntry.maxLines) {
            violations.push(
              `${key}: ${span.lines} lines exceeds its allowlisted cap of ${classEntry.maxLines} `
                + `— split it further, or raise the cap with an updated reason`,
            );
          }
        } else if (span.lines > DEFAULT_MAX_CLASS_LINES) {
          violations.push(
            `${relativePath}: class ${span.name} is ${span.lines} lines, over the ${DEFAULT_MAX_CLASS_LINES}-line `
              + `class guideline — split it, or add a justified classEntries entry`,
          );
        }
      }
    }
  }

  for (const stalePath of unusedAllowlistEntries) {
    violations.push(
      `${stalePath}: listed in module-size-allowlist.json but no longer exists or no longer exceeds the `
        + `default cap — remove the stale entry`,
    );
  }

  for (const staleClass of unusedClassEntries) {
    violations.push(
      `${staleClass}: listed as a classEntries entry but the class no longer exists or no longer `
        + `exceeds the class cap — remove the stale entry`,
    );
  }

  if (violations.length > 0) {
    console.error(`Module size check failed (${violations.length} issue(s)):\n`);
    for (const violation of violations.sort()) {
      console.error(`  - ${violation}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log("Module size check passed.");
}

main();
