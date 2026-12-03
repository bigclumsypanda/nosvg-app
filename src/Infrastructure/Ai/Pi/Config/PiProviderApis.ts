import type { Api, ProviderStreams } from "@earendil-works/pi-ai";
import { anthropicMessagesApi } from "@earendil-works/pi-ai/api/anthropic-messages.lazy";
import { googleGenerativeAIApi } from "@earendil-works/pi-ai/api/google-generative-ai.lazy";
import { openAICodexResponsesApi } from "@earendil-works/pi-ai/api/openai-codex-responses.lazy";
import { openAICompletionsApi } from "@earendil-works/pi-ai/api/openai-completions.lazy";
import { openAIResponsesApi } from "@earendil-works/pi-ai/api/openai-responses.lazy";

import type { ProviderKind } from "@/Application/Ports/Types/ProviderKind";

export class PiProviderApis
{
  static streams(kind: ProviderKind): ProviderStreams
  {
    switch (kind) {
      case "openai":
        return openAIResponsesApi();

      case "anthropic":
        return anthropicMessagesApi();

      case "google":
        return googleGenerativeAIApi();

      case "codex":
        return openAICodexResponsesApi();

      case "openai-compatible":
      case "local":
        return openAICompletionsApi();
    }
  }

  static apiName(kind: ProviderKind): Api
  {
    switch (kind) {
      case "openai":
        return "openai-responses";

      case "anthropic":
        return "anthropic-messages";

      case "google":
        return "google-generative-ai";

      case "codex":
        return "openai-codex-responses";

      case "openai-compatible":
      case "local":
        return "openai-completions";
    }
  }
}
