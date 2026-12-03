import type { RemoteMcpManager } from "@/Application/Mcp/Interfaces/RemoteMcpManager";

export interface ProjectMcpToolExposureInput
{
  readonly runtime: Pick<RemoteMcpManager, "snapshot" | "bindings">;
  readonly currentProjectId: () => string | null;
  readonly isShared: () => boolean;
}
