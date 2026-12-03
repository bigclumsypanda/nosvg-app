import type { PiModelRuntime } from "@/Application/Agents/Pi/Interfaces/PiModelRuntime";

import type { DocumentAgentRuntimeDependencies } from "./DocumentAgentRuntimeDependencies";

export interface PiDocumentAgentRunnerDependencies extends DocumentAgentRuntimeDependencies
{
  readonly piModelRuntime: PiModelRuntime;
}
