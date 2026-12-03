import type { TraceDialogSettings } from "@/Application/Agents/Vectorization/Interfaces/TraceDialogSettings";
import type { MentionItem } from "@/Application/Chat/Mentions/Interfaces/MentionItem";
import { MentionTargetId } from "@/Application/Chat/Mentions/Models/MentionTargetId";
import type { ComposerDraftPart } from "@/Application/Chat/Mentions/Types/ComposerDraftPart";

import { WorkspaceFileMentions } from "../Files/WorkspaceFileMentions";
import type { VectorizeDialogTarget } from "./Types/VectorizeDialogTarget";

export class VectorizeAgentDraft
{
  static parts(target: VectorizeDialogTarget, settings: TraceDialogSettings, t: (key: string, options?: Record<string, unknown>) => string): ComposerDraftPart[]
  {
    const background = settings.transparent ? [] : [t("editor:vectorize.agentDraft.keepBackground")];

    return [t("editor:vectorize.agentDraft.lead"), VectorizeAgentDraft.source(target), t("editor:vectorize.agentDraft.request"), ...background];
  }

  private static source(target: VectorizeDialogTarget): MentionItem
  {
    if (target.kind === "file") {
      return WorkspaceFileMentions.item(target.file);
    }

    return { type: "layer", id: MentionTargetId.forLayer(target.frameId, target.layerId), label: target.name, description: target.name };
  }
}
