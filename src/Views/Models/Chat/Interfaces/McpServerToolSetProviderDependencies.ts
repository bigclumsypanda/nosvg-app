import type { AgentProjectResources } from "@/Application/Agents/Interfaces/AgentProjectResources";
import type { ProjectFileToolDependencies } from "@/Application/Agents/Interfaces/ProjectFileToolDependencies";
import type { ScopedAgentRunContext } from "@/Application/Agents/Interfaces/ScopedAgentRunContext";
import type { ExperimentalAgentFeatures } from "@/Application/Agents/Models/ExperimentalAgentFeatures";
import type { VectorizationToolDependencies } from "@/Application/Agents/Vectorization/Interfaces/VectorizationToolDependencies";
import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { McpProjectFileStore } from "@/Application/McpServer/Interfaces/McpProjectFileStore";
import type { McpProjectLifecycle } from "@/Application/McpServer/Interfaces/McpProjectLifecycle";
import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";

export interface McpServerToolSetProviderDependencies
{
  readonly renderer: RendererAccessPort;
  readonly getSession: () => EditorSession | null;
  readonly getSelectedLayerIds: () => readonly string[];
  readonly getScopedRunContext: () => ScopedAgentRunContext | null;
  readonly switchPack?: (packId: string) => void;
  readonly getProjectAgentResources?: (projectId: string) => Promise<AgentProjectResources | null>;
  readonly experiments?: ExperimentalAgentFeatures;
  readonly getProjectFileTools?: () => ProjectFileToolDependencies | null;
  readonly vectorization?: VectorizationToolDependencies;
  readonly getProjectFileStore?: () => McpProjectFileStore | null;
  readonly projectServers?: () => string | null;
  readonly lifecycle?: McpProjectLifecycle;
  readonly isOpening?: () => boolean;
}
