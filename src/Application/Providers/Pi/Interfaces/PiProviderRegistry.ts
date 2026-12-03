import type { PiModelSettings } from "../Types/PiModelSettings";
import type { PiProviderChangeListener } from "../Types/PiProviderChangeListener";
import type { PiProviderDraft } from "../Types/PiProviderDraft";
import type { PiProviderRefreshResult } from "../Types/PiProviderRefreshResult";
import type { PiProviderSummary } from "../Types/PiProviderSummary";

export interface PiProviderRegistry
{
  listProviders(): Promise<readonly PiProviderSummary[]>;
  getProvider(providerId: string): Promise<PiProviderSummary | null>;
  saveProvider(draft: PiProviderDraft): Promise<PiProviderSummary>;
  removeProvider(providerId: string): Promise<void>;
  addManualModel(providerId: string, modelId: string): Promise<PiProviderSummary>;
  removeManualModel(providerId: string, modelId: string): Promise<void>;
  updateModelSettings(providerId: string, modelId: string, settings: PiModelSettings): Promise<PiProviderSummary>;
  setModelsEnabled(providerId: string, modelIds: readonly string[], enabled: boolean): Promise<void>;
  setDefaultModel(providerId: string, modelId: string): Promise<PiProviderSummary>;
  refresh(providerId?: string): Promise<PiProviderRefreshResult>;
  refreshStale(): Promise<PiProviderRefreshResult>;
  subscribe(listener: PiProviderChangeListener): () => void;
}
