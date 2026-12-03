import { describe, expect, it, vi } from "vitest";

import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";

import type { PreferencesService } from "@/Application/Preferences/Interfaces/PreferencesService";
import { InitialPreferencesLoader } from "@/Application/Preferences/Models/InitialPreferencesLoader";
import { PreferencesServiceFactory } from "@/Application/Preferences/Models/PreferencesServiceFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

async function readyPreferences(bridge?: MockNativeBridge): Promise<PreferencesService>
{
  const service = DatabaseServiceFactory.create(bridge ?? new MockNativeBridge());
  const state = await service.init();
  expect(state.kind).toBe("ready");

  return PreferencesServiceFactory.create(service.preferences);
}

describe("createPreferencesService — defaults", () => {
  it("first startup reports no explicit locale and system theme", async () => {
    const preferences = await readyPreferences();
    expect(await preferences.getLocale()).toBeNull();
    expect(await preferences.getThemeMode()).toBe("system");
    expect(await preferences.getStored()).toBeNull();
  });

  it("first startup reports visible-but-quiet announcements and animated agent follow", async () => {
    const preferences = await readyPreferences();
    expect(await preferences.getAgentNotifications()).toEqual({ enabled: true, sound: false, system: true });
    expect(await preferences.getAgentFollow()).toEqual({ mode: "animated" });
  });

  it("persists announcement and agent follow settings across a simulated restart", async () => {
    const bridge = new MockNativeBridge();
    const first = await readyPreferences(bridge);
    await first.setAgentNotifications({ enabled: true, sound: true, system: false });
    await first.setAgentFollow({ mode: "off" });

    const restarted = DatabaseServiceFactory.create(bridge);
    const state = await restarted.init();
    expect(state.kind).toBe("ready");
    const preferences = PreferencesServiceFactory.create(restarted.preferences);

    expect(await preferences.getAgentNotifications()).toEqual({ enabled: true, sound: true, system: false });
    expect(await preferences.getAgentFollow()).toEqual({ mode: "off" });
  });
});

describe("createPreferencesService — runtime switch and persistence across restart", () => {
  it("persists an explicit locale and theme across a simulated restart", async () => {
    const bridge = new MockNativeBridge();
    const first = await readyPreferences(bridge);
    await first.setLocale("en");
    await first.setThemeMode("dark");

    const restarted = DatabaseServiceFactory.create(bridge);
    const state = await restarted.init();
    expect(state.kind).toBe("ready");
    const preferences = PreferencesServiceFactory.create(restarted.preferences);

    expect(await preferences.getLocale()).toBe("en");
    expect(await preferences.getThemeMode()).toBe("dark");
    expect((await preferences.getStored())?.locale).toBe("en");
  });

  it("read-modify-write keeps unrelated slots intact", async () => {
    const preferences = await readyPreferences();
    await preferences.setLocale("en");
    await preferences.setThemeMode("light");
    const stored = await preferences.getStored();
    expect(stored).toEqual({ version: 1, locale: "en", themeMode: "light" });
  });

  it("persists editor pane sizes independently of theme and locale", async () => {
    const bridge = new MockNativeBridge();
    const first = await readyPreferences(bridge);

    await first.setEditorLayout({
      panels: {
        layers: { size: 26 },
        inspector: { size: 20 },
        preview: { size: 64 },
      },
    });

    const restarted = DatabaseServiceFactory.create(bridge);
    await restarted.init();
    const preferences = PreferencesServiceFactory.create(restarted.preferences);

    expect(await preferences.getEditorLayout()).toEqual({
      panels: {
        layers: { size: 26 },
        inspector: { size: 20 },
        preview: { size: 64 },
      },
    });

    expect(await preferences.getLocale()).toBeNull();
    expect(await preferences.getThemeMode()).toBe("system");
  });

  it("concurrent writes are serialized: no slot is lost", async () => {
    const preferences = await readyPreferences();
    await Promise.all([preferences.setLocale("en"), preferences.setThemeMode("dark")]);

    expect(await preferences.getStored()).toEqual({
      version: 1,
      locale: "en",
      themeMode: "dark",
    });
  });

  it("getLoadState distinguishes missing, usable and corrupt payloads", async () => {
    const bridge = new MockNativeBridge();
    const service = DatabaseServiceFactory.create(bridge);
    await service.init();
    const preferences = PreferencesServiceFactory.create(service.preferences);

    expect(await preferences.getLoadState()).toEqual({ status: "missing", value: null });

    await preferences.setLocale("en");

    expect(await preferences.getLoadState()).toEqual({
      status: "ok",
      value: { version: 1, locale: "en" },
    });

    await service.preferences.set("app", "{not-json", new Date().toISOString());
    expect(await preferences.getLoadState()).toEqual({ status: "unusable", value: null });
    expect(await preferences.getLocale()).toBeNull();
    expect(await preferences.getThemeMode()).toBe("system");
  });

  it("an explicit selection survives an unversioned legacy row via migration", async () => {
    const bridge = new MockNativeBridge();
    const service = DatabaseServiceFactory.create(bridge);
    await service.init();
    await service.preferences.set("app", JSON.stringify({ locale: "en" }), new Date().toISOString());
    const preferences = PreferencesServiceFactory.create(service.preferences);

    expect(await preferences.getLocale()).toBe("en");
    expect(await preferences.getStored()).toEqual({ version: 1, locale: "en" });
  });
});

describe("createPreferencesService — safe degradation", () => {
  it("reads fall back to defaults when the index is unavailable", async () => {
    const bridge = new MockNativeBridge();
    bridge.failWith = new Error("database is locked");
    const service = DatabaseServiceFactory.create(bridge);
    const state = await service.init();
    expect(state.kind).toBe("unavailable");

    const preferences = PreferencesServiceFactory.create(service.preferences);
    expect(await preferences.getLocale()).toBeNull();
    expect(await preferences.getThemeMode()).toBe("system");
    expect(await preferences.getStored()).toBeNull();
    expect(await preferences.getLoadState()).toEqual({ status: "unavailable", value: null });
  });

  it("writes surface a typed error instead of crashing silently", async () => {
    const bridge = new MockNativeBridge();
    bridge.failWith = new Error("database is locked");
    const service = DatabaseServiceFactory.create(bridge);
    await service.init();
    const preferences = PreferencesServiceFactory.create(service.preferences);

    await expect(preferences.setLocale("en")).rejects.toMatchObject({ code: "db.unavailable" });

    await expect(preferences.setThemeMode("dark")).rejects.toMatchObject({
      code: "db.unavailable",
    });
  });
});

describe("loadInitialPreferences — first-startup locale selection", () => {
  it("detects a sensible locale on first startup and never overrides it later", async () => {
    const preferences = await readyPreferences();
    const initial = await InitialPreferencesLoader.load(preferences, () => "en");
    expect(initial).toEqual({ locale: "en", themeMode: "system", interfaceScale: 1 });
  });

  it("prefers the persisted explicit locale over detection", async () => {
    const bridge = new MockNativeBridge();
    const first = await readyPreferences(bridge);
    await first.setLocale("en");

    const restarted = DatabaseServiceFactory.create(bridge);
    await restarted.init();
    const preferences = PreferencesServiceFactory.create(restarted.preferences);
    const detectLanguage = vi.fn((): "en" => "en");
    const initial = await InitialPreferencesLoader.load(preferences, detectLanguage);

    expect(initial.locale).toBe("en");
    expect(detectLanguage).not.toHaveBeenCalled();
  });

  it("falls back to detection when the index is unavailable", async () => {
    const bridge = new MockNativeBridge();
    bridge.failWith = new Error("database is locked");
    const service = DatabaseServiceFactory.create(bridge);
    await service.init();
    const preferences = PreferencesServiceFactory.create(service.preferences);

    const initial = await InitialPreferencesLoader.load(preferences, () => "en");
    expect(initial).toEqual({ locale: "en", themeMode: "system", interfaceScale: 1 });
  });
});
