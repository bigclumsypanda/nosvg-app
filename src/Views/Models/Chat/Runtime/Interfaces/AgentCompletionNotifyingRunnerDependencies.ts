import type { DocumentAgentRunner } from "@/Application/Agents/Interfaces/DocumentAgentRunner";

import type { AgentCompletionAnnouncer } from "./AgentCompletionAnnouncer";

export interface AgentCompletionNotifyingRunnerDependencies
{
  readonly inner: DocumentAgentRunner;
  readonly announcer: AgentCompletionAnnouncer;
}
