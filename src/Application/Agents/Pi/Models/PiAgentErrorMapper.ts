import { PI_AUTHENTICATION_PATTERN, PI_CONFIGURATION_PATTERN, PI_CONTEXT_LENGTH_PATTERN, PI_CREDITS_PATTERN, PI_NETWORK_PATTERN, PI_RATE_LIMIT_PATTERN } from "../Config/PiErrorPatterns";
import type { PiAgentRunEvent } from "../Interfaces/PiAgentRunEvent";
import type { PiErrorClassification } from "../Types/PiErrorClassification";

export class PiAgentErrorMapper
{
  static classify(message: string): PiErrorClassification
  {
    if (PI_AUTHENTICATION_PATTERN.test(message)) {
      return { category: "authentication", retryable: false };
    }

    if (PI_CREDITS_PATTERN.test(message)) {
      return { category: "credits-exhausted", retryable: false };
    }

    if (PI_CONTEXT_LENGTH_PATTERN.test(message)) {
      return { category: "context-length-exceeded", retryable: false };
    }

    if (PI_RATE_LIMIT_PATTERN.test(message)) {
      return { category: "provider", retryable: true };
    }

    if (PI_CONFIGURATION_PATTERN.test(message)) {
      return { category: "configuration", retryable: false };
    }

    if (PI_NETWORK_PATTERN.test(message)) {
      return { category: "network", retryable: true };
    }

    return { category: "provider", retryable: true };
  }

  static toErrorEvent(error: unknown): PiAgentRunEvent
  {
    const message = error instanceof Error ? error.message : String(error);
    const classification = PiAgentErrorMapper.classify(message);

    return {
      type: "error",
      category: classification.category,
      message,
      retryable: classification.retryable,
    };
  }
}
