import type { ChatToolFile } from "@/Application/Chat/Interfaces/ChatToolFile";

import type { AgentTurnReplay } from "../../Interfaces/AgentTurnReplay";
import type { PiAgentErrorCategory } from "../Types/PiAgentErrorCategory";

export type PiAgentRunEvent =
  | { readonly type: "started" }
  | { readonly type: "text-delta"; readonly delta: string }
  | { readonly type: "reasoning-delta"; readonly delta: string }
  | {
    readonly type: "tool-call-delta";
    readonly toolCallId: string;
    readonly toolName: string;
    readonly input?: string;
  }
  | { readonly type: "tool-start"; readonly toolCallId: string; readonly toolName: string; readonly input?: string }
  | {
    readonly type: "tool-end";
    readonly toolCallId: string;
    readonly toolName: string;
    readonly isError: boolean;
    readonly output?: string;
    readonly summary?: string;
    readonly mcpReadOnly?: boolean;
    readonly files?: readonly ChatToolFile[];
  }
  | {
    readonly type: "completed";
    readonly outcome: "completed" | "step-limit";
    readonly text: string;
    readonly steps: number;
    readonly toolCalls: number;
    readonly truncated: boolean;
    readonly stopMessage?: string;
    readonly inputTokens?: number;
    readonly outputTokens?: number;
  }
  | { readonly type: "cancelled"; readonly text: string; readonly steps: number; readonly toolCalls: number }
  | {
    readonly type: "replay";
    readonly replay: AgentTurnReplay;
  }
  | {
    readonly type: "error";
    readonly category: PiAgentErrorCategory;
    readonly message: string;
    readonly retryable: boolean;
  };
