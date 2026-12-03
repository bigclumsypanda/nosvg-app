export class RevealLabel
{
  static key(platform?: string): "home:reveal" | "home:revealMac" | "home:revealWindows"
  {
    const detected = platform ?? (typeof navigator !== "undefined" ? navigator.platform : undefined) ?? "";

    if (/Mac|iPhone|iPad/.test(detected)) {
      return "home:revealMac";
    }

    return /Win/.test(detected) ? "home:revealWindows" : "home:reveal";
  }
}
