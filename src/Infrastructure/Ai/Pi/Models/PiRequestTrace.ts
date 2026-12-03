import type { StreamFn } from "@earendil-works/pi-agent-core";
import type { AssistantMessage, AssistantMessageEventStream, SimpleStreamOptions } from "@earendil-works/pi-ai";

import {
  PI_REQUEST_TRACE_CAPACITY,
  PI_REQUEST_TRACE_CONVERSATION_KEYS,
  PI_REQUEST_TRACE_GLOBAL,
  PI_REQUEST_TRACE_LOG_TAG,
  PI_REQUEST_TRACE_PREVIEW_CHARS,
  PI_REQUEST_TRACE_SYSTEM_KEYS,
} from "../Config/PiRequestTraceConfig";
import type { PiRequestTraceEntry } from "../Interfaces/PiRequestTraceEntry";

export class PiRequestTrace
{
  private readonly entries: PiRequestTraceEntry[] = [];
  private readonly lastBySession = new Map<string, { head: string; items: readonly string[]; entry: PiRequestTraceEntry }>();
  private nextIndex = 0;

  static install(streamFn: StreamFn): StreamFn
  {
    const trace = new PiRequestTrace();
    Reflect.set(globalThis, PI_REQUEST_TRACE_GLOBAL, trace);

    return trace.wrap(streamFn);
  }

  list(): readonly PiRequestTraceEntry[]
  {
    return this.entries;
  }

  clear(): void
  {
    this.entries.length = 0;
    this.lastBySession.clear();
  }

  totals(): Record<string, number>
  {
    const totals = { requests: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, hitRatio: 0 };

    for (const entry of this.entries) {
      totals.requests += 1;
      totals.input += entry.inputTokens;
      totals.output += entry.outputTokens;
      totals.cacheRead += entry.cacheReadTokens;
      totals.cacheWrite += entry.cacheWriteTokens;
    }

    const prompt = totals.input + totals.cacheRead + totals.cacheWrite;
    totals.hitRatio = prompt === 0 ? 0 : Number((totals.cacheRead / prompt).toFixed(3));

    return totals;
  }

  private wrap(streamFn: StreamFn): StreamFn
  {
    return async (model, context, options) => {
      const startedAt = Date.now();
      let entry: PiRequestTraceEntry | null = null;
      const onPayload = options?.onPayload;

      const traced: SimpleStreamOptions = {
        ...options,
        onPayload: async (payload, payloadModel) => {
          const replaced = await onPayload?.(payload, payloadModel);
          entry = this.record(replaced ?? payload, { sessionId: options?.sessionId ?? null, model: model.id, api: model.api });

          return replaced;
        },
      };

      const stream: AssistantMessageEventStream = await streamFn(model, context, traced);

      void stream.result().then((message) => {
        if (entry !== null) {
          PiRequestTrace.complete(entry, message, Date.now() - startedAt);
        }
      });

      return stream;
    };
  }

  private record(payload: unknown, meta: { sessionId: string | null; model: string; api: string }): PiRequestTraceEntry
  {
    const shape = PiRequestTrace.shape(payload);
    const previous = meta.sessionId === null ? undefined : this.lastBySession.get(meta.sessionId);
    const cacheHead = `${meta.api}\n${meta.model}\n${shape.head}`;
    const stableHead = previous !== undefined && previous.head === cacheHead;
    const sharedMessages = stableHead ? PiRequestTrace.sharedCount(previous.items, shape.items) : 0;
    const sharedPrefixChars = stableHead ? shape.head.length + shape.items.slice(0, sharedMessages).reduce((total, item) => total + item.length, 0) : 0;
    const serialized = JSON.stringify(payload);

    const entry: PiRequestTraceEntry = {
      index: this.nextIndex,
      at: new Date().toISOString(),
      sessionId: meta.sessionId,
      model: meta.model,
      api: meta.api,
      payloadChars: serialized.length,
      systemChars: shape.systemChars,
      toolsChars: shape.toolsChars,
      toolCount: shape.toolCount,
      messageCount: shape.items.length,
      stableHead,
      toolsHash: PiRequestTrace.hash(shape.toolsText),
      systemHash: PiRequestTrace.hash(shape.systemText),
      sharedMessages,
      sharedPrefixChars,
      sharedPrefixRatio: Number((sharedPrefixChars / Math.max(1, serialized.length)).toFixed(3)),
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      cacheHitRatio: 0,
      stopReason: "pending",
      durationMs: 0,
      errorMessage: null,
      responseTextChars: 0,
      responseThinkingChars: 0,
      responseToolCalls: [],
      responsePreview: "",
      payload: serialized,
    };

    this.nextIndex += 1;

    if (previous !== undefined) {
      previous.entry.payload = null;
    }

    if (meta.sessionId !== null) {
      this.lastBySession.set(meta.sessionId, { head: cacheHead, items: shape.items, entry });
    }

    this.entries.push(entry);

    if (this.entries.length > PI_REQUEST_TRACE_CAPACITY) {
      this.entries.shift();
    }

    return entry;
  }

  private static complete(entry: PiRequestTraceEntry, message: AssistantMessage, durationMs: number): void
  {
    const usage = message.usage;
    const prompt = usage.input + usage.cacheRead + usage.cacheWrite;
    entry.inputTokens = usage.input;
    entry.outputTokens = usage.output;
    entry.cacheReadTokens = usage.cacheRead;
    entry.cacheWriteTokens = usage.cacheWrite;
    entry.cacheHitRatio = prompt === 0 ? 0 : Number((usage.cacheRead / prompt).toFixed(3));
    entry.stopReason = message.stopReason;
    entry.durationMs = durationMs;
    entry.errorMessage = message.errorMessage ?? null;
    PiRequestTrace.describeResponse(entry, message);

    console.debug(
      `${PI_REQUEST_TRACE_LOG_TAG} #${entry.index} ${entry.model} msgs=${entry.messageCount} shared=${entry.sharedMessages} head=${entry.stableHead ? "same" : "CHANGED"} `
        + `prefix=${entry.sharedPrefixRatio} in=${usage.input} cached=${usage.cacheRead} write=${usage.cacheWrite} out=${usage.output} hit=${entry.cacheHitRatio} stop=${entry.stopReason} `
        + `text=${entry.responseTextChars} thinking=${entry.responseThinkingChars} tools=[${entry.responseToolCalls.join(",")}]`,
    );
  }

  private static describeResponse(entry: PiRequestTraceEntry, message: AssistantMessage): void
  {
    let text = "";

    for (const part of message.content) {
      switch (part.type) {
        case "text":
          text += part.text;
          break;

        case "thinking":
          entry.responseThinkingChars += part.thinking.length;
          break;

        case "toolCall":
          entry.responseToolCalls = [...entry.responseToolCalls, part.name];
          break;

        default:
          break;
      }
    }

    entry.responseTextChars = text.length;
    entry.responsePreview = text.slice(0, PI_REQUEST_TRACE_PREVIEW_CHARS);
  }

  private static shape(payload: unknown): { head: string; items: readonly string[]; systemText: string; toolsText: string; systemChars: number; toolsChars: number; toolCount: number }
  {
    const record = typeof payload === "object" && payload !== null ? payload as Record<string, unknown> : {};
    const nestedContext = typeof record["context"] === "object" && record["context"] !== null ? record["context"] as Record<string, unknown> : null;
    const prompt = nestedContext ?? record;
    const conversationKey = PI_REQUEST_TRACE_CONVERSATION_KEYS.find((key) => Array.isArray(prompt[key]));
    const rawItems = conversationKey === undefined ? [] : prompt[conversationKey] as readonly unknown[];
    const items = rawItems.map((item) => JSON.stringify(item));
    const system = PI_REQUEST_TRACE_SYSTEM_KEYS.map((key) => prompt[key]).filter((value) => value !== undefined);
    const systemText = system.length === 0 ? "" : JSON.stringify(system);
    const tools = Array.isArray(prompt["tools"]) ? prompt["tools"] as readonly unknown[] : [];
    const toolsText = JSON.stringify(tools);
    const inlineSystem = items.length > 0 && PiRequestTrace.isSystemItem(rawItems[0]) ? items[0] ?? "" : "";

    const body = inlineSystem.length > 0 ? items.slice(1) : items;

    return {
      head: `${toolsText}\n${systemText}${inlineSystem}`,
      items: body,
      systemText: `${systemText}${inlineSystem}`,
      toolsText,
      systemChars: systemText.length + inlineSystem.length,
      toolsChars: toolsText.length,
      toolCount: tools.length,
    };
  }

  private static hash(text: string): string
  {
    let hash = 0x811c9dc5;

    for (let index = 0; index < text.length; index += 1) {
      hash ^= text.charCodeAt(index);
      hash = Math.imul(hash, 0x01000193) >>> 0;
    }

    return hash.toString(16).padStart(8, "0");
  }

  private static isSystemItem(item: unknown): boolean
  {
    if (typeof item !== "object" || item === null) {
      return false;
    }

    const role = (item as Record<string, unknown>)["role"];

    return role === "system" || role === "developer";
  }

  private static sharedCount(previous: readonly string[], next: readonly string[]): number
  {
    const limit = Math.min(previous.length, next.length);
    let count = 0;

    while (count < limit && previous[count] === next[count]) {
      count += 1;
    }

    return count;
  }
}
