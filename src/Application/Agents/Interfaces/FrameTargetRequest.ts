import type { AgentRunScope } from "./AgentRunScope";

export interface FrameTargetRequest
{
  readonly scope: AgentRunScope;
  readonly explicitFrameId?: string | null;
  readonly packFrameIds: ReadonlySet<string>;
}
