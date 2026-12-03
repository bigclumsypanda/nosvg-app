import type { NoSvgAgentEvent } from "../Types/NoSvgAgentEvent";
import type { NoSvgRecordedToolCall } from "./NoSvgRecordedToolCall";

export interface DocumentToolExecutionHooks
{
  readonly contextKey: string;
  readonly signal?: AbortSignal;
  readonly isCurrent: () => boolean;
  readonly getStepNumber: () => number;
  readonly now?: () => number;
  readonly currentRevision?: (input: Readonly<Record<string, unknown>>) => number;
  readonly emit: (event: NoSvgAgentEvent) => void;
  readonly createBase: () => Pick<NoSvgAgentEvent, "agentId" | "mode" | "contextKey" | "turnId"> & {
    readonly agentId: string;
    readonly mode: NoSvgAgentEvent["mode"];
    readonly contextKey: string;
    readonly turnId: string;
  };
  readonly onMutationCommitted?: (operationId: string) => void;
  readonly onToolRecorded?: (record: NoSvgRecordedToolCall & { readonly stepNumber: number }) => void;
  readonly onRevisionChanged?: (change: {
    readonly toolName: string;
    readonly operationId: string;
    readonly previousRevision: number;
    readonly revision: number;
    readonly summary?: string;
    readonly affectedIds?: readonly string[];
  }) => void;
}
