import type { DocumentAgentRunner } from "@/Application/Agents/Interfaces/DocumentAgentRunner";
import type { AgentInquiries } from "@/Application/Agents/Models/AgentInquiries";
import type { VectorizationDialogScope } from "@/Application/Agents/Vectorization/Interfaces/VectorizationDialogScope";
import type { McpServerController } from "@/Views/Models/Chat/McpServer/McpServerController";

export interface AgentRuntimes
{
  readonly chatRunner: DocumentAgentRunner;
  readonly mcpServer: McpServerController;
  readonly inquiries: AgentInquiries;
  readonly vectorizer: () => VectorizationDialogScope | null;
}
