import { describe, expect, it } from "vitest";

import { StructuredLoggerFactory } from "@/Application/Diagnostics/Models/StructuredLoggerFactory";

describe("structured diagnostics logger", () => {
  it("redacts credentials, prompts, and references before retaining an event", () => {
    const logger = StructuredLoggerFactory.create({ now: () => "2026-09-07T00:00:00.000Z" });

    logger.log("warn", "provider.failure", {
      authorization: "Bearer secret-token",
      prompt: "draw a private house",
      references: ["/private/reference.png"],
      detail: "the request used Bearer secret-token",
    });

    expect(logger.entries).toEqual([
      {
        timestamp: "2026-09-07T00:00:00.000Z",
        level: "warn",
        event: "provider.failure",
        data: {
          authorization: "[REDACTED]",
          prompt: "[REDACTED]",
          references: "[REDACTED]",
          detail: "the request used Bearer [REDACTED]",
        },
      },
    ]);

    expect(JSON.stringify(logger.entries)).not.toContain("private/reference.png");
    expect(JSON.stringify(logger.entries)).not.toContain("draw a private house");
  });

  it("keeps a bounded ring buffer and records provider events", () => {
    const logger = StructuredLoggerFactory.create({ maxEntries: 2, now: () => "now" });

    logger.log("info", "first");

    logger.record({
      type: "complete",
      requestId: "request-1",
      providerKind: "local",
      operation: "test-connection",
      durationMs: 4,
      retryCount: 0,
    });

    logger.error("third", new Error("provider failed"));

    expect(logger.entries).toHaveLength(2);
    expect(logger.entries[0]?.event).toBe("provider.complete");
    expect(logger.entries[1]?.event).toBe("third");

    expect(logger.entries[1]?.data).toMatchObject({
      error: { name: "Error", message: "provider failed" },
    });
  });
});
