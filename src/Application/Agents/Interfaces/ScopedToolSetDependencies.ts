import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";
import type { TextMeasurer } from "@/Domain/Text/Interfaces/TextMeasurer";

import type { VectorizationToolDependencies } from "../Vectorization/Interfaces/VectorizationToolDependencies";
import type { AgentProjectResources } from "./AgentProjectResources";
import type { AgentRunScope } from "./AgentRunScope";
import type { ProjectFileToolDependencies } from "./ProjectFileToolDependencies";
import type { ScopedAgentRunContext } from "./ScopedAgentRunContext";

export interface ScopedToolSetDependencies
{
  readonly context: ScopedAgentRunContext;
  readonly scope: AgentRunScope;
  readonly renderer: RendererAccessPort;
  readonly selection: () => readonly string[];
  readonly resources: AgentProjectResources | null;
  readonly advertiseReferences: boolean;
  readonly textMeasurer?: TextMeasurer;
  readonly projectFiles?: ProjectFileToolDependencies;
  readonly vectorization?: VectorizationToolDependencies;
  readonly switchPack?: (packId: string) => void;
}
