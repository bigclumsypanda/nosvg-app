import { describe, expect, it } from "vitest";

import { DiagnosticsService } from "@/Application/Diagnostics/Models/DiagnosticsService";
import { StructuredLoggerFactory } from "@/Application/Diagnostics/Models/StructuredLoggerFactory";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import type { ProviderProfileRecord } from "@/Application/Persistence/Interfaces/ProviderProfileRecord";
import type { ProviderRepository } from "@/Application/Persistence/Interfaces/ProviderRepository";
import { PreferencesServiceFactory } from "@/Application/Preferences/Models/PreferencesServiceFactory";
import { PiRuntimeFactory } from "@/Infrastructure/Ai/Pi/Models/PiRuntimeFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

describe("diagnostics service", () => {
  it("collects versions and non-secret settings without document content", async () => {
    const bridge = new MockNativeBridge();
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const preferences = PreferencesServiceFactory.create(persistence.preferences);
    await preferences.setLocale("en");
    const logger = StructuredLoggerFactory.create();

    logger.log("error", "import.failed", {
      prompt: "private prompt",
      references: ["private-reference"],
      apiKey: "secret-token",
    });

    const bundle = await DiagnosticsService.collect({ bridge, preferences, logger });
    const serialized = JSON.stringify(bundle);

    expect(bundle.schema).toBe("nosvg/diagnostics");
    expect(bundle.app).toMatchObject({ name: "NoSVG", platform: "linux" });
    expect(bundle.settings.preferences).toMatchObject({ locale: "en" });
    expect(bundle.health.checks).toEqual([{ id: "app-data-dir", ok: true }]);
    expect(bundle.errors).toHaveLength(1);
    expect(serialized).not.toContain("private prompt");
    expect(serialized).not.toContain("private-reference");
    expect(serialized).not.toContain("secret-token");
  });

  it("redacts provider credential values from the diagnostics bundle", async () => {
    const bridge = new MockNativeBridge();
    await bridge.setProviderCredential("profile-1", "sk-super-secret-value");
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const preferences = PreferencesServiceFactory.create(persistence.preferences);

    const profile: ProviderProfileRecord = {
      id: "profile-1",
      name: "Hosted compatible",
      providerType: "openai-compatible",
      baseUrl: "https://api.example.com/v1",
      isDefault: true,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };

    const repository = {
      getProfile: () => Promise.resolve(profile),
      listProfiles: () => Promise.resolve([profile]),
      listModels: () => Promise.resolve([]),
    } as unknown as ProviderRepository;

    const runtime = PiRuntimeFactory.create({ repository, credentialPort: bridge });

    const bundle = await DiagnosticsService.collect({ bridge, preferences, providerRegistry: runtime.providerRegistry });
    const serialized = JSON.stringify(bundle);

    expect(bundle.settings.providers?.[0]).toMatchObject({ name: "Hosted compatible", credentialConfigured: true });
    expect(serialized).not.toContain("sk-super-secret-value");
  });

  it("passes the sanitized JSON to the user-selected native destination", async () => {
    const bridge = new MockNativeBridge({ nextDiagnosticsPick: { path: "/tmp/diagnostics.json" } });
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const preferences = PreferencesServiceFactory.create(persistence.preferences);

    await expect(DiagnosticsService.exportBundle({
      bridge,
      preferences,
      now: () => new Date("2026-09-07T01:02:03.000Z"),
    })).resolves.toBe("/tmp/diagnostics.json");

    expect(bridge.exportedDiagnostics).toContain('"schema": "nosvg/diagnostics"');
    expect(bridge.calls).toContain("exportDiagnostics");
  });
});
