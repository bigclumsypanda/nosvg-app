import type { StreamFn } from "@earendil-works/pi-agent-core";
import { clampThinkingLevel, getSupportedThinkingLevels, type ThinkingBudgets } from "@earendil-works/pi-ai";

import type { PiModelRuntime } from "@/Application/Agents/Pi/Interfaces/PiModelRuntime";
import type { PiModel } from "@/Application/Agents/Pi/Types/PiModel";
import type { PiThinkingLevel } from "@/Application/Agents/Pi/Types/PiThinkingLevel";
import { PiReasoningConfigFactory } from "@/Application/Providers/Pi/Models/PiReasoningConfigFactory";
import type { PiModelRuntimeDependencies } from "../Interfaces/PiModelRuntimeDependencies";
import { PiProviderFetchFactory } from "./PiProviderFetchFactory";
import { PiRequestTrace } from "./PiRequestTrace";

export class PiModelRuntimeFactory
{
  static create(dependencies: PiModelRuntimeDependencies): PiModelRuntime
  {
    const { models, registrar, repository, providerHttp } = dependencies;

    const streamFn: StreamFn = (model, context, options) => {
      const profile = registrar.profile(model.provider);
      const providerFetch = profile === undefined ? undefined : PiProviderFetchFactory.create(profile, providerHttp, "generate");

      return models.streamSimple(model, context, providerFetch === undefined ? options : { ...options, fetch: providerFetch });
    };

    return {
      streamFn: import.meta.env.DEV ? PiRequestTrace.install(streamFn) : streamFn,
      resolveModel: async (profileId: string, modelId: string): Promise<PiModel | null> => {
        await registrar.register(profileId, modelId);

        return models.getModel(profileId, modelId) ?? null;
      },
      supportedThinkingLevels: (model: PiModel): readonly PiThinkingLevel[] => getSupportedThinkingLevels(model),
      clampThinkingLevel: (model: PiModel, level: PiThinkingLevel): PiThinkingLevel => clampThinkingLevel(model, level),
      thinkingBudgets: async (profileId: string, modelId: string): Promise<ThinkingBudgets | undefined> => {
        const stored = await repository.listModels(profileId);
        const record = stored.find((model) => model.modelId === modelId);

        return record === undefined ? undefined : PiReasoningConfigFactory.budgets(record.reasoning);
      },
    };
  }
}
