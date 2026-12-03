import type { AgentFocusListener } from "@/Application/Agents/Focus/Types/AgentFocusListener";
import type { AgentProjectResources } from "@/Application/Agents/Interfaces/AgentProjectResources";
import type { ProjectFileToolDependencies } from "@/Application/Agents/Interfaces/ProjectFileToolDependencies";
import type { ScopedAgentRunContext } from "@/Application/Agents/Interfaces/ScopedAgentRunContext";
import type { AgentInquiries } from "@/Application/Agents/Models/AgentInquiries";
import type { ExperimentalAgentFeatures } from "@/Application/Agents/Models/ExperimentalAgentFeatures";
import type { PiAgentTool } from "@/Application/Agents/Pi/Types/PiAgentTool";
import type { VectorizationToolDependencies } from "@/Application/Agents/Vectorization/Interfaces/VectorizationToolDependencies";
import type { ChatReferencePins } from "@/Application/Chat/Interfaces/ChatReferencePins";
import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { ChatAttachmentSourceRecord } from "@/Application/Persistence/Interfaces/ChatAttachmentSourceRecord";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";

export interface DocumentAgentRuntimeDependencies
{
  readonly bridge: NativeBridge;
  readonly getSession: () => EditorSession | null;
  readonly getSelectedLayerIds: () => readonly string[];
  readonly getScopedRunContext: () => ScopedAgentRunContext | null;
  readonly switchPack?: (packId: string) => void;
  readonly getProjectAgentResources?: (projectId: string) => Promise<AgentProjectResources | null>;
  readonly referencePins?: ChatReferencePins;
  readonly getProjectMcpTools?: (projectId: string) => Promise<readonly PiAgentTool[]>;
  readonly experiments?: ExperimentalAgentFeatures;
  readonly getProjectFileTools?: () => ProjectFileToolDependencies | null;
  readonly vectorization?: VectorizationToolDependencies;
  readonly onAgentFocus?: AgentFocusListener;
  readonly loadChatAttachmentSource?: (chatId: string, attachmentId: string) => Promise<ChatAttachmentSourceRecord | null>;
  readonly inquiries?: AgentInquiries;
}
