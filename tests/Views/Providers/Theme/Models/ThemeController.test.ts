// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

import { SYSTEM_COLOR_SCHEME_QUERY } from "@/Views/Providers/Theme/Config/SystemColorSchemeQuery";
import { ThemeController } from "@/Views/Providers/Theme/Models/ThemeController";

function installMatchMedia(matches: boolean): ReturnType<typeof vi.fn>
{
  const media = { matches, media: SYSTEM_COLOR_SCHEME_QUERY } as MediaQueryList;
  const spy = vi.fn().mockReturnValue(media);
  window.matchMedia = spy;

  return spy;
}

describe("resolveTheme", () => {
  it("resolves system mode from the OS color-scheme preference", () => {
    expect(ThemeController.resolve("system", true)).toBe("dark");
    expect(ThemeController.resolve("system", false)).toBe("light");
  });

  it("resolves explicit modes regardless of the OS preference", () => {
    expect(ThemeController.resolve("light", true)).toBe("light");
    expect(ThemeController.resolve("dark", false)).toBe("dark");
  });
});

describe("applyThemeClass", () => {
  it("toggles the dark class on document.documentElement and returns the resolved theme", () => {
    document.documentElement.className = "";
    installMatchMedia(true);

    expect(ThemeController.apply("system")).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    expect(ThemeController.apply("light")).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });
});
