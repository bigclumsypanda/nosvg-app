import type { AppHealth } from "@/Application/Ports/Interfaces/AppHealth";
import type { AppMetadata } from "@/Application/Ports/Interfaces/AppMetadata";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import type { AppPreferenceValue } from "@/Application/Preferences/Interfaces/AppPreferenceValue";
import type { PreferencesService } from "@/Application/Preferences/Interfaces/PreferencesService";
import type { PiProviderRegistry } from "@/Application/Providers/Pi/Interfaces/PiProviderRegistry";

import { DIAGNOSTICS_PROVIDER_MODEL_LIMIT, DIAGNOSTICS_REDACTION, DIAGNOSTICS_SCHEMA, DIAGNOSTICS_VERSION, UNKNOWN_APP_HEALTH, UNKNOWN_APP_METADATA } from "../Config/DiagnosticsConfig";
import type { DiagnosticsBundle } from "../Interfaces/DiagnosticsBundle";
import type { DiagnosticsDependencies } from "../Interfaces/DiagnosticsDependencies";
import type { ProviderDiagnosticProvider } from "../Interfaces/ProviderDiagnosticProvider";
import type { StructuredLogEntry } from "../Interfaces/StructuredLogEntry";
import type { StructuredLogger } from "../Interfaces/StructuredLogger";
import { DiagnosticValueSanitizer } from "./DiagnosticValueSanitizer";
import { StructuredLoggerFactory } from "./StructuredLoggerFactory";

export class DiagnosticsService
{
  static async collect(dependencies: DiagnosticsDependencies): Promise<DiagnosticsBundle>
  {
    const logger = dependencies.logger ?? StructuredLoggerFactory.applicationLogger;
    const now = dependencies.now ?? (() => new Date());

    const [app, health, preferences, providers] = await Promise.all([
      DiagnosticsService.readMetadata(dependencies.bridge, logger),
      DiagnosticsService.readHealth(dependencies.bridge, logger),
      DiagnosticsService.readPreferences(dependencies.preferences, logger),
      DiagnosticsService.readProviders(dependencies.providerRegistry, logger),
    ]);

    const logs = logger.entries.map((entry) => DiagnosticValueSanitizer.sanitize(entry) as StructuredLogEntry);

    return {
      schema: DIAGNOSTICS_SCHEMA,
      version: DIAGNOSTICS_VERSION,
      generatedAt: now().toISOString(),
      app,
      platform: {
        userAgent: DiagnosticsService.browserValue("userAgent"),
        platform: DiagnosticsService.browserValue("platform"),
        timezone: DiagnosticsService.browserTimezone(),
      },
      health: DiagnosticsService.safeHealth(health),
      settings: {
        preferences,
        providers,
      },
      errors: logs.filter((entry) => entry.level === "error"),
      logs,
      redaction: DIAGNOSTICS_REDACTION,
    };
  }

  static async exportBundle(dependencies: DiagnosticsDependencies): Promise<string | null>
  {
    const bundle = await DiagnosticsService.collect(dependencies);
    const content = `${JSON.stringify(bundle, null, 2)}\n`;
    const timestamp = bundle.generatedAt.replace(/[:.]/gu, "-");
    const selected = await dependencies.bridge.exportDiagnostics(content, `nosvg-diagnostics-${timestamp}.json`);

    return selected?.path ?? null;
  }

  private static browserValue(value: "userAgent" | "platform"): string | null
  {
    if (typeof navigator === "undefined") {
      return null;
    }

    return navigator[value] || null;
  }

  private static browserTimezone(): string | null
  {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone ?? null;
    } catch {
      return null;
    }
  }

  private static endpointOrigin(value: string): string | null
  {
    try {
      return new URL(value).origin;
    } catch {
      return null;
    }
  }

  private static async readPreferences(preferences: PreferencesService, logger: StructuredLogger): Promise<AppPreferenceValue | null>
  {
    try {
      return await preferences.getStored();
    } catch (error) {
      logger.error("diagnostics.preferences_unavailable", error);

      return null;
    }
  }

  private static async readHealth(bridge: NativeBridge, logger: StructuredLogger): Promise<AppHealth>
  {
    try {
      return await bridge.getAppHealth();
    } catch (error) {
      logger.error("diagnostics.health_unavailable", error);

      return UNKNOWN_APP_HEALTH;
    }
  }

  private static async readMetadata(bridge: NativeBridge, logger: StructuredLogger): Promise<AppMetadata>
  {
    try {
      return await bridge.getAppMetadata();
    } catch (error) {
      logger.error("diagnostics.metadata_unavailable", error);

      return UNKNOWN_APP_METADATA;
    }
  }

  private static async readProviders(providerRegistry: PiProviderRegistry | undefined, logger: StructuredLogger): Promise<readonly ProviderDiagnosticProvider[]>
  {
    if (providerRegistry === undefined) {
      return [];
    }

    try {
      const providers = await providerRegistry.listProviders();

      return providers.map((provider) => ({
        id: provider.id,
        name: provider.name,
        kind: provider.kind,
        endpointOrigin: DiagnosticsService.endpointOrigin(provider.baseUrl),
        credentialConfigured: provider.auth.state === "configured",
        modelCount: provider.models.length,
        models: provider.models.slice(0, DIAGNOSTICS_PROVIDER_MODEL_LIMIT).map((model) => model.id),
      }));
    } catch (error) {
      logger.error("diagnostics.providers_unavailable", error);

      return [];
    }
  }

  private static safeHealth(health: AppHealth): DiagnosticsBundle["health"]
  {
    return {
      ok: health.ok,
      checks: health.checks.map(({ id, ok }) => ({ id, ok })),
    };
  }
}
