import type { DocumentAgentRunner } from "@/Application/Agents/Interfaces/DocumentAgentRunner";
import type { PiDocumentAgentRunnerDependencies } from "../Interfaces/PiDocumentAgentRunnerDependencies";
import { createPiDocumentAgentRunner } from "./PiDocumentAgentRunner";

export function createDocumentAgentRuntime(dependencies: PiDocumentAgentRunnerDependencies): DocumentAgentRunner
{
  return createPiDocumentAgentRunner(dependencies);
}
