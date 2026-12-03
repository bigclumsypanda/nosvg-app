import { describe, expect, it } from "vitest";

import { PiAgentErrorMapper } from "@/Application/Agents/Pi/Models/PiAgentErrorMapper";
import { PiThinkingLevelMapper } from "@/Application/Agents/Pi/Models/PiThinkingLevelMapper";

describe("PiAgentErrorMapper", () => {
  it("classifies authentication failures as non-retryable", () => {
    expect(PiAgentErrorMapper.classify("401 Unauthorized: invalid api key")).toEqual({
      category: "authentication",
      retryable: false,
    });
  });

  it("classifies rate limits and network failures as retryable", () => {
    expect(PiAgentErrorMapper.classify("429 rate limit exceeded")).toMatchObject({ retryable: true });
    expect(PiAgentErrorMapper.classify("TypeError: Failed to fetch")).toEqual({ category: "network", retryable: true });
  });

  it("classifies context-length and credit failures as non-retryable", () => {
    expect(PiAgentErrorMapper.classify("This model's maximum context length is 128000 tokens")).toMatchObject({
      category: "context-length-exceeded",
      retryable: false,
    });

    expect(PiAgentErrorMapper.classify("You exceeded your current quota")).toMatchObject({ category: "credits-exhausted" });
  });

  it("wraps an unknown error into an error run event", () => {
    expect(PiAgentErrorMapper.toErrorEvent(new Error("mystery"))).toMatchObject({
      type: "error",
      category: "provider",
      message: "mystery",
    });
  });
});

describe("PiThinkingLevelMapper", () => {
  it("maps none/undefined to off and forwards supported levels", () => {
    expect(PiThinkingLevelMapper.fromReasoningEffort("none")).toBe("off");
    expect(PiThinkingLevelMapper.fromReasoningEffort(undefined)).toBe("off");
    expect(PiThinkingLevelMapper.fromReasoningEffort(null)).toBe("off");
    expect(PiThinkingLevelMapper.fromReasoningEffort("medium")).toBe("medium");
    expect(PiThinkingLevelMapper.fromReasoningEffort("xhigh")).toBe("xhigh");
    expect(PiThinkingLevelMapper.fromReasoningEffort("max")).toBe("max");
  });
});
