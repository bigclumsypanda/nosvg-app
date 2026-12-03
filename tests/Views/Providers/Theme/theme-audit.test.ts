import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const INDEX_CSS_PATH = fileURLToPath(new URL("../../../../src/index.css", import.meta.url));

function readIndexCss(): string
{
  return readFileSync(INDEX_CSS_PATH, "utf8");
}

function extractBlock(css: string, selector: string): string
{
  const pattern = new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{`);
  const match = pattern.exec(css);
  expect(match, `selector ${selector} must exist in index.css`).not.toBeNull();
  const open = css.indexOf("{", match!.index);
  const close = css.indexOf("}", open);

  return css.slice(open + 1, close);
}

interface OklchColor
{
  readonly l: number;
  readonly c: number;
  readonly h: number;
  readonly alpha: number | null;
}

function parseOklch(raw: string): OklchColor
{
  const trimmed = raw.trim();
  const match = /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/.exec(trimmed);
  expect(match, `token value must be an oklch color: ${raw}`).not.toBeNull();
  const [, l, c, h, alpha] = match!;

  return {
    l: Number(l),
    c: Number(c),
    h: Number(h),
    alpha: alpha === undefined ? null : Number.parseFloat(alpha),
  };
}

function parseTokens(selector: string): ReadonlyMap<string, OklchColor>
{
  const css = readIndexCss();
  const block = extractBlock(css, selector);
  const tokens = new Map<string, OklchColor>();

  for (const match of block.matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/g)) {
    const value = match[2]!.trim();

    if (value.startsWith("oklch(")) {
      tokens.set(match[1]!, parseOklch(value));
    }
  }

  return tokens;
}

function oklchToLinearSrgb(color: OklchColor): readonly [number, number, number]
{
  const radians = (color.h * Math.PI) / 180;
  const a = color.c * Math.cos(radians);
  const b = color.c * Math.sin(radians);
  const l_ = color.l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = color.l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = color.l - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;
  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const b_ = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  const clamp = (v: number): number => Math.min(1, Math.max(0, v));

  return [clamp(r), clamp(g), clamp(b_)];
}

function luminance(color: OklchColor): number
{
  const [r, g, b] = oklchToLinearSrgb(color);

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: OklchColor, b: OklchColor): number
{
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];

  return (hi + 0.05) / (lo + 0.05);
}

function compositeContrast(foreground: OklchColor, background: OklchColor, alpha: number, text: OklchColor): number
{
  const [fr, fg, fb] = oklchToLinearSrgb(foreground);
  const [br, bg_, bb] = oklchToLinearSrgb(background);

  const composite: readonly [number, number, number] = [
    fr * alpha + br * (1 - alpha),
    fg * alpha + bg_ * (1 - alpha),
    fb * alpha + bb * (1 - alpha),
  ];

  const compositeLuminance = 0.2126 * composite[0] + 0.7152 * composite[1] + 0.0722 * composite[2];
  const textLuminance = luminance(text);
  const [hi, lo] = compositeLuminance >= textLuminance ? [compositeLuminance, textLuminance] : [textLuminance, compositeLuminance];

  return (hi + 0.05) / (lo + 0.05);
}

function requireOpaque(tokens: ReadonlyMap<string, OklchColor>, name: string): OklchColor
{
  const token = tokens.get(name);
  expect(token, `token --${name} must be defined`).toBeDefined();
  expect(token!.alpha, `token --${name} must be opaque`).toBeNull();

  return token!;
}

interface ThemeTokens
{
  readonly background: OklchColor;
  readonly foreground: OklchColor;
  readonly mutedForeground: OklchColor;
  readonly destructive: OklchColor;
  readonly destructiveForeground: OklchColor;
  readonly success: OklchColor;
  readonly successForeground: OklchColor;
  readonly warning: OklchColor;
  readonly warningForeground: OklchColor;
  readonly info: OklchColor;
  readonly infoForeground: OklchColor;
}

function readTheme(selector: string): ThemeTokens
{
  const tokens = parseTokens(selector);

  return {
    background: requireOpaque(tokens, "background"),
    foreground: requireOpaque(tokens, "foreground"),
    mutedForeground: requireOpaque(tokens, "muted-foreground"),
    destructive: requireOpaque(tokens, "destructive"),
    destructiveForeground: requireOpaque(tokens, "destructive-foreground"),
    success: requireOpaque(tokens, "success"),
    successForeground: requireOpaque(tokens, "success-foreground"),
    warning: requireOpaque(tokens, "warning"),
    warningForeground: requireOpaque(tokens, "warning-foreground"),
    info: requireOpaque(tokens, "info"),
    infoForeground: requireOpaque(tokens, "info-foreground"),
  };
}

function assertPairsMeetThreshold(theme: ThemeTokens, threshold: number, label: string): void
{
  const background = theme.background;

  const checks: ReadonlyArray<readonly [string, number, number]> = [
    ["foreground/background", contrast(theme.foreground, background), threshold],
    ["muted-foreground/background", contrast(theme.mutedForeground, background), threshold],
    ["destructive/background", contrast(theme.destructive, background), threshold],
    ["success/background", contrast(theme.success, background), threshold],
    ["warning/background", contrast(theme.warning, background), threshold],
    ["info/background", contrast(theme.info, background), threshold],
    [
      "destructive-foreground/destructive",
      label === "light" ? contrast(theme.destructiveForeground, theme.destructive) : compositeContrast(theme.destructive, theme.background, 0.6, theme.destructiveForeground),
      threshold,
    ],
    ["success-foreground/success", contrast(theme.successForeground, theme.success), threshold],
    ["warning-foreground/warning", contrast(theme.warningForeground, theme.warning), threshold],
    ["info-foreground/info", contrast(theme.infoForeground, theme.info), threshold],
  ];

  for (const [pair, ratio, minimum] of checks) {
    expect(ratio, `${pair} must be >= ${minimum}:1 in ${label} (${ratio.toFixed(2)}:1)`).toBeGreaterThanOrEqual(minimum);
  }
}

describe("theme tokens", () => {
  it("keeps every text/state pair above WCAG AA in both themes", () => {
    assertPairsMeetThreshold(readTheme(":root"), 4.5, "light");
    assertPairsMeetThreshold(readTheme(".dark"), 4.5, "dark");
  });
});

describe("UI chrome never hard-codes colors", () => {
  const ROOT = fileURLToPath(new URL("../../../../", import.meta.url));

  const SKIPPED_FILES = new Set([
    "src/Views/Containers/Editor/SelectionExportDialog.tsx",
    "src/Views/Models/Editor/SemanticParameters/Config/DefaultColor.ts",
    "src/Views/Models/Editor/Workspace/Config/DefaultFrameBackgroundColor.ts",
    "src/Views/Components/Ui/button.tsx",
    "src/Views/Components/Ui/badge.tsx",
    "src/Views/Models/Editor/Workspace/Canvas/Config/CanvasOverlayPalette.ts",
    "src/Views/Models/Editor/Drawing/Config/DrawingPalette.ts",
    "src/Views/Models/App/Config/WelcomeTourArtPalette.ts",
    "src/Views/Layouts/Shell/Config/MacTrafficLightsConfig.ts",
  ]);

  const HEX_OR_RGB = /#(?:[0-9a-fA-F]{3,8})\b|\b(?:rgb|rgba|hsl|hsla)\(/;
  const SOURCE_DIRS = ["src/Views", "src/Shared"];

  function chromeFiles(): readonly string[]
  {
    const files: string[] = [];

    const walk = (dir: string): void => {
      for (const entry of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
        const relative = `${dir}/${entry.name}`;

        if (entry.isDirectory()) {
          walk(relative);
        } else if (/\.(tsx|ts|css)$/.test(entry.name) && !entry.name.includes(".test.")) {
          files.push(relative);
        }
      }
    };

    for (const dir of SOURCE_DIRS) {
      walk(dir);
    }

    return files;
  }

  it("has no hex/rgb/hsl literals in UI chrome sources", () => {
    const offenders: string[] = [];

    for (const file of chromeFiles()) {
      if (SKIPPED_FILES.has(file)) {
        continue;
      }

      const content = readFileSync(join(ROOT, file), "utf8");

      for (const [lineIndex, line] of content.split("\n").entries()) {
        if (HEX_OR_RGB.test(line)) {
          offenders.push(`${file}:${lineIndex + 1}: ${line.trim()}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });

  it("has no Tailwind palette state colors outside the token layer", () => {
    const paletteClass = /(?:^|[\s"'])(?:bg|text|border|ring|from|via|to|stroke|fill)-(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d+/;
    const offenders: string[] = [];

    for (const file of chromeFiles()) {
      if (!file.endsWith(".tsx")) {
        continue;
      }

      const content = readFileSync(join(ROOT, file), "utf8");

      for (const [lineIndex, line] of content.split("\n").entries()) {
        if (paletteClass.test(line)) {
          offenders.push(`${file}:${lineIndex + 1}: ${line.trim()}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });
});
