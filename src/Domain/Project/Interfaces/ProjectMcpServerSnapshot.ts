import type { ProjectMcpAuthMode } from "../Types/ProjectMcpAuthMode";
import type { ProjectMcpTransportPolicy } from "../Types/ProjectMcpTransportPolicy";

export interface ProjectMcpServerSnapshot
{
  readonly id: string;
  readonly stableKey: string;
  readonly displayName: string;
  readonly url: string;
  readonly enabled: boolean;
  readonly transportPolicy: ProjectMcpTransportPolicy;
  readonly authMode: ProjectMcpAuthMode;
  readonly secretRef: string | null;
  readonly timeoutMs: number;
  readonly allowedTools: readonly string[] | null;
  readonly deniedTools: readonly string[];
  readonly createdAt: string;
  readonly updatedAt: string;
}
