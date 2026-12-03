import type { ToolCallMessagePartProps } from "@assistant-ui/react";

import { ToolFallback } from "@/Views/Components/Vendor/AssistantUi/tool-fallback.aui";
import type { DocumentChatArtifact } from "@/Views/Models/Chat/AssistantUi/Interfaces/DocumentChatArtifact";
import { ToolActivityCard } from "../../Containers/Chat/ToolActivityCard";

export function AssistantChatToolPart(props: ToolCallMessagePartProps & { readonly onUndo?: () => void })
{
  const activity = (props.artifact as DocumentChatArtifact | undefined)?.tool;

  if (activity === undefined) {
    return <ToolFallback {...props} />;
  }

  const undo = activity.kind === "mutation" && activity.revision !== null ? props.onUndo : undefined;

  return <ToolActivityCard activity={activity} {...(undo === undefined ? {} : { onUndo: undo })} />;
}
