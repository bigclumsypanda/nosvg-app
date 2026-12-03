import type { StreamFn } from "@earendil-works/pi-agent-core";
import { createModels, normalizeContext } from "@earendil-works/pi-ai";
import { fauxAssistantMessage, fauxProvider } from "@earendil-works/pi-ai/providers/faux";
import { describe, expect, it } from "vitest";

import { PiRequestTrace } from "@/Infrastructure/Ai/Pi/Models/PiRequestTrace";

const CONTEXT = normalizeContext({
  systemPrompt: "ignored by the replacement payload",
  messages: [],
  tools: [],
});

describe("PiRequestTrace", () => {
  it("compares nested Pi payloads and resets the cache baseline when the model changes", async () => {
    const faux = fauxProvider({ models: [{ id: "faux-model", reasoning: false, input: ["text"] }] });
    const models = createModels();
    models.setProvider(faux.provider);

    faux.setResponses([
      fauxAssistantMessage("first"),
      fauxAssistantMessage("second"),
      fauxAssistantMessage("third"),
    ]);

    const sourceModel = faux.getModel();

    const source: StreamFn = async (_model, context, options) => {
      await options?.onPayload?.({}, sourceModel);

      return models.streamSimple(sourceModel, context, { ...options, onPayload: undefined });
    };

    const stream = PiRequestTrace.install(source);

    const nestedPayload = {
      context: {
        systemPrompt: "stable system",
        messages: [{ role: "user", content: "hello" }],
        tools: [{ name: "read_layer" }],
      },
    };

    const options = { sessionId: "chat-1", onPayload: () => nestedPayload };

    await (await stream(sourceModel, CONTEXT, options)).result();
    await (await stream(sourceModel, CONTEXT, options)).result();
    await (await stream({ ...sourceModel, id: "other-model" }, CONTEXT, options)).result();

    const trace = (globalThis as typeof globalThis & { readonly __nosvgLlmTrace?: unknown }).__nosvgLlmTrace;

    expect(trace).toBeInstanceOf(PiRequestTrace);

    if (!(trace instanceof PiRequestTrace)) {
      throw new Error("request trace was not installed");
    }

    const entries = trace.list();

    expect(entries[0]).toMatchObject({ messageCount: 1, toolCount: 1, stableHead: false });
    expect(entries[0]?.systemChars).toBeGreaterThan(0);
    expect(entries[1]).toMatchObject({ messageCount: 1, toolCount: 1, stableHead: true, sharedMessages: 1 });
    expect(entries[2]).toMatchObject({ model: "other-model", stableHead: false, sharedMessages: 0 });
    expect(entries[0]).toMatchObject({ responseTextChars: "first".length, responsePreview: "first", responseToolCalls: [] });
  });
});
