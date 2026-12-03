import type { ShortcutPlatform } from "../Types/ShortcutPlatform";

export class ShortcutFormatter
{
  static platform(platform?: string): ShortcutPlatform
  {
    const detected = platform ?? (typeof navigator !== "undefined" ? navigator.platform : undefined) ?? "";

    return /Mac|iPhone|iPad/.test(detected) ? "mac" : "other";
  }

  static label(key: string, platform?: string): string
  {
    return ShortcutFormatter.platform(platform) === "mac" ? `⌘${key}` : `Ctrl+${key}`;
  }

  static chordLabel(chord: string, platform?: string): string
  {
    if (!chord.includes("+")) {
      return ShortcutFormatter.label(chord, platform);
    }

    if (ShortcutFormatter.platform(platform) !== "mac") {
      return `Ctrl+${chord}`;
    }

    const mac = chord
      .split("+")
      .map((part) => (part.toLowerCase() === "shift" ? "⇧" : part))
      .join("");

    return `⌘${mac}`;
  }
}
