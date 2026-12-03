import type { ResolvedChatModel } from "@/Application/Chat/Interfaces/ResolvedChatModel";
import type { ProviderModelRecord } from "@/Application/Persistence/Interfaces/ProviderModelRecord";
import type { PiProviderRegistry } from "@/Application/Providers/Pi/Interfaces/PiProviderRegistry";
import { PiDefaultChatModel } from "@/Application/Providers/Pi/Models/PiDefaultChatModel";
import type { PiProviderModelSummary } from "@/Application/Providers/Pi/Types/PiProviderModelSummary";
import type { PiProviderSummary } from "@/Application/Providers/Pi/Types/PiProviderSummary";

export class PiChatModelLister
{
  static async list(registry: PiProviderRegistry): Promise<readonly ResolvedChatModel[]>
  {
    const providers = await registry.listProviders();
    const models: ResolvedChatModel[] = [];

    for (const provider of providers) {
      for (const model of provider.models) {
        if (!model.enabled) {
          continue;
        }

        models.push(PiChatModelLister.toResolved(provider, model));
      }
    }

    return models;
  }

  private static toResolved(provider: PiProviderSummary, model: PiProviderModelSummary): ResolvedChatModel
  {
    return {
      profileId: provider.id,
      profileName: provider.name,
      providerKind: provider.kind,
      baseUrl: provider.baseUrl,
      modelId: model.id,
      displayName: model.name,
      record: PiChatModelLister.toRecord(provider, model),
      thinkingLevels: model.thinkingLevels,
      isDefault: PiDefaultChatModel.isDefault(provider, model),
    };
  }

  private static toRecord(provider: PiProviderSummary, model: PiProviderModelSummary): ProviderModelRecord
  {
    return {
      id: `${provider.id}:${model.id}`,
      profileId: provider.id,
      modelId: model.id,
      rawId: model.id,
      displayName: model.name,
      contextWindow: model.contextWindow,
      isDefault: model.isDefault,
      createdAt: "",
      source: "manual",
      discoveryStatus: "current",
      owner: null,
      metadata: {},
      capabilities: {
        supportsToolCalling: "yes",
        supportsImageInput: model.imageInput ? "yes" : "no",
        contextWindowTokens: model.contextWindow,
        maxOutputTokens: model.maxTokens,
        notes: [],
      },
      capabilitySource: "provider",
      reasoning: model.reasoningConfig,
      discoveredAt: null,
      lastSeenAt: null,
    };
  }
}
