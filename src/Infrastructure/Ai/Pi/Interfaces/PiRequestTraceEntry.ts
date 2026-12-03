export interface PiRequestTraceEntry
{
  readonly index: number;
  readonly at: string;
  readonly sessionId: string | null;
  readonly model: string;
  readonly api: string;
  readonly payloadChars: number;
  readonly systemChars: number;
  readonly toolsChars: number;
  readonly toolCount: number;
  readonly messageCount: number;
  readonly stableHead: boolean;
  readonly toolsHash: string;
  readonly systemHash: string;
  readonly sharedMessages: number;
  readonly sharedPrefixChars: number;
  readonly sharedPrefixRatio: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  cacheHitRatio: number;
  stopReason: string;
  durationMs: number;
  errorMessage: string | null;
  responseTextChars: number;
  responseThinkingChars: number;
  responseToolCalls: readonly string[];
  responsePreview: string;
  payload: string | null;
}
