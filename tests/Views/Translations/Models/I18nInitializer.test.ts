import { describe, expect, it, vi } from "vitest";

import { i18n } from "@/Views/Translations/index";
import { MissingTranslationGuard } from "@test/MissingTranslationGuard";

describe("I18nInitializer", () => {
  it("renders a missing key as its full id and reports it loudly instead of rendering nothing", () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);

    expect(i18n.t("common:no.such.key")).toBe("common:no.such.key");
    expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining("[nosvg:i18n] missing translation key"));
    expect(MissingTranslationGuard.acknowledge()).toContain("common:no.such.key");

    consoleSpy.mockRestore();
  });
});
