import type { Api, Model } from "@earendil-works/pi-ai";

import type { PiProviderRegistry } from "@/Application/Providers/Pi/Interfaces/PiProviderRegistry";
import { PiProviderModelInputFactory } from "@/Application/Providers/Pi/Models/PiProviderModelInputFactory";
import type { PiModelSettings } from "@/Application/Providers/Pi/Types/PiModelSettings";
import type { PiProviderDraft } from "@/Application/Providers/Pi/Types/PiProviderDraft";
import type { PiProviderRefreshResult } from "@/Application/Providers/Pi/Types/PiProviderRefreshResult";
import type { PiProviderSummary } from "@/Application/Providers/Pi/Types/PiProviderSummary";
import { ProviderProfileMapper } from "@/Application/Providers/Profiles/ProviderProfileMapper";
import type { PiProviderRegistryDependencies } from "../Interfaces/PiProviderRegistryDependencies";
import { PiModelsDevEnricher } from "./PiModelsDevEnricher";
import { PiProviderModelRefresher } from "./PiProviderModelRefresher";
import { PiProviderSummaryBuilder } from "./PiProviderSummaryBuilder";

export class PiProviderRegistryFactory
{
  static create(dependencies: PiProviderRegistryDependencies): PiProviderRegistry
  {
    return {
      listProviders: (): Promise<readonly PiProviderSummary[]> => PiProviderRegistryFactory.listProviders(dependencies),
      getProvider: (profileId: string): Promise<PiProviderSummary | null> => PiProviderRegistryFactory.summary(dependencies, profileId),
      saveProvider: (draft: PiProviderDraft): Promise<PiProviderSummary> => PiProviderRegistryFactory.saveProvider(dependencies, draft),
      removeProvider: (profileId: string): Promise<void> => PiProviderRegistryFactory.removeProvider(dependencies, profileId),
      addManualModel: (profileId: string, modelId: string): Promise<PiProviderSummary> => PiProviderRegistryFactory.addManualModel(dependencies, profileId, modelId),
      removeManualModel: (profileId: string, modelId: string): Promise<void> => PiProviderRegistryFactory.removeManualModel(dependencies, profileId, modelId),
      updateModelSettings: (profileId: string, modelId: string, settings: PiModelSettings): Promise<PiProviderSummary> =>
        PiProviderRegistryFactory.updateModelSettings(dependencies, profileId, modelId, settings),
      setModelsEnabled: (profileId: string, modelIds: readonly string[], enabled: boolean): Promise<void> => PiProviderRegistryFactory.setModelsEnabled(dependencies, profileId, modelIds, enabled),
      setDefaultModel: (profileId: string, modelId: string): Promise<PiProviderSummary> => PiProviderRegistryFactory.setDefaultModel(dependencies, profileId, modelId),
      refresh: (profileId?: string): Promise<PiProviderRefreshResult> => PiProviderModelRefresher.refresh(dependencies, profileId),
      refreshStale: (): Promise<PiProviderRefreshResult> => PiProviderModelRefresher.refreshStale(dependencies),
      subscribe: (listener) => dependencies.notifier.subscribe(listener),
    };
  }

  private static async listProviders(dependencies: PiProviderRegistryDependencies): Promise<readonly PiProviderSummary[]>
  {
    const records = await dependencies.repository.listProfiles();
    const summaries: PiProviderSummary[] = [];

    for (const record of records) {
      const provider = await PiProviderRegistryFactory.summary(dependencies, record.id);

      if (provider !== null) {
        summaries.push(provider);
      }
    }

    return summaries;
  }

  private static async summary(dependencies: PiProviderRegistryDependencies, profileId: string): Promise<PiProviderSummary | null>
  {
    await dependencies.registrar.register(profileId);

    return PiProviderSummaryBuilder.build({
      models: dependencies.models,
      repository: dependencies.repository,
      enabledModelIds: await dependencies.visibility.enabledModelIds(profileId),
      profileId,
    });
  }

  private static async requireSummary(dependencies: PiProviderRegistryDependencies, profileId: string): Promise<PiProviderSummary>
  {
    const result = await PiProviderRegistryFactory.summary(dependencies, profileId);

    if (result === null) {
      throw new Error(`provider profile '${profileId}' does not exist`);
    }

    return result;
  }

  private static async saveProvider(dependencies: PiProviderRegistryDependencies, draft: PiProviderDraft): Promise<PiProviderSummary>
  {
    const profileId = draft.id ?? crypto.randomUUID();
    const existing = await dependencies.repository.getProfile(profileId);
    const isDefault = existing?.isDefault ?? (await dependencies.repository.listProfiles()).length === 0;
    const input = ProviderProfileMapper.input({ name: draft.name, kind: draft.kind, baseUrl: draft.baseUrl, isDefault }, profileId, existing, dependencies.now());

    await dependencies.repository.upsertProfile(input);
    dependencies.notifier.notify();

    return PiProviderRegistryFactory.requireSummary(dependencies, profileId);
  }

  private static async removeProvider(dependencies: PiProviderRegistryDependencies, profileId: string): Promise<void>
  {
    await dependencies.repository.removeProfile(profileId);
    dependencies.models.deleteProvider(profileId);
    await dependencies.visibility.forgetProvider(profileId);
    dependencies.notifier.notify();
  }

  private static async addManualModel(dependencies: PiProviderRegistryDependencies, profileId: string, modelId: string): Promise<PiProviderSummary>
  {
    await PiProviderRegistryFactory.persistModel(dependencies, profileId, modelId, false);
    const record = await dependencies.repository.getProfile(profileId);

    if (record !== null && !PiProviderModelRefresher.supportsDiscovery(record.providerType)) {
      await PiModelsDevEnricher.enrichManual(dependencies, record);
    }

    dependencies.notifier.notify();

    return PiProviderRegistryFactory.requireSummary(dependencies, profileId);
  }

  private static async removeManualModel(dependencies: PiProviderRegistryDependencies, profileId: string, modelId: string): Promise<void>
  {
    const stored = await dependencies.repository.listModels(profileId);
    const row = stored.find((model) => model.modelId === modelId && model.source === "manual");

    if (row === undefined) {
      return;
    }

    const latest = stored.filter((model) => model.source === "discovered").reduce<string | null>(
      (at, model) => model.lastSeenAt !== null && (at === null || model.lastSeenAt > at) ? model.lastSeenAt : at,
      null,
    );

    await dependencies.repository.removeModel(row.id);

    if (latest !== null && row.lastSeenAt === latest) {
      await dependencies.repository.upsertModel({ ...row, source: "discovered" });
    }

    await dependencies.registrar.register(profileId);
    dependencies.notifier.notify();
  }

  private static async updateModelSettings(dependencies: PiProviderRegistryDependencies, profileId: string, modelId: string, settings: PiModelSettings): Promise<PiProviderSummary>
  {
    const record = await dependencies.repository.getProfile(profileId);

    if (record === null) {
      throw new Error(`provider profile '${profileId}' does not exist`);
    }

    if (!PiProviderModelRefresher.supportsDiscovery(record.providerType)) {
      throw new Error("model limits and reasoning can only be edited for custom or local providers");
    }

    const current = await dependencies.repository.listModels(profileId);
    const existing = current.find((model) => model.modelId === modelId);

    await dependencies.repository.upsertModel(PiProviderModelInputFactory.settings({
      profileId,
      modelId,
      at: dependencies.now(),
      existing,
      settings,
    }));

    dependencies.notifier.notify();

    return PiProviderRegistryFactory.requireSummary(dependencies, profileId);
  }

  private static async setModelsEnabled(dependencies: PiProviderRegistryDependencies, profileId: string, modelIds: readonly string[], enabled: boolean): Promise<void>
  {
    await dependencies.visibility.setEnabled(profileId, modelIds, enabled);
    dependencies.notifier.notify();
  }

  private static async setDefaultModel(dependencies: PiProviderRegistryDependencies, profileId: string, modelId: string): Promise<PiProviderSummary>
  {
    await PiProviderRegistryFactory.persistModel(dependencies, profileId, modelId, true);
    await dependencies.repository.setDefaultProfile(profileId, dependencies.now());
    dependencies.notifier.notify();

    return PiProviderRegistryFactory.requireSummary(dependencies, profileId);
  }

  private static async persistModel(dependencies: PiProviderRegistryDependencies, profileId: string, modelId: string, makeDefault: boolean): Promise<void>
  {
    await dependencies.registrar.register(profileId, modelId);
    const model = dependencies.models.getModel(profileId, modelId);
    const stored = await dependencies.repository.listModels(profileId);
    const existing = stored.find((row) => row.modelId === modelId);

    if (existing !== undefined && makeDefault) {
      await dependencies.repository.setDefaultModel(existing.id);

      return;
    }

    const isDefault = makeDefault || existing?.isDefault === true || stored.length === 0;
    const input = PiProviderRegistryFactory.modelInput(profileId, modelId, model, isDefault, dependencies.now());

    await dependencies.repository.upsertModel(
      existing === undefined ? input : {
        ...input,
        displayName: existing.displayName,
        owner: existing.owner,
        metadata: existing.metadata,
        reasoning: existing.reasoning,
        discoveredAt: existing.discoveredAt,
        lastSeenAt: existing.lastSeenAt,
      },
    );

    if (makeDefault) {
      await dependencies.repository.setDefaultModel(`${profileId}:${modelId}`);
    }
  }

  private static modelInput(profileId: string, modelId: string, model: Model<Api> | undefined, isDefault: boolean, at: string): ReturnType<typeof PiProviderModelInputFactory.manual>
  {
    return PiProviderModelInputFactory.manual({
      profileId,
      modelId,
      isDefault,
      at,
      imageInput: model === undefined ? null : model.input.includes("image"),
      contextWindow: model?.contextWindow ?? null,
      maxTokens: model?.maxTokens ?? null,
    });
  }
}
