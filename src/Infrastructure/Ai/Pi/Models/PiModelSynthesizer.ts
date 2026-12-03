import type { Api, Model, ThinkingLevelMap } from "@earendil-works/pi-ai";

import type { ProviderProfile } from "@/Application/Ports/Interfaces/ProviderProfile";
import { PI_MODEL_THINKING_LEVELS } from "@/Application/Providers/Pi/Config/PiReasoningDefaults";
import { PiReasoningConfigFactory } from "@/Application/Providers/Pi/Models/PiReasoningConfigFactory";
import type { ProviderModelReasoning } from "@/Application/Providers/Pi/Types/ProviderModelReasoning";
import { PI_DEFAULT_MODEL_CONTEXT_WINDOW, PI_DEFAULT_MODEL_INPUT, PI_DEFAULT_MODEL_MAX_OUTPUT_TOKENS } from "../Config/PiDefaultModelMetadata";
import type { PiProviderSeed } from "../Interfaces/PiProviderSeed";

export class PiModelSynthesizer
{
  static inherit(profile: ProviderProfile, seed: PiProviderSeed, sibling: Model<Api>): Model<Api>
  {
    return {
      ...sibling,
      id: seed.modelId,
      name: seed.name ?? seed.modelId,
      provider: profile.id,
      baseUrl: profile.baseUrl,
      input: seed.imageInput === null ? sibling.input : PiModelSynthesizer.modelInput(seed.imageInput),
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
      contextWindow: seed.contextWindow ?? sibling.contextWindow,
      maxTokens: seed.maxOutputTokens ?? sibling.maxTokens,
    };
  }

  static synthesize(profile: ProviderProfile, seed: PiProviderSeed, apiName: Api): Model<Api>
  {
    const thinkingLevelMap = PiModelSynthesizer.thinkingLevelMap(seed.reasoning);
    const contextWindow = seed.contextWindow ?? PI_DEFAULT_MODEL_CONTEXT_WINDOW;

    return {
      id: seed.modelId,
      name: seed.name ?? seed.modelId,
      api: apiName,
      provider: profile.id,
      baseUrl: profile.baseUrl,
      reasoning: PiReasoningConfigFactory.isReasoning(seed.reasoning),
      input: PiModelSynthesizer.modelInput(seed.imageInput),
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
      contextWindow,
      // Never fall back to the context window: pi-ai sends this as `max_tokens` and providers reject an overstated cap.
      maxTokens: seed.maxOutputTokens ?? Math.min(contextWindow, PI_DEFAULT_MODEL_MAX_OUTPUT_TOKENS),
      ...(thinkingLevelMap === undefined ? {} : { thinkingLevelMap }),
      ...PiModelSynthesizer.reasoningCompat(apiName, seed.reasoning),
    };
  }

  // Pi's `getSupportedThinkingLevels` needs an explicit non-null map entry for `xhigh`/`max`.
  private static thinkingLevelMap(reasoning: ProviderModelReasoning): ThinkingLevelMap | undefined
  {
    if (reasoning.mode === "none") {
      return undefined;
    }

    const map: ThinkingLevelMap = {};

    for (const level of PI_MODEL_THINKING_LEVELS) {
      if (!reasoning.levels.includes(level)) {
        map[level] = null;
      } else if (level === "xhigh" || level === "max") {
        map[level] = level;
      }
    }

    return map;
  }

  private static reasoningCompat(apiName: Api, reasoning: ProviderModelReasoning): Pick<Model<Api>, "compat">
  {
    if (apiName !== "openai-completions" || reasoning.mode === "none") {
      return {};
    }

    if (reasoning.mode === "budget" && reasoning.budgetField !== null) {
      return {
        compat: {
          supportsReasoningEffort: false,
          supportsThinkingTokenBudget: true,
          thinkingTokenBudgetField: reasoning.budgetField,
        },
      };
    }

    return { compat: { supportsReasoningEffort: true } };
  }

  private static modelInput(imageInput: boolean | null): ("text" | "image")[]
  {
    if (imageInput === null) {
      return [...PI_DEFAULT_MODEL_INPUT];
    }

    return imageInput ? ["text", "image"] : ["text"];
  }
}
