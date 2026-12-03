import { getSupportedThinkingLevels } from "@earendil-works/pi-ai";
import type { Api, Model, Models, Provider } from "@earendil-works/pi-ai";

import type { ProviderRepository } from "@/Application/Persistence/Interfaces/ProviderRepository";
import { PiReasoningConfigFactory } from "@/Application/Providers/Pi/Models/PiReasoningConfigFactory";
import type { PiAuthMethod } from "@/Application/Providers/Pi/Types/PiAuthMethod";
import type { PiProviderAuthStatus } from "@/Application/Providers/Pi/Types/PiProviderAuthStatus";
import type { PiProviderModelSummary } from "@/Application/Providers/Pi/Types/PiProviderModelSummary";
import type { PiProviderSummary } from "@/Application/Providers/Pi/Types/PiProviderSummary";
import type { ProviderModelReasoning } from "@/Application/Providers/Pi/Types/ProviderModelReasoning";
import { ProviderProfileMapper } from "@/Application/Providers/Profiles/ProviderProfileMapper";
import { PiProviderFactories } from "../Config/PiProviderFactories";

export class PiProviderSummaryBuilder
{
  static async build(input: {
    readonly models: Models;
    readonly repository: ProviderRepository;
    readonly enabledModelIds: ReadonlySet<string>;
    readonly profileId: string;
  }): Promise<PiProviderSummary | null>
  {
    const record = await input.repository.getProfile(input.profileId);

    if (record === null) {
      return null;
    }

    const profile = ProviderProfileMapper.fromRecord(record);
    const modelRecords = await input.repository.listModels(input.profileId);
    const defaultRecord = modelRecords.find((model) => model.isDefault) ?? null;
    const reasoningByModelId = new Map(modelRecords.map((model) => [model.modelId, model.reasoning]));
    const manualModelIds = new Set(modelRecords.filter((model) => model.source === "manual").map((model) => model.modelId));

    const models = PiProviderSummaryBuilder.modelSummaries({
      models: input.models,
      providerId: input.profileId,
      defaultModelId: defaultRecord?.modelId ?? null,
      reasoningByModelId,
      enabledModelIds: input.enabledModelIds,
      manualModelIds,
    });

    return {
      id: record.id,
      name: record.name,
      kind: profile.kind,
      baseUrl: profile.baseUrl,
      isDefault: record.isDefault,
      catalogManaged: PiProviderFactories.matchesBaseUrl(profile.baseUrl),
      auth: await PiProviderSummaryBuilder.authStatus(input.models, input.profileId),
      authMethods: PiProviderSummaryBuilder.methods(input.models.getProvider(input.profileId)),
      models,
      selectedModelId: defaultRecord?.modelId ?? models[0]?.id ?? null,
    };
  }

  private static modelSummaries(input: {
    readonly models: Models;
    readonly providerId: string;
    readonly defaultModelId: string | null;
    readonly reasoningByModelId: ReadonlyMap<string, ProviderModelReasoning>;
    readonly enabledModelIds: ReadonlySet<string>;
    readonly manualModelIds: ReadonlySet<string>;
  }): readonly PiProviderModelSummary[]
  {
    return input.models.getModels(input.providerId).map((model) => ({
      ...PiProviderSummaryBuilder.modelSummary(model, input.defaultModelId, input.reasoningByModelId.get(model.id) ?? PiReasoningConfigFactory.none()),
      enabled: input.enabledModelIds.has(model.id),
      manual: input.manualModelIds.has(model.id),
    }));
  }

  private static modelSummary(model: Model<Api>, defaultModelId: string | null, reasoningConfig: ProviderModelReasoning): Omit<PiProviderModelSummary, "enabled" | "manual">
  {
    return {
      id: model.id,
      name: model.name,
      providerId: model.provider,
      reasoning: model.reasoning === true,
      reasoningConfig,
      imageInput: model.input.includes("image"),
      contextWindow: model.contextWindow,
      maxTokens: model.maxTokens,
      thinkingLevels: getSupportedThinkingLevels(model),
      isDefault: model.id === defaultModelId,
    };
  }

  private static async authStatus(models: Models, providerId: string): Promise<PiProviderAuthStatus>
  {
    try {
      const check = await models.checkAuth(providerId);

      if (check === undefined) {
        return { state: "not-configured", type: null };
      }

      return {
        state: "configured",
        type: check.type,
        ...(check.source === undefined ? {} : { source: check.source }),
      };
    } catch {
      return { state: "not-configured", type: null };
    }
  }

  private static methods(provider: Provider | undefined): readonly PiAuthMethod[]
  {
    if (provider === undefined) {
      return [];
    }

    const methods: PiAuthMethod[] = [];

    if (provider.auth.apiKey !== undefined) {
      methods.push({ id: "api_key", label: provider.auth.apiKey.name, isSubscription: false });
    }

    if (provider.auth.oauth !== undefined) {
      methods.push({
        id: "oauth",
        label: provider.auth.oauth.loginLabel ?? provider.auth.oauth.name,
        isSubscription: provider.auth.oauth.isSubscription === true,
      });
    }

    return methods;
  }
}
