import type { McpServerView } from "@/Application/Mcp/Interfaces/McpServerView";

import type { McpDraftState } from "./McpServerDraft";
import { McpToolList } from "./McpToolList";

export class McpDraftPolicy
{
  static isEdited(draft: McpDraftState): boolean
  {
    return draft.allowedTools !== draft.policyBase.allowedTools || draft.deniedTools !== draft.policyBase.deniedTools;
  }

  static follow(draft: McpDraftState, view: McpServerView | undefined): McpDraftState
  {
    if (view === undefined || McpDraftPolicy.isEdited(draft)) {
      return draft;
    }

    const allowedTools = McpToolList.format(view.allowedTools);
    const deniedTools = McpToolList.format(view.deniedTools);

    if (allowedTools === draft.allowedTools && deniedTools === draft.deniedTools) {
      return draft;
    }

    return { ...draft, allowedTools, deniedTools, policyBase: { allowedTools, deniedTools } };
  }

  static toSave(draft: McpDraftState, stored: McpServerView | undefined): { readonly allowedTools: readonly string[] | null; readonly deniedTools: readonly string[] }
  {
    if (stored !== undefined && !McpDraftPolicy.isEdited(draft)) {
      return { allowedTools: stored.allowedTools, deniedTools: stored.deniedTools };
    }

    return { allowedTools: McpToolList.parse(draft.allowedTools), deniedTools: McpToolList.parse(draft.deniedTools) ?? [] };
  }
}
