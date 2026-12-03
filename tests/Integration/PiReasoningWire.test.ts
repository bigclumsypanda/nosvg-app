import { createModels, type ThinkingBudgets, type ThinkingLevel } from "@earendil-works/pi-ai";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ProviderProfile } from "@/Application/Ports/Interfaces/ProviderProfile";
import { PiReasoningConfigFactory } from "@/Application/Providers/Pi/Models/PiReasoningConfigFactory";
import type { ProviderModelReasoning } from "@/Application/Providers/Pi/Types/ProviderModelReasoning";
import { PiProviderBuilder } from "@/Infrastructure/Ai/Pi/Models/PiProviderBuilder";

const PROFILE: ProviderProfile = {
  id: "profile-local",
  name: "llama.cpp",
  kind: "local",
  baseUrl: "http://127.0.0.1:8000/v1",
};

const COMPLETION_STREAM = [
  'data: {"id":"1","object":"chat.completion.chunk","created":0,"model":"m","choices":[{"index":0,"delta":{"role":"assistant","content":"hi"},"finish_reason":null}]}',
  "",
  'data: {"id":"1","object":"chat.completion.chunk","created":0,"model":"m","choices":[{"index":0,"delta":{},"finish_reason":"stop"}]}',
  "",
  "data: [DONE]",
  "",
].join("\n");

async function captureRequest(
  reasoning: ProviderModelReasoning,
  options: { readonly reasoning?: ThinkingLevel; readonly thinkingBudgets?: ThinkingBudgets } = {},
): Promise<Readonly<Record<string, unknown>>>
{
  let body: Readonly<Record<string, unknown>> = {};

  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>().mockImplementation((_input, init) => {
      if (typeof init?.body === "string") {
        body = JSON.parse(init.body) as Readonly<Record<string, unknown>>;
      }

      return Promise.resolve(new Response(COMPLETION_STREAM, { status: 200, headers: { "content-type": "text/event-stream" } }));
    }),
  );

  const provider = await PiProviderBuilder.build(PROFILE, [{
    modelId: "m",
    name: null,
    contextWindow: 32768,
    maxOutputTokens: 32768,
    reasoning,
    imageInput: false,
  }]);

  const models = createModels();
  models.setProvider(provider);
  const model = models.getModel(PROFILE.id, "m");

  if (model === undefined) {
    throw new Error("expected the synthesized model");
  }

  await models.completeSimple(model, { messages: [{ role: "user", content: "hi", timestamp: 0 }] }, {
    ...(options.reasoning === undefined ? {} : { reasoning: options.reasoning }),
    ...(options.thinkingBudgets === undefined ? {} : { thinkingBudgets: options.thinkingBudgets }),
  });

  return body;
}

describe("Pi reasoning wire behavior for custom models", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends llama.cpp's thinking_budget_tokens for a budget model", async () => {
    const body = await captureRequest(PiReasoningConfigFactory.budget("thinking_budget_tokens"), { reasoning: "medium" });

    expect(body["thinking_budget_tokens"]).toBe(8192);
  });

  it("sends Qwen/SGLang thinking_budget for a budget model", async () => {
    const body = await captureRequest(PiReasoningConfigFactory.budget("thinking_budget"), { reasoning: "low" });

    expect(body["thinking_budget"]).toBe(2048);
  });

  it("sends vLLM thinking_token_budget for a budget model", async () => {
    const body = await captureRequest(PiReasoningConfigFactory.budget("thinking_token_budget"), { reasoning: "high" });

    expect(body["thinking_token_budget"]).toBe(16384);
  });

  it("changes the budget between requests without rebuilding the provider", async () => {
    const reasoning = PiReasoningConfigFactory.budget("thinking_budget_tokens");
    const low = await captureRequest(reasoning, { reasoning: "low" });
    const high = await captureRequest(reasoning, { reasoning: "high" });

    expect(low["thinking_budget_tokens"]).toBe(2048);
    expect(high["thinking_budget_tokens"]).toBe(16384);
  });

  it("omits the budget field for the off effort", async () => {
    const body = await captureRequest(PiReasoningConfigFactory.budget("thinking_budget_tokens"));

    expect(body["thinking_budget_tokens"]).toBeUndefined();
  });

  it("applies an explicit budget override", async () => {
    const body = await captureRequest(PiReasoningConfigFactory.budget("thinking_budget_tokens"), {
      reasoning: "medium",
      thinkingBudgets: { medium: 1234 },
    });

    expect(body["thinking_budget_tokens"]).toBe(1234);
  });

  it("sends provider-native reasoning_effort for an effort model", async () => {
    const body = await captureRequest(PiReasoningConfigFactory.effort(), { reasoning: "medium" });

    expect(body["reasoning_effort"]).toBe("medium");
    expect(body["thinking_budget_tokens"]).toBeUndefined();
  });

  it("sends no reasoning controls for a model without reasoning capability", async () => {
    const body = await captureRequest(PiReasoningConfigFactory.none(), { reasoning: "medium" });

    expect(body["reasoning_effort"]).toBeUndefined();
    expect(body["thinking_budget_tokens"]).toBeUndefined();
  });
});
