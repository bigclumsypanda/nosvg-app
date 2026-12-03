import type { ModelContext } from "@assistant-ui/react";

import { NO_SVG_REASONING_EFFORTS } from "@/Application/Agents/Config/ReasoningEfforts";
import type { ReasoningEffort } from "@/Application/Chat/Types/ReasoningEffort";
import { DOCUMENT_CHAT_MODEL_ID_SEPARATOR } from "../Config/DocumentChatModelConfig";
import type { DocumentChatModelSelection } from "../Interfaces/DocumentChatModelSelection";

export class DocumentChatModelSelectionReader
{
  static fromContext(context: ModelContext): DocumentChatModelSelection | null
  {
    const name = context.config?.modelName;

    if (typeof name !== "string") {
      return null;
    }

    const separator = name.indexOf(DOCUMENT_CHAT_MODEL_ID_SEPARATOR);

    if (separator <= 0 || separator === name.length - 1) {
      return null;
    }

    return {
      profileId: name.slice(0, separator),
      modelId: name.slice(separator + 1),
      reasoningEffort: DocumentChatModelSelectionReader.reasoningEffort(context.config?.reasoningEffort),
    };
  }

  private static reasoningEffort(value: string | undefined): ReasoningEffort | null
  {
    if (value === undefined) {
      return null;
    }

    return NO_SVG_REASONING_EFFORTS.find((effort) => effort === value) ?? null;
  }
}
