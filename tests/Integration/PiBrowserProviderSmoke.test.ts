import { createModels, createProvider } from "@earendil-works/pi-ai";
import { openAICompletionsApi } from "@earendil-works/pi-ai/api/openai-completions.lazy";
import { openaiProvider } from "@earendil-works/pi-ai/providers/openai";
import { describe, expect, it } from "vitest";

const OPENAI_KEY = process.env["OPENAI_API_KEY"];
const OPENAI_MODEL = process.env["NOSVG_PI_SMOKE_OPENAI_MODEL"] ?? "gpt-4o-mini";
const LOCAL_URL = process.env["NOSVG_PI_SMOKE_LOCAL_URL"];
const LOCAL_KEY = process.env["NOSVG_PI_SMOKE_LOCAL_KEY"];
const LOCAL_MODEL = process.env["NOSVG_PI_SMOKE_LOCAL_MODEL"] ?? "llama3.1";

describe.skipIf(OPENAI_KEY === undefined)("Pi hosted provider smoke (OPENAI_API_KEY)", () => {
  it("streams a short completion through pi-ai in-process", async () => {
    const models = createModels();
    models.setProvider(openaiProvider());
    const model = models.getModel("openai", OPENAI_MODEL);

    if (model === undefined) {
      throw new Error(`openai model '${OPENAI_MODEL}' is not in the Pi catalog`);
    }

    const message = await models.completeSimple(model, {
      messages: [{ role: "user", content: "Reply with the single word: ready", timestamp: Date.now() }],
    });

    expect(message.stopReason === "stop" || message.stopReason === "length").toBe(true);
    expect(message.content.some((part) => part.type === "text")).toBe(true);
  }, 60_000);
});

describe.skipIf(LOCAL_URL === undefined)("Pi local/OpenAI-compatible endpoint smoke (NOSVG_PI_SMOKE_LOCAL_URL)", () => {
  it("streams a short completion from a local compatible server", async () => {
    if (LOCAL_URL === undefined) {
      return;
    }

    const models = createModels();

    models.setProvider(createProvider({
      id: "local-smoke",
      name: "Local smoke",
      baseUrl: LOCAL_URL,
      auth: {
        apiKey: {
          name: "Local key",
          resolve: ({ credential }) => {
            const key = credential?.type === "api_key" ? credential.key : undefined;

            return Promise.resolve({ auth: { apiKey: key ?? LOCAL_KEY ?? "unused" }, source: "smoke" });
          },
        },
      },
      models: [{
        id: LOCAL_MODEL,
        name: LOCAL_MODEL,
        api: "openai-completions",
        provider: "local-smoke",
        baseUrl: LOCAL_URL,
        reasoning: false,
        input: ["text", "image"],
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
        contextWindow: 128000,
        maxTokens: 8192,
      }],
      api: openAICompletionsApi(),
    }));

    const model = models.getModel("local-smoke", LOCAL_MODEL);

    if (model === undefined) {
      throw new Error("local smoke model was not registered");
    }

    const message = await models.completeSimple(model, {
      messages: [{ role: "user", content: "Reply with the single word: ready", timestamp: Date.now() }],
    });

    expect(message.content.some((part) => part.type === "text")).toBe(true);
  }, 60_000);
});
