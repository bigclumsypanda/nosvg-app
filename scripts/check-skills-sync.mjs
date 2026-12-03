import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const TREES = [".agents/skills", ".claude/skills"];

function listFiles(base)
{
  const files = new Map();
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else {
        const relative = path.relative(base, full).split(path.sep).join("/");
        files.set(relative, fs.readFileSync(full, "utf8").replace(/\r\n/g, "\n"));
      }
    }
  };
  walk(base);
  return files;
}

const [left, right] = TREES.map((tree) => listFiles(path.join(ROOT, tree)));
const problems = [];
for (const [file, text] of left) {
  if (!right.has(file)) {
    problems.push(`${TREES[1]}/${file} is missing`);
  } else if (right.get(file) !== text) {
    problems.push(`${file} differs between ${TREES[0]} and ${TREES[1]}`);
  }
}
for (const file of right.keys()) {
  if (!left.has(file)) {
    problems.push(`${TREES[0]}/${file} is missing`);
  }
}

if (problems.length > 0) {
  console.error(`Skill folders are out of sync (${problems.length}):\n${problems.map((problem) => `  - ${problem}`).join("\n")}`);
  process.exit(1);
}
console.log("Skill folders are in sync.");
