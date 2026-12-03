import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";

import type { AgentRunScope } from "../Interfaces/AgentRunScope";
import type { ChatAttachmentToolDependencies } from "../Interfaces/ChatAttachmentToolDependencies";
import type { ScopedAgentRunContext } from "../Interfaces/ScopedAgentRunContext";
import { AgentToolSetFactory } from "../Tools/AgentToolSetFactory";

export class ChatAttachmentFrameRouting
{
  static scoped(context: ScopedAgentRunContext, scope: AgentRunScope): Pick<ChatAttachmentToolDependencies, "frame" | "noteFrameCommit">
  {
    return AgentToolSetFactory.frameRouting(context, scope);
  }

  static standalone(engine: TransactionEngine, documentId: string): Pick<ChatAttachmentToolDependencies, "frame">
  {
    return { frame: () => ({ ok: true, frameId: documentId, engine }) };
  }
}
