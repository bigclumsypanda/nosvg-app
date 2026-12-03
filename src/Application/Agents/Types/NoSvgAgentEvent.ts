import type { ChatToolFile } from "@/Application/Chat/Interfaces/ChatToolFile";
import type { ChatToolImagePreview } from "@/Application/Chat/Interfaces/ChatToolImagePreview";
import type { ChatToolReferencePreview } from "@/Application/Chat/Interfaces/ChatToolReferencePreview";
import type { ProviderErrorDiagnostic } from "@/Application/Security/Interfaces/ProviderErrorDiagnostic";

import type { AgentTurnReplay } from "../Interfaces/AgentTurnReplay";
import type { NoSvgAgentEventBase } from "../Interfaces/NoSvgAgentEventBase";
import type { NoSvgGenerationOutcome } from "./NoSvgGenerationOutcome";
import type { NoSvgToolResultCategory } from "./NoSvgToolResultCategory";

export type NoSvgAgentEvent =
  | (NoSvgAgentEventBase & {
    readonly type: "generation-started";
    readonly profileId: string;
    readonly modelId: string;
    readonly stepLimit: number;
  })
  | (NoSvgAgentEventBase & {
    readonly type: "text-delta";
    readonly stepNumber: number;
    readonly delta: string;
  })
  | (NoSvgAgentEventBase & {
    readonly type: "reasoning-delta";
    readonly stepNumber: number;
    readonly delta: string;
  })
  | (NoSvgAgentEventBase & {
    readonly type: "tool-call-delta";
    readonly stepNumber: number;
    readonly toolName: string;
    readonly toolCallId: string;
    readonly input?: string;
  })
  | (NoSvgAgentEventBase & {
    readonly type: "tool-requested";
    readonly stepNumber: number;
    readonly toolName: string;
    readonly toolCallId: string;
    readonly input?: string;
  })
  | (NoSvgAgentEventBase & {
    readonly type: "tool-validation-failed";
    readonly stepNumber: number;
    readonly toolName: string;
    readonly toolCallId: string;
    readonly reason: string;
  })
  | (NoSvgAgentEventBase & {
    readonly type: "tool-execution-started";
    readonly stepNumber: number;
    readonly toolName: string;
    readonly toolCallId: string;
  })
  | (NoSvgAgentEventBase & {
    readonly type: "tool-result";
    readonly stepNumber: number;
    readonly toolName: string;
    readonly toolCallId: string;
    readonly category: NoSvgToolResultCategory;
    readonly durationMs: number;
    readonly summary?: string;
    readonly output?: string;
    readonly message?: string;
    readonly preview?: ChatToolImagePreview;
    readonly referencePreview?: ChatToolReferencePreview;
    readonly files?: readonly ChatToolFile[];
  })
  | (NoSvgAgentEventBase & {
    readonly type: "document-revision-changed";
    readonly toolName: string;
    readonly operationId: string;
    readonly previousRevision: number;
    readonly revision: number;
    readonly summary?: string;
    readonly affectedIds?: readonly string[];
  })
  | (NoSvgAgentEventBase & {
    readonly type: "generation-completed";
    readonly outcome: NoSvgGenerationOutcome;
    readonly finalText: string;
    readonly steps: number;
    readonly toolCalls: number;
    readonly message?: string;
    readonly truncated?: boolean;
    readonly inputTokens?: number;
    readonly outputTokens?: number;
  })
  | (NoSvgAgentEventBase & {
    readonly type: "cancelled";
    readonly committedOperationIds: readonly string[];
  })
  | (NoSvgAgentEventBase & {
    readonly type: "turn-replay";
    readonly replay: AgentTurnReplay;
  })
  | (NoSvgAgentEventBase & {
    readonly type: "provider-error";
    readonly diagnostic: ProviderErrorDiagnostic;
  });
