import { execSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";

const root = path.resolve(import.meta.dirname, "..");
const outputPath = path.join(root, "THIRD_PARTY_NOTICES.txt");
const MAX_NOTICE_BYTES = 100 * 1024;

function readTextCapped(filePath)
{
  const content = fs.readFileSync(filePath, "utf8");
  return content.length > MAX_NOTICE_BYTES ? `${content.slice(0, MAX_NOTICE_BYTES)}\n[…truncated…]` : content;
}

function findLicenseFile(directory)
{
  if (!fs.existsSync(directory)) {
    return null;
  }
  const match = fs.readdirSync(directory, { withFileTypes: true }).filter((entry) => entry.isFile() && /^(LICENSE|LICENCE|COPYING|NOTICE)/iu.test(entry.name)).map((entry) => entry.name).sort()[0];
  return match === undefined ? null : path.join(directory, match);
}

function collectNpmPackages()
{
  // A fixed command through the shell: Windows starts the pnpm.cmd shim no other way.
  const raw = execSync("pnpm licenses list --prod --json", { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const groups = Object.values(JSON.parse(raw)).flat();
  const packages = new Map();
  for (const entry of groups) {
    entry.versions.forEach((version, index) => {
      const key = `${entry.name}@${version}`;
      if (packages.has(key)) {
        return;
      }
      const directory = entry.paths[index];
      let author = entry.author;
      try {
        const manifest = JSON.parse(fs.readFileSync(path.join(directory, "package.json"), "utf8"));
        author = typeof manifest.author === "string" ? manifest.author : manifest.author?.name ?? author;
      } catch {
      }
      packages.set(key, {
        name: entry.name,
        version,
        license: entry.license ?? "unknown",
        author: author ?? "unknown",
        homepage: entry.homepage,
        directory,
      });
    });
  }
  return [...packages.values()].sort((left, right) => left.name.localeCompare(right.name));
}

function parseCargoLock()
{
  const lock = fs.readFileSync(path.join(root, "src-tauri", "Cargo.lock"), "utf8");
  const packages = [];
  for (const block of lock.split("[[package]]")) {
    const name = /^name = "([^"]+)"/mu.exec(block)?.[1];
    const version = /^version = "([^"]+)"/mu.exec(block)?.[1];
    const source = /^source = "([^"]+)"/mu.exec(block)?.[1];
    if (name !== undefined && version !== undefined && source?.startsWith("registry+") === true) {
      packages.push({ name, version });
    }
  }
  return packages.sort((left, right) => left.name.localeCompare(right.name) || left.version.localeCompare(right.version));
}

function cargoRegistryRoots()
{
  const cargoHome = process.env.CARGO_HOME ?? path.join(os.homedir(), ".cargo");
  const sources = path.join(cargoHome, "registry", "src");
  if (!fs.existsSync(sources)) {
    return [];
  }
  return fs.readdirSync(sources).map((entry) => path.join(sources, entry));
}

function collectCargoPackages()
{
  const roots = cargoRegistryRoots();
  return parseCargoLock().map(({ name, version }) => {
    const directory = roots.map((registry) => path.join(registry, `${name}-${version}`)).find((candidate) => fs.existsSync(candidate));
    let license = "unknown";
    let repository;
    let licenseFile;
    if (directory !== undefined) {
      const manifest = fs.readFileSync(path.join(directory, "Cargo.toml"), "utf8");
      license = /^license\s*=\s*"([^"]+)"/mu.exec(manifest)?.[1] ?? license;
      repository = /^repository\s*=\s*"([^"]+)"/mu.exec(manifest)?.[1];
      const file = /^license-file\s*=\s*"([^"]+)"/mu.exec(manifest)?.[1];
      licenseFile = file === undefined ? undefined : path.join(directory, file);
    }
    return { name, version, license, author: "unknown", homepage: repository, directory, licenseFile };
  });
}

function noticeFor(pkg)
{
  if (pkg.licenseFile !== undefined && fs.existsSync(pkg.licenseFile)) {
    return readTextCapped(pkg.licenseFile);
  }
  const bundled = pkg.directory === undefined ? null : findLicenseFile(pkg.directory);
  if (bundled !== null) {
    return readTextCapped(bundled);
  }
  const pointer = pkg.homepage ?? (pkg.directory === undefined ? `https://crates.io/crates/${pkg.name}/${pkg.version}` : "the package homepage");
  return `License text is not shipped inside the package directory. See ${pointer} for the ${pkg.license} terms.`;
}

function inventoryRow(pkg)
{
  return `${pkg.name} ${pkg.version} — ${pkg.license}`;
}

function buildNotices(packages)
{
  const groups = new Map();
  for (const pkg of packages) {
    const text = noticeFor(pkg);
    const digest = crypto.createHash("sha256").update(text).digest("hex");
    const group = groups.get(digest) ?? { owners: [], text };
    group.owners.push(pkg);
    groups.set(digest, group);
  }
  return [...groups.values()].sort((left, right) => left.owners[0].name.localeCompare(right.owners[0].name));
}

function renderSection(title, packages)
{
  const lines = [`${title}`, `${"=".repeat(title.length)}`, ""];
  lines.push("Inventory (name, version, license):", "");
  for (const pkg of packages) {
    lines.push(`- ${inventoryRow(pkg)}`);
  }
  lines.push("", "Notices:", "");
  for (const group of buildNotices(packages)) {
    lines.push(`Applies to: ${group.owners.map((pkg) => `${pkg.name} ${pkg.version}`).join(", ")}`);
    lines.push("---");
    lines.push(group.text.trimEnd());
    lines.push("---", "");
  }
  return lines.join("\n");
}

function renderDataSourcesSection()
{
  const title = "Third-party data sources";
  const lines = [`${title}`, `${"=".repeat(title.length)}`, ""];
  lines.push(
    "Services the application queries at runtime. They are not bundled, and the",
    "app remains fully functional without them.",
    "",
    "- models.dev — https://models.dev (catalog: https://models.dev/api.json) — MIT",
    "  Public, community-maintained model catalog. NoSVG reads it through the",
    "  native HTTP transport to fill display name, reasoning, context window,",
    "  maximum output and input modalities for models that are not covered by",
    "  the bundled Pi catalog. The request is an anonymous GET sent without any",
    "  API key, credential or provider header, and the service is only ever",
    "  contacted to match a model-catalog entry; when it is unreachable the",
    "  bundled catalog is used unchanged. See the project at",
    "  https://github.com/anomalyco/models.dev for its MIT license and data.",
    "",
  );
  return lines.join("\n");
}

const npmPackages = collectNpmPackages();
const cargoPackages = collectCargoPackages();

const header = [
  "NoSVG — Third-Party Notices",
  "=============================",
  "",
  "This file lists third-party software bundled with the NoSVG application",
  "and the third-party data sources it reads at runtime, and reproduces the",
  "license notices that must accompany distribution. The NoSVG application",
  "itself is governed by LICENSE.txt; the licenses below apply only to their",
  "respective third-party packages or data sources.",
  "",
  "Scope: pnpm production dependencies plus every crate linked into the",
  "native binary (Cargo.lock). Development-only tooling is not shipped and",
  "is intentionally excluded. Regenerate with `pnpm notices` and commit",
  "the result whenever a runtime dependency changes.",
  "",
];

fs.writeFileSync(
  outputPath,
  `${header.join("\n")}${renderSection("JavaScript / TypeScript runtime", npmPackages)}\n${renderSection("Rust runtime", cargoPackages)}\n${renderDataSourcesSection()}`,
  "utf8",
);

console.log(`Wrote ${path.relative(root, outputPath)} (${npmPackages.length} npm, ${cargoPackages.length} cargo packages)`);
