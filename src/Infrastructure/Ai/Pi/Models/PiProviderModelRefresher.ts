import type { Credential } from "@earendil-works/pi-ai";

import type { ProviderModelRecord } from "@/Application/Persistence/Interfaces/ProviderModelRecord";
import type { ProviderProfileRecord } from "@/Application/Persistence/Interfaces/ProviderProfileRecord";
import type { ProviderType } from "@/Application/Persistence/Types/ProviderType";
import { PI_MODEL_LIST_CHECK_MS, PI_MODEL_LIST_MAX_AGE_MS } from "@/Application/Providers/Pi/Config/PiModelListFreshness";
import { PiLocalBackendReasoningDefaults } from "@/Application/Providers/Pi/Models/PiLocalBackendReasoningDefaults";
import { PiProviderModelInputFactory } from "@/Application/Providers/Pi/Models/PiProviderModelInputFactory";
import type { PiProviderRefreshError, PiProviderRefreshResult } from "@/Application/Providers/Pi/Types/PiProviderRefreshResult";
import { ProviderProfileMapper } from "@/Application/Providers/Profiles/ProviderProfileMapper";
import { PI_MODEL_DISCOVERY_TIMEOUT_MS } from "../Config/PiModelDiscoveryConfig";
import { PiProviderFactories } from "../Config/PiProviderFactories";
import type { PiProviderRegistryDependencies } from "../Interfaces/PiProviderRegistryDependencies";
import { PiLocalBackendDetector } from "./PiLocalBackendDetector";
import { PiModelDiscovery } from "./PiModelDiscovery";
import { PiModelsDevEnricher } from "./PiModelsDevEnricher";
import { PiProviderBuilder } from "./PiProviderBuilder";
import { PiProviderFetchFactory } from "./PiProviderFetchFactory";
import { PiProviderRegistrar } from "./PiProviderRegistrar";

export class PiProviderModelRefresher
{
  static async refresh(dependencies: PiProviderRegistryDependencies, profileId: string | undefined): Promise<PiProviderRefreshResult>
  {
    const providerIds = profileId === undefined ? await PiProviderRegistrar.listProviderIds(dependencies.repository) : [profileId];
    const errors: PiProviderRefreshError[] = [];
    const refreshedProviderIds: string[] = [];

    for (const id of providerIds) {
      try {
        await PiProviderModelRefresher.refreshProvider(dependencies, id);
        refreshedProviderIds.push(id);
      } catch (error) {
        errors.push({ providerId: id, message: error instanceof Error ? error.message : String(error) });
      }
    }

    dependencies.notifier.notify();

    return { refreshedProviderIds, errors };
  }

  static async refreshStale(dependencies: PiProviderRegistryDependencies): Promise<PiProviderRefreshResult>
  {
    const due: string[] = [];
    const now = Date.parse(dependencies.now());
    const age = (at: string | null | undefined): number => at == null ? Number.POSITIVE_INFINITY : now - Date.parse(at);

    for (const record of await dependencies.repository.listProfiles()) {
      if (!PiProviderModelRefresher.supportsDiscovery(record.providerType)) {
        continue;
      }

      const state = await dependencies.repository.getModelCacheState?.(record.id);

      if (!(age(state?.lastRefreshedAt) < PI_MODEL_LIST_MAX_AGE_MS) && !(age(state?.lastAttemptedAt) < PI_MODEL_LIST_CHECK_MS)) {
        due.push(record.id);
      }
    }

    if (due.length === 0) {
      return { refreshedProviderIds: [], errors: [] };
    }

    const results = await Promise.all(due.map((id) => PiProviderModelRefresher.refresh(dependencies, id)));

    return {
      refreshedProviderIds: results.flatMap((result) => result.refreshedProviderIds),
      errors: results.flatMap((result) => result.errors),
    };
  }

  private static async refreshProvider(dependencies: PiProviderRegistryDependencies, profileId: string): Promise<void>
  {
    const record = await dependencies.repository.getProfile(profileId);

    if (record === null) {
      return;
    }

    await dependencies.registrar.register(profileId);

    if (PiProviderModelRefresher.supportsDiscovery(record.providerType)) {
      await PiProviderModelRefresher.recorded(dependencies, record.id, () => PiProviderModelRefresher.refreshCustom(dependencies, record));

      return;
    }

    const result = await dependencies.models.refresh({ providers: [profileId] });
    const failure = result.errors.get(profileId);

    if (failure !== undefined) {
      throw failure;
    }

    await PiModelsDevEnricher.enrichManual(dependencies, record);
  }

  private static async refreshCustom(dependencies: PiProviderRegistryDependencies, record: ProviderProfileRecord): Promise<number>
  {
    const profile = ProviderProfileMapper.fromRecord(record);
    const providerFetch = PiProviderFetchFactory.create(profile, dependencies.providerHttp, "list-models");
    const fetchOption = providerFetch === undefined ? {} : { fetch: providerFetch };
    const modelsDevId = PiProviderFactories.modelsDevId(profile.baseUrl);
    const modelsDevCatalog = PiModelsDevEnricher.catalog(dependencies, modelsDevId);
    const catalogModelIds = PiProviderBuilder.catalogModelIds(profile);

    const descriptors = await PiModelDiscovery.listModels({
      baseUrl: profile.baseUrl,
      credential: await PiProviderModelRefresher.discoveryCredential(dependencies, record.id),
      signal: AbortSignal.timeout(PI_MODEL_DISCOVERY_TIMEOUT_MS),
      ...fetchOption,
    });

    const [detection, catalog, knownModelIds] = await Promise.all([
      PiLocalBackendDetector.detect({ baseUrl: profile.baseUrl, models: descriptors, ...fetchOption }),
      modelsDevCatalog,
      catalogModelIds,
    ]);

    const detected = PiLocalBackendReasoningDefaults.forBackend(detection.backend);
    const current = await dependencies.repository.listModels(record.id);
    const existingByModelId = new Map(current.map((model) => [model.modelId, model]));
    const at = dependencies.now();

    for (const descriptor of descriptors) {
      const existing = existingByModelId.get(descriptor.id);
      const enrichment = PiModelsDevEnricher.metadata(catalog, modelsDevId, knownModelIds, descriptor.id);

      await dependencies.repository.upsertModel(PiProviderModelInputFactory.discovered({
        profileId: record.id,
        modelId: descriptor.id,
        isDefault: existing?.isDefault ?? false,
        at,
        existing,
        displayName: descriptor.name,
        contextWindow: descriptor.contextWindow ?? detection.contextWindow,
        maxOutputTokens: descriptor.maxOutputTokens,
        detected,
        enrichment,
      }));
    }

    await PiProviderModelRefresher.removeDepartedModels(dependencies, current, new Set(descriptors.map((descriptor) => descriptor.id)));

    await dependencies.registrar.register(record.id);

    return descriptors.length;
  }

  private static async recorded(dependencies: PiProviderRegistryDependencies, profileId: string, discover: () => Promise<number>): Promise<void>
  {
    const at = dependencies.now();

    try {
      const count = await discover();

      await dependencies.repository.setModelCacheState?.(profileId, { status: count === 0 ? "empty" : "success", lastAttemptedAt: at, lastRefreshedAt: at, modelCount: count });
    } catch (error) {
      const previous = await dependencies.repository.getModelCacheState?.(profileId);

      await dependencies.repository.setModelCacheState?.(profileId, {
        status: "failed",
        lastAttemptedAt: at,
        lastRefreshedAt: previous?.lastRefreshedAt ?? null,
        errorMessage: error instanceof Error ? error.message : String(error),
        modelCount: previous?.modelCount ?? 0,
      });

      throw error;
    }
  }

  private static async removeDepartedModels(dependencies: PiProviderRegistryDependencies, current: readonly ProviderModelRecord[], discoveredIds: ReadonlySet<string>): Promise<void>
  {
    for (const model of current) {
      if (discoveredIds.has(model.modelId) || model.source === "manual") {
        continue;
      }

      await dependencies.repository.removeModel(model.id);
    }
  }

  private static async discoveryCredential(dependencies: PiProviderRegistryDependencies, profileId: string): Promise<Credential | undefined>
  {
    const auth = await dependencies.models.getAuth(profileId);
    const key = auth?.auth.apiKey;

    return key === undefined || key.length === 0 ? undefined : { type: "api_key", key };
  }

  static supportsDiscovery(kind: ProviderType): boolean
  {
    return kind === "openai-compatible" || kind === "local";
  }
}
