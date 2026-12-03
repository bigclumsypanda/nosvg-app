import type { McpServices } from "@/Application/Mcp/Interfaces/McpServices";
import type { ProjectMcpService } from "@/Application/Mcp/Interfaces/ProjectMcpService";
import type { RemoteMcpSnapshot } from "@/Application/Mcp/Interfaces/RemoteMcpSnapshot";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

export interface ProjectMcpActivationInput
{
  readonly mcpServices: McpServices;
  readonly mcpConfiguration: ProjectMcpService | null;
  readonly project: ProjectFile | null;
  readonly libraryRevision: number;
  readonly onSnapshot: (snapshot: RemoteMcpSnapshot) => void;
}
