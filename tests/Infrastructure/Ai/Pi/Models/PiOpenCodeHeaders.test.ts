import type { AssistantMessageEventStream, Provider, StreamOptions } from "@earendil-works/pi-ai";
import { describe, expect, it } from "vitest";

import { PiProviderFactories } from "@/Infrastructure/Ai/Pi/Config/PiProviderFactories";
import { PiOpenCodeHeaders } from "@/Infrastructure/Ai/Pi/Models/PiOpenCodeHeaders";

const SESSION_HEADER = "x-opencode-session";

type RecordingProvider = {
  readonly stream: (model: unknown, context: unknown, options?: StreamOptions) => AssistantMessageEventStream;
  readonly streamSimple: (model: unknown, context: unknown, options?: StreamOptions) => AssistantMessageEventStream;
};

function recordingProvider(capture: (options: StreamOptions | undefined) => void): RecordingProvider
{
  const stream = (_model: unknown, _context: unknown, options?: StreamOptions): AssistantMessageEventStream => {
    capture(options);

    return {} as AssistantMessageEventStream;
  };

  return { stream, streamSimple: stream };
}

function wrap(capture: (options: StreamOptions | undefined) => void): RecordingProvider
{
  return PiOpenCodeHeaders.wrap(recordingProvider(capture) as unknown as Provider, SESSION_HEADER) as unknown as RecordingProvider;
}

describe("PiOpenCodeHeaders", () => {
  it("maps the session id to OpenCode's routing header", () => {
    let captured: StreamOptions | undefined;

    wrap((options) => {
      captured = options;
    }).streamSimple({}, { messages: [] }, { sessionId: "chat-1" });

    expect(captured?.headers).toEqual({ [SESSION_HEADER]: "chat-1" });
  });

  it("preserves a caller-provided session header case-insensitively", () => {
    let captured: StreamOptions | undefined;

    wrap((options) => {
      captured = options;
    }).streamSimple({}, { messages: [] }, { sessionId: "generated", headers: { "X-OpenCode-Session": "caller" } });

    expect(captured?.headers).toEqual({ "X-OpenCode-Session": "caller" });
  });

  it("does not fabricate a session header without a session id", () => {
    let captured: StreamOptions | undefined;

    wrap((options) => {
      captured = options;
    }).streamSimple({}, { messages: [] });

    expect(captured?.headers).toBeUndefined();
  });

  it("exposes the documented session header only for matched hosts", () => {
    expect(PiProviderFactories.sessionHeader("https://opencode.ai/zen/go/v1/")).toBe(SESSION_HEADER);
    expect(PiProviderFactories.sessionHeader("https://api.openai.com/v1")).toBeUndefined();
  });
});
