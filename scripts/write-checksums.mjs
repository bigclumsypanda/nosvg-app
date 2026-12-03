import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const directory = process.argv[2];
if (directory === undefined) {
  throw new Error("usage: node scripts/write-checksums.mjs <artifact-directory>");
}

function filesIn(directoryPath)
{
  const files = [];
  for (const entry of fs.readdirSync(directoryPath, { withFileTypes: true })) {
    const entryPath = path.join(directoryPath, entry.name);
    if (entry.isDirectory()) {
      files.push(...filesIn(entryPath));
    } else if (entry.name !== "SHA256SUMS") {
      files.push(entryPath);
    }
  }
  return files.sort();
}

const artifactDirectory = path.resolve(directory);
const lines = filesIn(artifactDirectory).map((file) => {
  const digest = crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
  return `${digest}  ${path.relative(artifactDirectory, file).split(path.sep).join("/")}`;
});

fs.writeFileSync(path.join(artifactDirectory, "SHA256SUMS"), `${lines.join("\n")}\n`, "utf8");
