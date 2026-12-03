import { afterEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES } from "@/Shared/Language/Config/SupportedLanguages";
import { LanguageDetector } from "@/Shared/Language/Models/LanguageDetector";

describe("detectInitialLanguage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses the runtime navigator language when no explicit hint is provided", () => {
    vi.stubGlobal("navigator", { language: "en-US" });

    expect(LanguageDetector.detectInitial()).toBe("en");
  });

  it("maps an English system language to en", () => {
    expect(LanguageDetector.detectInitial("en-US")).toBe("en");
    expect(LanguageDetector.detectInitial("en-GB")).toBe("en");
  });

  it("falls back to the default for unsupported languages", () => {
    expect(LanguageDetector.detectInitial("de-DE")).toBe(DEFAULT_LANGUAGE);
    expect(LanguageDetector.detectInitial("fr")).toBe(DEFAULT_LANGUAGE);
  });

  it("falls back to the default when no hint is available", () => {
    expect(LanguageDetector.detectInitial()).toBe(DEFAULT_LANGUAGE);
  });
});

describe("isSupportedLanguage", () => {
  it("accepts exactly the supported locales", () => {
    for (const language of SUPPORTED_LANGUAGES) {
      expect(LanguageDetector.isSupported(language)).toBe(true);
    }

    expect(LanguageDetector.isSupported("de")).toBe(false);
    expect(LanguageDetector.isSupported(undefined)).toBe(false);
    expect(LanguageDetector.isSupported(42)).toBe(false);
  });
});
