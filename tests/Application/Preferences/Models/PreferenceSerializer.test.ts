import { describe, expect, it } from "vitest";

import { CURRENT_PREFERENCES_VERSION } from "@/Application/Preferences/Config/SerializationConfig";
import type { AppPreferenceValue } from "@/Application/Preferences/Interfaces/AppPreferenceValue";
import { PreferenceSerializer } from "@/Application/Preferences/Models/PreferenceSerializer";

const V1: AppPreferenceValue = { version: 1, locale: "en", themeMode: "dark" };

describe("encodePreferenceValue", () => {
  it("round-trips the versioned payload", () => {
    expect(PreferenceSerializer.decode(PreferenceSerializer.encode(V1))).toEqual(V1);
  });

  it("round-trips every optional slot, including future window/layout fields", () => {
    const full: AppPreferenceValue = {
      version: 1,
      locale: "en",
      themeMode: "system",
      interfaceScale: 1.25,
      window: { width: 1280, height: 800, maximized: true },
      editorLayout: {
        panels: {
          layers: { size: 26 },
          inspector: { size: 20 },
          preview: { size: 64 },
        },
      },
      layerTree: { expandedIds: ["wall", "door"], keepExpanded: true },
      mcpServer: { exposure: "network", port: 7430, autoStart: true, disabledTools: ["delete_frame"] },
      notifications: { enabled: true, sound: false, system: true },
      updates: { automatic: false },
      sideRail: { compact: true },
      panelFolds: { layers: true, inspector: false, chat: true },
      experimental: { assistedVectorization: true },
      onboarding: { welcomeTour: 1, firstRunSetup: true },
    };

    const released = { version: 1, locale: "en", mcpServer: { exposure: "loopback", port: 7430, autoStart: false } };

    expect(PreferenceSerializer.decode(PreferenceSerializer.encode(full))).toEqual(full);
    expect(PreferenceSerializer.decode(JSON.stringify(released))).toEqual(released);
  });
});

describe("decodePreferenceValue — corruption and shape safety", () => {
  it("rejects malformed JSON", () => {
    expect(PreferenceSerializer.decode("{not json")).toBeNull();
    expect(PreferenceSerializer.decode("")).toBeNull();
  });

  it("rejects non-object payloads", () => {
    expect(PreferenceSerializer.decode('"hello"')).toBeNull();
    expect(PreferenceSerializer.decode("42")).toBeNull();
    expect(PreferenceSerializer.decode("null")).toBeNull();
  });

  it("drops a malformed welcome tour version without touching its siblings", () => {
    expect(PreferenceSerializer.decode(JSON.stringify({ version: 1, locale: "en", onboarding: { welcomeTour: -1 } }))).toEqual({ version: 1, locale: "en" });
    expect(PreferenceSerializer.decode(JSON.stringify({ version: 1, locale: "en", onboarding: { welcomeTour: 1.5 } }))).toEqual({ version: 1, locale: "en" });
  });

  it("rejects an unknown future version without guessing", () => {
    expect(PreferenceSerializer.decode(JSON.stringify({ version: 2, locale: "en", themeMode: "dark" }))).toBeNull();
  });

  it("drops invalid field values but keeps valid siblings", () => {
    const decoded = PreferenceSerializer.decode(JSON.stringify({ version: 1, locale: "de", themeMode: "light", window: "nope", interfaceScale: 4 }));
    expect(decoded).toEqual({ version: 1, themeMode: "light" });
  });

  it("drops a malformed editor layout but keeps valid siblings", () => {
    expect(PreferenceSerializer.decode(JSON.stringify({
      version: 1,
      locale: "en",
      editorLayout: { panels: { inspector: "collapsed" } },
    }))).toEqual({ version: 1, locale: "en" });

    expect(PreferenceSerializer.decode(JSON.stringify({ version: 1, locale: "en", editorLayout: { panels: ["inspector"] } }))).toEqual({ version: 1, locale: "en" });
  });

  it("drops malformed layer tree state without affecting other preferences", () => {
    expect(PreferenceSerializer.decode(JSON.stringify({
      version: 1,
      locale: "en",
      layerTree: { expandedIds: ["wall"], keepExpanded: "yes" },
    }))).toEqual({ version: 1, locale: "en" });
  });

  it("drops MCP server settings with an unknown exposure or a privileged port", () => {
    expect(PreferenceSerializer.decode(JSON.stringify({ version: 1, locale: "en", mcpServer: { exposure: "internet", port: 7430, autoStart: false } }))).toEqual({ version: 1, locale: "en" });
    expect(PreferenceSerializer.decode(JSON.stringify({ version: 1, locale: "en", mcpServer: { exposure: "loopback", port: 80, autoStart: false } }))).toEqual({ version: 1, locale: "en" });

    expect(PreferenceSerializer.decode(JSON.stringify({ version: 1, locale: "en", mcpServer: { exposure: "loopback", port: 7430, autoStart: false, disabledTools: "all" } }))).toEqual({
      version: 1,
      locale: "en",
    });
  });

  it("drops malformed notification settings without affecting other preferences", () => {
    expect(PreferenceSerializer.decode(JSON.stringify({
      version: 1,
      locale: "en",
      notifications: { enabled: "yes", sound: false, system: true },
    }))).toEqual({ version: 1, locale: "en" });

    expect(PreferenceSerializer.decode(JSON.stringify({
      version: 1,
      locale: "en",
      notifications: { enabled: true, sound: false, system: true },
    }))).toEqual({ version: 1, locale: "en", notifications: { enabled: true, sound: false, system: true } });
  });

  it("keeps known experiment switches, drops unknown ones and reads a payload without them as all off", () => {
    const newer = { version: 1, locale: "en", experimental: { assistedVectorization: true, timeTravel: true, broken: "yes" } };
    const onlyUnknown = { version: 1, locale: "en", experimental: { timeTravel: true } };

    expect(PreferenceSerializer.decode(JSON.stringify(newer))?.experimental).toEqual({ assistedVectorization: true });
    expect(PreferenceSerializer.decode(JSON.stringify(onlyUnknown))).toEqual({ version: 1, locale: "en" });
    expect(PreferenceSerializer.decode(JSON.stringify(V1))?.experimental).toBeUndefined();
  });

  it("rejects a versioned payload with no usable fields", () => {
    expect(PreferenceSerializer.decode(JSON.stringify({ version: 1 }))).toBeNull();
  });
});

describe("migratePreferenceValue — legacy and future payloads", () => {
  it("migrates an unversioned legacy payload by extracting known fields", () => {
    expect(PreferenceSerializer.migrate({ locale: "en", themeMode: "dark" })).toEqual({
      version: 1,
      locale: "en",
      themeMode: "dark",
    });
  });

  it("migrates legacy window/layout fields with validation", () => {
    expect(PreferenceSerializer.migrate({ window: { width: 800, height: 600, maximized: false } })).toEqual({
      version: 1,
      window: { width: 800, height: 600, maximized: false },
    });
  });

  it("does not carry invalid legacy fields forward", () => {
    expect(PreferenceSerializer.migrate({ locale: "fr", themeMode: "neon" })).toBeNull();
  });

  it("rejects empty legacy payloads", () => {
    expect(PreferenceSerializer.migrate({})).toBeNull();
  });
});

describe("versioning contract", () => {
  it("exposes the current version for future migrations to branch on", () => {
    expect(CURRENT_PREFERENCES_VERSION).toBe(1);
  });
});
