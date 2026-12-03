import type { PiProviderRegistry } from "@/Application/Providers/Pi/Interfaces/PiProviderRegistry";
import type { PiModelSettings } from "@/Application/Providers/Pi/Types/PiModelSettings";
import type { PiProviderChangeListener } from "@/Application/Providers/Pi/Types/PiProviderChangeListener";
import type { PiProviderDraft } from "@/Application/Providers/Pi/Types/PiProviderDraft";
import type { PiProviderRefreshResult } from "@/Application/Providers/Pi/Types/PiProviderRefreshResult";
import type { PiProviderSummary } from "@/Application/Providers/Pi/Types/PiProviderSummary";

export class FakePiProviderRegistry implements PiProviderRegistry
{
  providers: readonly PiProviderSummary[];
  private readonly listeners = new Set<PiProviderChangeListener>();

  constructor(providers: readonly PiProviderSummary[] = [])
  {
    this.providers = providers;
  }

  listProviders(): Promise<readonly PiProviderSummary[]>
  {
    return Promise.resolve(this.providers);
  }

  getProvider(providerId: string): Promise<PiProviderSummary | null>
  {
    return Promise.resolve(this.providers.find((provider) => provider.id === providerId) ?? null);
  }

  saveProvider(draft: PiProviderDraft): Promise<PiProviderSummary>
  {
    return Promise.reject(new Error(`saveProvider is not stubbed (${draft.name})`));
  }

  removeProvider(providerId: string): Promise<void>
  {
    this.providers = this.providers.filter((provider) => provider.id !== providerId);

    return Promise.resolve();
  }

  addManualModel(providerId: string, modelId: string): Promise<PiProviderSummary>
  {
    return Promise.reject(new Error(`addManualModel is not stubbed (${providerId}/${modelId})`));
  }

  updateModelSettings(providerId: string, modelId: string, settings: PiModelSettings): Promise<PiProviderSummary>
  {
    return Promise.reject(new Error(`updateModelSettings is not stubbed (${providerId}/${modelId}/${JSON.stringify(settings)})`));
  }

  setModelsEnabled(providerId: string, modelIds: readonly string[], enabled: boolean): Promise<void>
  {
    this.providers = this.providers.map((provider) => {
      if (provider.id !== providerId) {
        return provider;
      }

      return { ...provider, models: provider.models.map((model) => (modelIds.includes(model.id) ? { ...model, enabled } : model)) };
    });

    this.notify();

    return Promise.resolve();
  }

  setDefaultModel(providerId: string, modelId: string): Promise<PiProviderSummary>
  {
    this.providers = this.providers.map((provider) => ({
      ...provider,
      isDefault: provider.id === providerId,
      models: provider.id === providerId ? provider.models.map((model) => ({ ...model, isDefault: model.id === modelId })) : provider.models,
    }));

    this.notify();
    const updated = this.providers.find((provider) => provider.id === providerId);

    return updated === undefined ? Promise.reject(new Error(`unknown provider ${providerId}`)) : Promise.resolve(updated);
  }

  refresh(providerId?: string): Promise<PiProviderRefreshResult>
  {
    return Promise.resolve({
      refreshedProviderIds: providerId === undefined ? [] : [providerId],
      errors: [],
    });
  }

  removeManualModel(): Promise<void>
  {
    return Promise.resolve();
  }

  refreshStale(): Promise<PiProviderRefreshResult>
  {
    return Promise.resolve({ refreshedProviderIds: [], errors: [] });
  }

  subscribe(listener: PiProviderChangeListener): () => void
  {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  notify(): void
  {
    for (const listener of this.listeners) {
      listener();
    }
  }
}
