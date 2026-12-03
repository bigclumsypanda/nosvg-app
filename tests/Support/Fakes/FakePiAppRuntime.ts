import type { ProviderKind } from "@/Application/Ports/Types/ProviderKind";
import type { PiAppRuntime } from "@/Application/Providers/Pi/Interfaces/PiAppRuntime";
import { PiReasoningConfigFactory } from "@/Application/Providers/Pi/Models/PiReasoningConfigFactory";
import type { PiProviderModelSummary } from "@/Application/Providers/Pi/Types/PiProviderModelSummary";
import type { PiProviderSummary } from "@/Application/Providers/Pi/Types/PiProviderSummary";

import { FakePiAuthPort } from "./FakePiAuthPort";
import { FakePiModelRuntime } from "./FakePiModelRuntime";
import { FakePiProviderRegistry } from "./FakePiProviderRegistry";

export function piProviderSummary(options: {
  readonly id?: string;
  readonly name?: string;
  readonly kind?: ProviderKind;
  readonly baseUrl?: string;
  readonly modelId?: string;
  readonly authState?: "configured" | "not-configured";
  readonly catalogManaged?: boolean;
} = {}): PiProviderSummary
{
  const id = options.id ?? "profile-1";
  const modelId = options.modelId ?? "model-1";

  const model: PiProviderModelSummary = {
    id: modelId,
    name: modelId,
    providerId: id,
    reasoning: true,
    reasoningConfig: PiReasoningConfigFactory.none(),
    imageInput: true,
    contextWindow: 128000,
    maxTokens: 8192,
    thinkingLevels: ["off", "low", "high"],
    isDefault: true,
    enabled: true,
    manual: false,
  };

  return {
    id,
    name: options.name ?? "Test provider",
    kind: options.kind ?? "openai-compatible",
    baseUrl: options.baseUrl ?? "https://api.openai.com/v1",
    isDefault: true,
    catalogManaged: options.catalogManaged ?? false,
    auth: { state: options.authState ?? "configured", type: "api_key", source: "stored credential" },
    authMethods: [{ id: "api_key", label: "Test provider API key", isSubscription: false }],
    models: [model],
    selectedModelId: modelId,
  };
}

export function fakePiAppRuntime(providers: readonly PiProviderSummary[] = [piProviderSummary()]): PiAppRuntime
{
  return {
    modelRuntime: new FakePiModelRuntime(),
    providerRegistry: new FakePiProviderRegistry(providers),
    authPort: new FakePiAuthPort(),
  };
}
