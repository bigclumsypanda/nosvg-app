import { describe, expect, it } from "vitest";

import { AppUpdateWire } from "@/Infrastructure/Native/Tauri/Models/AppUpdateWire";

describe("AppUpdateWire", () => {
  it("decodes an announced release and keeps only well-typed optional fields", () => {
    expect(AppUpdateWire.toCheck({ status: "available", currentVersion: "0.1.2", version: "0.1.3", notes: 7, publishedAt: "2026-09-29T10:00:00Z", installMode: "elevated" })).toEqual({
      status: "available",
      currentVersion: "0.1.2",
      version: "0.1.3",
      notes: null,
      publishedAt: "2026-09-29T10:00:00Z",
      installMode: "elevated",
    });
  });

  it.each([
    ["no answer", null],
    ["an unknown status", { status: "installed", currentVersion: "0.1.2" }],
    ["a release without a version", { status: "available", currentVersion: "0.1.2", installMode: "automatic" }],
    ["an unknown install mode", { status: "available", currentVersion: "0.1.2", version: "0.1.3", installMode: "silent" }],
  ])("rejects %s instead of trusting it", (_label, payload) => {
    expect(() => AppUpdateWire.toCheck(payload)).toThrow();
  });
});
